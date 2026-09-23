"""
Synchronization Engine.

Handles import/sync from Shopify and WooCommerce.
- Upserts products by (source_type, external_product_id)
- Transactional: failed products don't corrupt the database
- Records sync run history and per-product errors
- Never deletes previously synced good data
"""
import logging
import re
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import AsyncSessionLocal
from app.models.category import Category, ProductCategory
from app.models.image import ProductImage
from app.models.product import Product
from app.models.source import SourceConnection
from app.models.sync import SyncError, SyncRun
from app.models.variant import ProductVariant

logger = logging.getLogger(__name__)


def _slugify(text: str) -> str:
    text = text.lower().strip()
    text = re.sub(r"[^\w\s-]", "", text)
    text = re.sub(r"[\s_-]+", "-", text)
    return text[:200]


async def run_sync(source_type: str, sync_run_id: int) -> None:
    """
    Main entry point for background sync.
    Uses a fresh DB session (runs in background task).
    """
    async with AsyncSessionLocal() as db:
        try:
            await _do_sync(db, source_type, sync_run_id)
        except Exception as exc:
            logger.error(f"Fatal sync error for {source_type}: {exc}", exc_info=True)
            # Mark sync run as failed
            await db.rollback()
            result = await db.execute(select(SyncRun).where(SyncRun.id == sync_run_id))
            sync_run = result.scalar_one_or_none()
            if sync_run:
                sync_run.status = "failed"
                sync_run.finished_at = datetime.now(timezone.utc)
                sync_run.summary = f"Fatal error: {str(exc)[:500]}"
                await db.commit()


async def _do_sync(db: AsyncSession, source_type: str, sync_run_id: int) -> None:
    """Execute the full sync for a source type."""
    result = await db.execute(select(SyncRun).where(SyncRun.id == sync_run_id))
    sync_run = result.scalar_one()

    discovered = added = updated = unchanged = failed = 0

    try:
        if source_type == "shopify":
            from app.integrations.shopify.client import fetch_all_products, normalize_shopify_product
            product_generator = fetch_all_products()
            normalizer = normalize_shopify_product
        elif source_type == "woocommerce":
            from app.integrations.woocommerce.client import fetch_all_products, normalize_woocommerce_product
            product_generator = fetch_all_products()
            normalizer = normalize_woocommerce_product
        else:
            raise ValueError(f"Unknown source type: {source_type}")

        async for raw_product in product_generator:
            discovered += 1
            try:
                async with db.begin_nested():
                    normalized = normalizer(raw_product)
                    result = await _upsert_product(db, normalized)
                    await db.flush()
                if result == "added":
                    added += 1
                elif result == "updated":
                    updated += 1
                else:
                    unchanged += 1
                # Commit after each product to avoid large transactions
                await db.commit()
            except Exception as prod_exc:
                failed += 1
                # Rollback this product's partial changes
                ext_id = getattr(raw_product, "id", str(raw_product)[:50] if isinstance(raw_product, str) else "unknown")
                if isinstance(raw_product, dict):
                    ext_id = str(raw_product.get("id", "unknown"))
                error = SyncError(
                    sync_run_id=sync_run_id,
                    external_product_id=str(ext_id),
                    error_type=type(prod_exc).__name__,
                    error_message=str(prod_exc)[:1000],
                )
                db.add(error)
                await db.commit()
                logger.warning(f"Failed to sync product {ext_id}: {prod_exc}")

    except Exception as fetch_exc:
        # Source API is unavailable — record error but DO NOT touch existing products
        logger.error(f"Failed to fetch from {source_type}: {fetch_exc}", exc_info=True)
        sync_run.status = "failed"
        sync_run.summary = f"Could not reach {source_type}: {str(fetch_exc)[:500]}"
        sync_run.finished_at = datetime.now(timezone.utc)
        sync_run.products_discovered = discovered
        sync_run.products_failed = failed
        sync_run.products_added = added
        sync_run.products_updated = updated
        sync_run.products_unchanged = unchanged
        db.add(SyncError(sync_run_id=sync_run_id, error_type=type(fetch_exc).__name__,
                         error_message="Source request failed; check credentials and provider availability."))
        await db.commit()

        # Update source connection
        await _update_source_connection(db, source_type, False)
        return

    # Update sync run
    sync_run.status = "completed" if failed == 0 else "partial"
    sync_run.finished_at = datetime.now(timezone.utc)
    sync_run.products_discovered = discovered
    sync_run.products_added = added
    sync_run.products_updated = updated
    sync_run.products_unchanged = unchanged
    sync_run.products_failed = failed
    sync_run.summary = (
        f"Sync complete: {discovered} discovered, {added} added, "
        f"{updated} updated, {unchanged} unchanged, {failed} failed."
    )
    await db.commit()

    # Update source connection record
    await _update_source_connection(db, source_type, True, status=sync_run.status)
    logger.info(sync_run.summary)


async def _upsert_product(db: AsyncSession, normalized: Dict[str, Any]) -> str:
    """
    Upsert a single product. Returns 'added', 'updated', or 'unchanged'.
    Uses (source_type, external_product_id) as the unique key.
    """
    source_type = normalized["source_type"]
    ext_id = normalized.get("external_product_id")

    # Find existing product
    result = await db.execute(
        select(Product).where(
            Product.source_type == source_type,
            Product.external_product_id == ext_id,
        )
    )
    product = result.scalar_one_or_none()

    is_new = product is None
    if is_new:
        product = Product(source_type=source_type, external_product_id=ext_id)
        db.add(product)

    # Update scalar fields
    changed = _update_product_fields(product, normalized) or is_new

    if not is_new:
        for model, key, fields in (
            (ProductImage, "images", ("url", "alt_text", "position", "is_primary")),
            (ProductVariant, "variants", ("external_variant_id", "title", "sku", "price", "compare_at_price", "stock", "is_available", "option1", "option2", "option3")),
        ):
            rows = (await db.execute(select(model).where(model.product_id == product.id))).scalars().all()
            defaults = {"position": 0, "is_primary": False, "is_available": True}
            old = sorted([tuple(getattr(row, f) for f in fields) for row in rows], key=repr)
            new = sorted([tuple(row.get(f, defaults.get(f)) for f in fields) for row in normalized.get(key, [])], key=repr)
            changed = changed or old != new
        slugs = (await db.execute(select(Category.slug).join(ProductCategory).where(ProductCategory.product_id == product.id))).scalars().all()
        changed = changed or set(slugs) != {c.get("slug") or _slugify(c["name"]) for c in normalized.get("categories", [])}

    if not changed:
        return "unchanged"

    # Flush to get ID for new products
    await db.flush()

    # Sync images
    await _sync_images(db, product, normalized.get("images", []))

    # Sync variants
    await _sync_variants(db, product, normalized.get("variants", []))

    # Sync categories
    await _sync_categories(db, product, normalized.get("categories", []))

    return "added" if is_new else ("updated" if changed else "unchanged")


def _update_product_fields(product: Product, data: Dict[str, Any]) -> bool:
    """Update product scalar fields. Returns True if anything changed."""
    fields = [
        "name", "slug", "sku", "description", "short_description",
        "price", "compare_at_price", "stock", "availability",
        "source_url", "is_active", "source_updated_at",
    ]
    changed = False
    for field in fields:
        if field in data:
            new_val = data[field]
            old_val = getattr(product, field, None)
            if field == "source_updated_at":
                from app.integrations.timestamps import parse_timestamp
                new_val, old_val = parse_timestamp(new_val), parse_timestamp(old_val)
            if old_val != new_val:
                setattr(product, field, new_val)
                changed = True
    return changed


async def _sync_images(db: AsyncSession, product: Product, images: List[Dict]) -> None:
    """Replace product images with fresh data from source."""
    # Delete existing images
    existing = await db.execute(
        select(ProductImage).where(ProductImage.product_id == product.id)
    )
    for img in existing.scalars().all():
        await db.delete(img)

    # Insert new images
    for img_data in images:
        img = ProductImage(
            product_id=product.id,
            url=img_data.get("url", ""),
            alt_text=img_data.get("alt_text"),
            position=img_data.get("position", 0),
            is_primary=img_data.get("is_primary", False),
        )
        db.add(img)


async def _sync_variants(db: AsyncSession, product: Product, variants: List[Dict]) -> None:
    """Replace product variants with fresh data from source."""
    existing = await db.execute(
        select(ProductVariant).where(ProductVariant.product_id == product.id)
    )
    for v in existing.scalars().all():
        await db.delete(v)

    for v_data in variants:
        variant = ProductVariant(
            product_id=product.id,
            external_variant_id=v_data.get("external_variant_id"),
            title=v_data.get("title"),
            sku=v_data.get("sku"),
            price=v_data.get("price"),
            compare_at_price=v_data.get("compare_at_price"),
            stock=v_data.get("stock"),
            is_available=v_data.get("is_available", True),
            option1=v_data.get("option1"),
            option2=v_data.get("option2"),
            option3=v_data.get("option3"),
        )
        db.add(variant)


async def _sync_categories(
    db: AsyncSession, product: Product, categories: List[Dict]
) -> None:
    """Ensure categories exist and link product to them."""
    # Remove existing links
    existing_links = await db.execute(
        select(ProductCategory).where(ProductCategory.product_id == product.id)
    )
    for link in existing_links.scalars().all():
        await db.delete(link)

    await db.flush()

    for cat_data in categories:
        slug = cat_data.get("slug") or _slugify(cat_data["name"])
        name = cat_data["name"]

        # Find or create category
        result = await db.execute(select(Category).where(Category.slug == slug))
        cat = result.scalar_one_or_none()
        if not cat:
            cat = Category(name=name, slug=slug)
            db.add(cat)
            await db.flush()

        # Link product to category
        link = ProductCategory(product_id=product.id, category_id=cat.id)
        db.add(link)


async def _update_source_connection(
    db: AsyncSession, source_type: str, success: bool, status: str = "completed"
) -> None:
    result = await db.execute(
        select(SourceConnection).where(SourceConnection.source_type == source_type)
    )
    conn = result.scalar_one_or_none()
    if not conn:
        conn = SourceConnection(source_type=source_type)
        db.add(conn)

    conn.is_connected = success
    conn.last_sync_at = datetime.now(timezone.utc)
    conn.last_sync_status = status if success else "failed"
    conn.product_count = (await db.execute(select(func.count(Product.id)).where(Product.source_type == source_type))).scalar_one()
    await db.commit()

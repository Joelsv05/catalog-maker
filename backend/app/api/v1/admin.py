"""
Admin API router — protected endpoints for managing the catalog.
All endpoints require admin JWT.
"""
import logging
from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from pydantic import BaseModel

from app.core.deps import get_current_admin, get_db
from app.models.admin import AdminUser
from app.models.category import Category, ProductCategory
from app.models.product import Product
from app.models.image import ProductImage
from app.models.settings import CatalogSettings
from app.models.source import SourceConnection
from app.models.sync import SyncRun, SyncError
from app.schemas.schemas import (
    CategoryCreate,
    CategoryOut,
    CategoryUpdate,
    DashboardStats,
    ImageCreate,
    ImageOut,
    PaginatedProducts,
    ProductCreate,
    ProductDetail,
    ProductUpdate,
    SettingsOut,
    SettingsUpdate,
    SourceConnectionOut,
    SyncRunDetail,
    SyncRunOut,
)
from app.services import category_service, product_service
from app.sync.engine import run_sync

router = APIRouter()
logger = logging.getLogger(__name__)


class ConnectionUpdate(BaseModel):
    store_url: Optional[str] = None
    notes: Optional[str] = None


# ── Dashboard ────────────────────────────────────────────────────────────────
@router.get("/dashboard", response_model=DashboardStats)
async def get_dashboard(
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    total = (await db.execute(select(func.count()).select_from(Product))).scalar_one()
    active = (
        await db.execute(select(func.count()).select_from(Product).where(Product.is_active == True))
    ).scalar_one()
    oos = (
        await db.execute(
            select(func.count()).select_from(Product).where(Product.availability == "out_of_stock")
        )
    ).scalar_one()
    shopify_count = (
        await db.execute(
            select(func.count()).select_from(Product).where(Product.source_type == "shopify")
        )
    ).scalar_one()
    woo_count = (
        await db.execute(
            select(func.count()).select_from(Product).where(Product.source_type == "woocommerce")
        )
    ).scalar_one()
    manual_count = (
        await db.execute(
            select(func.count()).select_from(Product).where(Product.source_type == "manual")
        )
    ).scalar_one()
    cat_count = (await db.execute(select(func.count()).select_from(Category))).scalar_one()

    # Last sync info
    shopify_sync = (
        await db.execute(
            select(SyncRun)
            .where(SyncRun.source_type == "shopify")
            .order_by(SyncRun.started_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    woo_sync = (
        await db.execute(
            select(SyncRun)
            .where(SyncRun.source_type == "woocommerce")
            .order_by(SyncRun.started_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    return DashboardStats(
        total_products=total,
        active_products=active,
        out_of_stock=oos,
        shopify_products=shopify_count,
        woocommerce_products=woo_count,
        manual_products=manual_count,
        total_categories=cat_count,
        last_shopify_sync=shopify_sync.started_at if shopify_sync else None,
        last_woocommerce_sync=woo_sync.started_at if woo_sync else None,
        last_shopify_status=shopify_sync.status if shopify_sync else None,
        last_woocommerce_status=woo_sync.status if woo_sync else None,
    )


# ── Products ─────────────────────────────────────────────────────────────────
@router.get("/products", response_model=PaginatedProducts)
async def list_products_admin(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=24, ge=1, le=100),
    search: Optional[str] = Query(default=None),
    category_id: Optional[int] = Query(default=None),
    availability: Optional[str] = Query(default=None),
    source_type: Optional[str] = Query(default=None),
    is_active: Optional[bool] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    return await product_service.get_products(
        db=db,
        page=page,
        page_size=page_size,
        search=search,
        category_id=category_id,
        availability=availability,
        source_type=source_type,
        is_active=True if is_active is None else is_active,
    )


@router.get("/products/{product_id}", response_model=ProductDetail)
async def get_product_admin(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    product = await product_service.get_product_detail(db, product_id, public=False)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@router.post("/products", response_model=ProductDetail, status_code=201)
async def create_product(
    data: ProductCreate,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    slug = data.slug or product_service.slugify(data.name)
    product = Product(
        source_type=data.source_type,
        name=data.name,
        slug=slug,
        sku=data.sku,
        description=data.description,
        price=data.price,
        compare_at_price=data.compare_at_price,
        stock=data.stock,
        availability=data.availability,
        is_active=data.is_active,
    )
    db.add(product)
    await db.flush()

    if data.category_ids:
        for cid in data.category_ids:
            db.add(ProductCategory(product_id=product.id, category_id=cid))

    if data.image_urls:
        for i, url in enumerate(data.image_urls):
            if url.strip():
                db.add(ProductImage(
                    product_id=product.id,
                    url=url.strip(),
                    position=i,
                    is_primary=(i == 0),
                ))

    await db.commit()
    await db.refresh(product)
    return await product_service.get_product_detail(db, product.id, public=False)


@router.patch("/products/{product_id}", response_model=ProductDetail)
async def update_product(
    product_id: int,
    data: ProductUpdate,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    result = await db.execute(select(Product).where(Product.id == product_id))
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    update_dict = data.model_dump(exclude_unset=True)
    category_ids = update_dict.pop("category_ids", None)

    for field, val in update_dict.items():
        setattr(product, field, val)

    if category_ids is not None:
        existing_links = await db.execute(
            select(ProductCategory).where(ProductCategory.product_id == product_id)
        )
        for link in existing_links.scalars().all():
            await db.delete(link)
        await db.flush()
        for cid in category_ids:
            db.add(ProductCategory(product_id=product_id, category_id=cid))

    await db.commit()
    return await product_service.get_product_detail(db, product_id, public=False)


@router.delete("/products/{product_id}", status_code=204)
async def delete_product(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    result = await db.execute(select(Product).where(Product.id == product_id))
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    await db.delete(product)
    await db.commit()


# ── Product Images ────────────────────────────────────────────────────────────
@router.post("/products/{product_id}/images", response_model=ImageOut, status_code=201)
async def add_product_image(
    product_id: int,
    data: ImageCreate,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    result = await db.execute(select(Product).where(Product.id == product_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Product not found")

    if data.is_primary:
        existing = await db.execute(
            select(ProductImage).where(ProductImage.product_id == product_id)
        )
        for img in existing.scalars().all():
            img.is_primary = False

    image = ProductImage(
        product_id=product_id,
        url=data.url,
        alt_text=data.alt_text,
        position=data.position,
        is_primary=data.is_primary,
    )
    db.add(image)
    await db.commit()
    await db.refresh(image)
    return image


@router.delete("/products/{product_id}/images/{image_id}", status_code=204)
async def delete_product_image(
    product_id: int,
    image_id: int,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    result = await db.execute(
        select(ProductImage).where(
            ProductImage.id == image_id,
            ProductImage.product_id == product_id,
        )
    )
    img = result.scalar_one_or_none()
    if not img:
        raise HTTPException(status_code=404, detail="Image not found")
    await db.delete(img)
    await db.commit()


@router.put("/products/{product_id}/images/{image_id}/primary", response_model=ImageOut)
async def set_primary_image(
    product_id: int,
    image_id: int,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    images_result = await db.execute(
        select(ProductImage).where(ProductImage.product_id == product_id)
    )
    images = images_result.scalars().all()
    target = None
    for img in images:
        if img.id == image_id:
            img.is_primary = True
            target = img
        else:
            img.is_primary = False
    if not target:
        raise HTTPException(status_code=404, detail="Image not found")
    await db.commit()
    await db.refresh(target)
    return target


# ── Categories ───────────────────────────────────────────────────────────────
@router.get("/categories", response_model=List[CategoryOut])
async def list_categories(
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    return await category_service.get_categories(db, visible_only=False)


@router.post("/categories", response_model=CategoryOut, status_code=201)
async def create_category(
    data: CategoryCreate,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    cat = await category_service.create_category(db, data)
    return CategoryOut.model_validate(cat)


@router.patch("/categories/{category_id}", response_model=CategoryOut)
async def update_category(
    category_id: int,
    data: CategoryUpdate,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    cat = await category_service.update_category(db, category_id, data)
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    return CategoryOut.model_validate(cat)


@router.delete("/categories/{category_id}", status_code=204)
async def delete_category(
    category_id: int,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    deleted = await category_service.delete_category(db, category_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Category not found")


# ── Settings ──────────────────────────────────────────────────────────────────
@router.get("/settings", response_model=SettingsOut)
async def get_settings(
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    result = await db.execute(select(CatalogSettings))
    s = result.scalar_one_or_none()
    if not s:
        raise HTTPException(status_code=404, detail="Settings not found")
    return s


@router.patch("/settings", response_model=SettingsOut)
async def update_settings(
    data: SettingsUpdate,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    result = await db.execute(select(CatalogSettings))
    s = result.scalar_one_or_none()
    if not s:
        raise HTTPException(status_code=404, detail="Settings not found")
    for field, val in data.model_dump(exclude_none=True).items():
        setattr(s, field, val)
    await db.commit()
    await db.refresh(s)
    return s


# ── Source Connections ────────────────────────────────────────────────────────
@router.get("/connections", response_model=List[SourceConnectionOut])
async def get_connections(
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    result = await db.execute(select(SourceConnection))
    return result.scalars().all()


@router.post("/connections/{source_type}/test")
async def test_connection(
    source_type: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    """Test connection to Shopify or WooCommerce."""
    if source_type == "shopify":
        from app.integrations.shopify.client import test_shopify_connection
        success, message = await test_shopify_connection()
    elif source_type == "woocommerce":
        from app.integrations.woocommerce.client import test_woocommerce_connection
        success, message = await test_woocommerce_connection()
    else:
        raise HTTPException(status_code=400, detail="Unknown source type")

    # Update connection record
    result = await db.execute(
        select(SourceConnection).where(SourceConnection.source_type == source_type)
    )
    conn = result.scalar_one_or_none()
    if not conn:
        conn = SourceConnection(source_type=source_type)
        db.add(conn)
    conn.is_connected = success
    conn.notes = message
    await db.commit()

    return {"success": success, "message": message}


# ── Sync ──────────────────────────────────────────────────────────────────────
@router.post("/sync/{source_type}", response_model=SyncRunOut)
async def trigger_sync(
    source_type: str,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    """Trigger a full sync for shopify or woocommerce."""
    if source_type not in ("shopify", "woocommerce"):
        raise HTTPException(status_code=400, detail="Unknown source type")

    # Create sync run record
    running = (await db.execute(select(SyncRun).where(SyncRun.source_type == source_type, SyncRun.status == 'running'))).scalars().first()
    if running:
        raise HTTPException(status_code=409, detail="A sync for this provider is already running")
    sync_run = SyncRun(source_type=source_type, status="running")
    db.add(sync_run)
    await db.commit()
    await db.refresh(sync_run)

    # Run in background so the response is immediate
    background_tasks.add_task(run_sync, source_type, sync_run.id)

    return SyncRunOut.model_validate(sync_run)


@router.get("/sync/history", response_model=List[SyncRunOut])
async def get_sync_history(
    source_type: Optional[str] = Query(default=None),
    limit: int = Query(default=20, le=100),
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    q = select(SyncRun).order_by(SyncRun.started_at.desc()).limit(limit)
    if source_type:
        q = q.where(SyncRun.source_type == source_type)
    result = await db.execute(q)
    return result.scalars().all()


@router.get("/sync/history/{sync_run_id}", response_model=SyncRunDetail)
async def get_sync_run_detail(
    sync_run_id: int,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    result = await db.execute(
        select(SyncRun)
        .options(selectinload(SyncRun.errors))
        .where(SyncRun.id == sync_run_id)
    )
    sync_run = result.scalar_one_or_none()
    if not sync_run:
        raise HTTPException(status_code=404, detail="Sync run not found")
    return SyncRunDetail.model_validate(sync_run)


@router.patch("/connections/{source_type}", response_model=SourceConnectionOut)
async def update_connection(
    source_type: str,
    data: ConnectionUpdate,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    """Update connection URL or notes for Shopify or WooCommerce."""
    result = await db.execute(
        select(SourceConnection).where(SourceConnection.source_type == source_type)
    )
    conn = result.scalar_one_or_none()
    if not conn:
        conn = SourceConnection(source_type=source_type)
        db.add(conn)
    if data.store_url is not None:
        conn.store_url = data.store_url
    if data.notes is not None:
        conn.notes = data.notes
    await db.commit()
    await db.refresh(conn)
    return conn


@router.post("/seed-demo")
async def seed_demo(
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    """
    DEV/TEST ONLY: Seed 50+ Shopify demo products and 50+ WooCommerce demo products.
    Used for local development, automated testing, and preview demonstrations.
    Does NOT substitute real live Shopify GraphQL or WooCommerce REST API synchronization.
    """
    from app.core.config import settings
    if settings.app_env == "production":
        raise HTTPException(status_code=404, detail="Not found")
    from app.db.demo_data import seed_demo_catalog
    return await seed_demo_catalog(db)

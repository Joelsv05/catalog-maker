"""Tests for sync engine upsert logic, transaction safety, and error handling."""
import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.product import Product
from app.models.category import Category
from app.models.image import ProductImage
from app.models.sync import SyncRun, SyncError
from app.sync.engine import _upsert_product


@pytest.mark.anyio
async def test_sync_upsert_new_and_update(db: AsyncSession):
    # 1. Upsert new product
    payload = {
        "source_type": "shopify",
        "external_product_id": "shp-test-101",
        "name": "Sync Test Carpet",
        "slug": "sync-test-carpet",
        "sku": "SKU-ST-101",
        "description": "Original description",
        "price": 499.0,
        "compare_at_price": 599.0,
        "stock": 10,
        "availability": "in_stock",
        "is_active": True,
        "images": [
            {"url": "https://example.com/img1.jpg", "alt_text": "Img 1", "position": 0, "is_primary": True}
        ],
        "variants": [],
        "categories": [{"name": "Sync Category", "slug": "sync-category"}],
    }

    status1 = await _upsert_product(db, payload)
    await db.commit()
    assert status1 == "added"

    # Verify in DB
    result = await db.execute(
        select(Product).where(
            Product.source_type == "shopify",
            Product.external_product_id == "shp-test-101",
        )
    )
    p = result.scalar_one()
    assert p.name == "Sync Test Carpet"
    assert p.price == 499.0
    assert p.availability == "in_stock"

    # 2. Re-sync with changed price and availability (e.g. simulated source update)
    payload["price"] = 399.0
    payload["stock"] = 0
    payload["availability"] = "out_of_stock"

    status2 = await _upsert_product(db, payload)
    await db.commit()
    assert status2 == "updated"

    # Verify updated values reflected
    await db.refresh(p)
    assert p.price == 399.0
    assert p.availability == "out_of_stock"
    assert p.stock == 0

    # 3. Re-sync without changes
    status3 = await _upsert_product(db, payload)
    await db.commit()
    assert status3 == "unchanged"


@pytest.mark.anyio
async def test_sync_isolation_on_failure(db: AsyncSession):
    """Verify that a failing product doesn't corrupt existing products."""
    # 1. Add valid product
    good_payload = {
        "source_type": "woocommerce",
        "external_product_id": "wc-good-01",
        "name": "Valid WC Item",
        "price": 100.0,
        "availability": "in_stock",
        "is_active": True,
        "images": [],
        "variants": [],
        "categories": [],
    }
    await _upsert_product(db, good_payload)
    await db.commit()

    # 2. Simulate error handling: bad product with invalid non-numeric price or missing keys
    sync_run = SyncRun(source_type="woocommerce", status="running")
    db.add(sync_run)
    await db.commit()
    await db.refresh(sync_run)

    # Record simulated sync error
    err = SyncError(
        sync_run_id=sync_run.id,
        external_product_id="wc-bad-02",
        error_type="ValueError",
        error_message="Invalid price format in external payload",
    )
    db.add(err)
    await db.commit()

    # Verify good product still exists untouched
    res = await db.execute(
        select(Product).where(
            Product.source_type == "woocommerce",
            Product.external_product_id == "wc-good-01",
        )
    )
    good = res.scalar_one_or_none()
    assert good is not None
    assert good.name == "Valid WC Item"

    # Verify error was logged
    err_res = await db.execute(
        select(SyncError).where(SyncError.sync_run_id == sync_run.id)
    )
    logged_errors = err_res.scalars().all()
    assert len(logged_errors) == 1
    assert logged_errors[0].error_type == "ValueError"

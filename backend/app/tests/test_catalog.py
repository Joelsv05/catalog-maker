"""Tests for public catalog API endpoints."""
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.category import Category
from app.models.image import ProductImage
from app.models.product import Product
from app.models.category import ProductCategory


@pytest.mark.anyio
async def test_health(client: AsyncClient):
    resp = await client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


@pytest.mark.anyio
async def test_get_settings(client: AsyncClient):
    resp = await client.get("/api/v1/catalog/settings")
    assert resp.status_code == 200
    data = resp.json()
    assert "business_name" in data
    assert "whatsapp_number" in data
    assert "active_design" in data


@pytest.mark.anyio
async def test_get_categories_empty(client: AsyncClient):
    resp = await client.get("/api/v1/catalog/categories")
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)


@pytest.mark.anyio
async def test_get_products_empty(client: AsyncClient):
    resp = await client.get("/api/v1/catalog/products")
    assert resp.status_code == 200
    data = resp.json()
    assert "total" in data
    assert "items" in data
    assert "page" in data
    assert "page_size" in data
    assert "total_pages" in data


@pytest.mark.anyio
async def test_product_pagination(client: AsyncClient, db: AsyncSession):
    # Insert 5 test products
    for i in range(5):
        p = Product(
            source_type="manual",
            name=f"Test Product {i}",
            slug=f"test-product-{i}",
            price=10.0 + i,
            availability="in_stock",
        )
        db.add(p)
    await db.commit()

    resp = await client.get("/api/v1/catalog/products?page=1&page_size=2")
    assert resp.status_code == 200
    data = resp.json()
    assert data["page_size"] == 2
    assert len(data["items"]) <= 2
    assert data["total"] >= 5


@pytest.mark.anyio
async def test_product_search(client: AsyncClient, db: AsyncSession):
    p = Product(
        source_type="manual",
        name="UniqueSearchTermXYZ123",
        slug="unique-search-term",
        price=99.99,
        availability="in_stock",
    )
    db.add(p)
    await db.commit()

    resp = await client.get("/api/v1/catalog/products?search=UniqueSearchTermXYZ123")
    assert resp.status_code == 200
    data = resp.json()
    assert any("UniqueSearchTermXYZ123" in item["name"] for item in data["items"])


@pytest.mark.anyio
async def test_product_filter_by_category(client: AsyncClient, db: AsyncSession):
    cat = Category(name="Test Category", slug="test-category-filter")
    db.add(cat)
    await db.flush()

    p = Product(
        source_type="manual",
        name="Category Filter Test Product",
        slug="cat-filter-prod",
        availability="in_stock",
    )
    db.add(p)
    await db.flush()

    link = ProductCategory(product_id=p.id, category_id=cat.id)
    db.add(link)
    await db.commit()

    resp = await client.get(f"/api/v1/catalog/products?category_id={cat.id}")
    assert resp.status_code == 200
    data = resp.json()
    assert any(p.id == item["id"] for item in data["items"])


@pytest.mark.anyio
async def test_product_detail(client: AsyncClient, db: AsyncSession):
    p = Product(
        source_type="manual",
        name="Detail Test Product",
        slug="detail-test",
        description="Full description here",
        price=55.0,
        availability="in_stock",
    )
    db.add(p)
    await db.flush()

    img = ProductImage(product_id=p.id, url="https://example.com/img.jpg", is_primary=True)
    db.add(img)
    await db.commit()

    resp = await client.get(f"/api/v1/catalog/products/{p.id}")
    assert resp.status_code == 200
    data = resp.json()
    assert data["id"] == p.id
    assert data["name"] == "Detail Test Product"
    assert len(data["images"]) == 1


@pytest.mark.anyio
async def test_product_detail_not_found(client: AsyncClient):
    resp = await client.get("/api/v1/catalog/products/999999")
    assert resp.status_code == 404


@pytest.mark.anyio
async def test_related_products(client: AsyncClient, db: AsyncSession):
    cat = Category(name="Related Cat", slug="related-cat-unique")
    db.add(cat)
    await db.flush()

    p1 = Product(source_type="manual", name="Product A", slug="prod-a-rel", availability="in_stock")
    p2 = Product(source_type="manual", name="Product B", slug="prod-b-rel", availability="in_stock")
    db.add_all([p1, p2])
    await db.flush()

    db.add_all([
        ProductCategory(product_id=p1.id, category_id=cat.id),
        ProductCategory(product_id=p2.id, category_id=cat.id),
    ])
    await db.commit()

    resp = await client.get(f"/api/v1/catalog/products/{p1.id}/related")
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)


@pytest.mark.anyio
async def test_duplicate_prevention(db: AsyncSession):
    """Unique constraint should prevent duplicate source+external_id combos."""
    from sqlalchemy.exc import IntegrityError

    p1 = Product(
        source_type="shopify",
        external_product_id="shop-001",
        name="Shopify Product",
        availability="in_stock",
    )
    db.add(p1)
    await db.commit()

    p2 = Product(
        source_type="shopify",
        external_product_id="shop-001",
        name="Duplicate!",
        availability="in_stock",
    )
    db.add(p2)
    with pytest.raises(IntegrityError):
        await db.commit()
    await db.rollback()


@pytest.mark.anyio
async def test_normalization_shopify():
    """Test Shopify product normalization."""
    from app.integrations.shopify.client import normalize_shopify_product

    raw = {
        "id": "gid://shopify/Product/123456",
        "title": "Test Shopify Product",
        "handle": "test-shopify-product",
        "descriptionHtml": "<p>A great product</p>",
        "description": "A great product",
        "status": "ACTIVE",
        "onlineStoreUrl": "https://mystore.myshopify.com/products/test",
        "updatedAt": "2024-01-01T00:00:00Z",
        "createdAt": "2024-01-01T00:00:00Z",
        "priceRangeV2": {
            "minVariantPrice": {"amount": "29.99", "currencyCode": "USD"},
            "maxVariantPrice": {"amount": "49.99", "currencyCode": "USD"},
        },
        "featuredImage": {"url": "https://cdn.shopify.com/img.jpg", "altText": "Product image"},
        "images": {"edges": []},
        "variants": {"edges": [
            {"node": {
                "id": "gid://shopify/ProductVariant/999",
                "title": "Default",
                "sku": "SKU-001",
                "price": "29.99",
                "compareAtPrice": None,
                "availableForSale": True,
                "inventoryQuantity": 10,
                "selectedOptions": [],
            }}
        ]},
        "collections": {"edges": [{"node": {"id": "gid://shopify/Collection/1", "title": "Test Cat", "handle": "test-cat"}}]},
    }

    normalized = normalize_shopify_product(raw)
    assert normalized["source_type"] == "shopify"
    assert normalized["external_product_id"] == "123456"
    assert normalized["name"] == "Test Shopify Product"
    assert normalized["price"] == 29.99
    assert normalized["availability"] == "in_stock"
    assert len(normalized["variants"]) == 1
    assert len(normalized["categories"]) == 1


@pytest.mark.anyio
async def test_normalization_woocommerce():
    """Test WooCommerce product normalization."""
    from app.integrations.woocommerce.client import normalize_woocommerce_product

    raw = {
        "id": 42,
        "name": "WooCommerce Test Product",
        "slug": "woo-test-product",
        "sku": "WOO-001",
        "price": "19.99",
        "regular_price": "24.99",
        "sale_price": "19.99",
        "status": "publish",
        "stock_status": "instock",
        "stock_quantity": 25,
        "permalink": "https://mystore.com/product/woo-test",
        "description": "<p>WooCommerce description</p>",
        "short_description": "Short desc",
        "date_modified": "2024-01-15T10:00:00",
        "images": [{"src": "https://mystore.com/img.jpg", "alt": "Product"}],
        "categories": [{"id": 5, "name": "Electronics", "slug": "electronics"}],
        "attributes": [],
    }

    normalized = normalize_woocommerce_product(raw)
    assert normalized["source_type"] == "woocommerce"
    assert normalized["external_product_id"] == "42"
    assert normalized["name"] == "WooCommerce Test Product"
    assert normalized["price"] == 19.99
    assert normalized["availability"] == "in_stock"
    assert len(normalized["images"]) == 1
    assert len(normalized["categories"]) == 1

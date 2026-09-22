"""Tests for admin endpoints and authentication."""
import pytest
from httpx import AsyncClient

from app.tests.conftest import get_admin_token


@pytest.mark.anyio
async def test_admin_login_success(client: AsyncClient):
    resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "admin@catalogmaker.com", "password": "admin1234"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["admin_email"] == "admin@catalogmaker.com"


@pytest.mark.anyio
async def test_admin_login_wrong_password(client: AsyncClient):
    resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "admin@catalogmaker.com", "password": "wrongpassword"},
    )
    assert resp.status_code == 401


@pytest.mark.anyio
async def test_admin_dashboard_stats(client: AsyncClient):
    token = await get_admin_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    resp = await client.get("/api/v1/admin/dashboard", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "total_products" in data
    assert "active_products" in data
    assert "out_of_stock" in data
    assert "total_categories" in data


@pytest.mark.anyio
async def test_admin_product_crud_flow(client: AsyncClient):
    token = await get_admin_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Create a category first
    cat_resp = await client.post(
        "/api/v1/admin/categories",
        headers=headers,
        json={"name": "Carpets Admin Test", "slug": "carpets-admin-test"},
    )
    assert cat_resp.status_code == 201
    cat_id = cat_resp.json()["id"]

    # 2. Create product with category and image
    prod_resp = await client.post(
        "/api/v1/admin/products",
        headers=headers,
        json={
            "name": "Handmade Silk Rug",
            "sku": "HSR-001",
            "price": 1250.00,
            "compare_at_price": 1500.00,
            "stock": 5,
            "availability": "in_stock",
            "category_ids": [cat_id],
            "image_urls": ["https://images.unsplash.com/photo-1600121848594-d8644e57abab"],
        },
    )
    assert prod_resp.status_code == 201
    prod = prod_resp.json()
    prod_id = prod["id"]
    assert prod["name"] == "Handmade Silk Rug"
    assert prod["price"] == 1250.00
    assert len(prod["images"]) == 1
    assert len(prod["categories"]) == 1

    # 3. Update product price and availability
    patch_resp = await client.patch(
        f"/api/v1/admin/products/{prod_id}",
        headers=headers,
        json={"price": 1100.00, "availability": "out_of_stock", "stock": 0},
    )
    assert patch_resp.status_code == 200
    updated = patch_resp.json()
    assert updated["price"] == 1100.00
    assert updated["availability"] == "out_of_stock"
    assert updated["stock"] == 0

    # 4. Add additional image
    img_resp = await client.post(
        f"/api/v1/admin/products/{prod_id}/images",
        headers=headers,
        json={
            "url": "https://images.unsplash.com/photo-1579656381226-5fc0f0100c3b",
            "alt_text": "Angle view",
            "is_primary": False,
        },
    )
    assert img_resp.status_code == 201
    img_id = img_resp.json()["id"]

    # 5. Set secondary image as primary
    primary_resp = await client.put(
        f"/api/v1/admin/products/{prod_id}/images/{img_id}/primary",
        headers=headers,
    )
    assert primary_resp.status_code == 200
    assert primary_resp.json()["is_primary"] is True

    # 6. Delete the added image
    del_img_resp = await client.delete(
        f"/api/v1/admin/products/{prod_id}/images/{img_id}",
        headers=headers,
    )
    assert del_img_resp.status_code == 204

    # 7. Delete the product
    del_prod_resp = await client.delete(
        f"/api/v1/admin/products/{prod_id}",
        headers=headers,
    )
    assert del_prod_resp.status_code == 204

    # Verify deleted
    get_del = await client.get(f"/api/v1/admin/products/{prod_id}", headers=headers)
    assert get_del.status_code == 404


@pytest.mark.anyio
async def test_admin_catalog_settings_switch_design(client: AsyncClient):
    token = await get_admin_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    # Switch active design to design_b
    patch_resp = await client.patch(
        "/api/v1/admin/settings",
        headers=headers,
        json={
            "active_design": "design_b",
            "whatsapp_number": "+919988776655",
            "business_name": "Artisanal Carpet Gallery",
        },
    )
    assert patch_resp.status_code == 200
    data = patch_resp.json()
    assert data["active_design"] == "design_b"
    assert data["whatsapp_number"] == "+919988776655"
    assert data["business_name"] == "Artisanal Carpet Gallery"

    # Public catalog endpoint reflects new setting
    public_resp = await client.get("/api/v1/catalog/settings")
    assert public_resp.status_code == 200
    assert public_resp.json()["active_design"] == "design_b"

    # Switch back to design_a
    await client.patch(
        "/api/v1/admin/settings",
        headers=headers,
        json={"active_design": "design_a"},
    )

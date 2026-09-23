"""
WooCommerce REST API v3 client.
Uses page-based pagination to retrieve all products.
"""
import logging
from typing import Tuple, Dict, Any, AsyncGenerator, Optional

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from app.core.config import settings
from app.integrations.timestamps import parse_timestamp

logger = logging.getLogger(__name__)


def _woo_base_url() -> str:
    url = settings.woocommerce_store_url.strip().rstrip("/")
    if not url:
        raise ValueError("WOOCOMMERCE_STORE_URL is not configured")
    return f"{url}/wp-json/wc/v3"


def _auth() -> Tuple[str, str]:
    return (settings.woocommerce_consumer_key, settings.woocommerce_consumer_secret)


async def test_woocommerce_connection() -> Tuple[bool, str]:
    """Test WooCommerce API connection."""
    if not settings.woocommerce_store_url or not settings.woocommerce_consumer_key:
        return False, "WooCommerce credentials not configured"
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                f"{_woo_base_url()}/system_status",
                auth=_auth(),
            )
            if resp.status_code == 200:
                data = resp.json()
                environment = data.get("environment", {})
                site = environment.get("site_url", "Unknown")
                return True, f"Connected to WooCommerce: {site}"
            else:
                return False, f"HTTP {resp.status_code}: {resp.text[:200]}"
    except Exception as e:
        return False, f"Connection failed: {str(e)}"


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
async def _fetch_page(client: httpx.AsyncClient, page: int, per_page: int = 50) -> list:
    resp = await client.get(
        f"{_woo_base_url()}/products",
        auth=_auth(),
        params={"page": page, "per_page": per_page, "status": "publish"},
    )
    resp.raise_for_status()
    return resp.json()


async def fetch_all_products() -> AsyncGenerator[Dict[str, Any], None]:
    """Yield all WooCommerce products using page-based pagination."""
    page = 1
    per_page = 50

    async with httpx.AsyncClient(timeout=30.0) as client:
        while True:
            products = await _fetch_page(client, page, per_page)
            if not products:
                break

            for product in products:
                if product.get("type") == "variable":
                    product["variation_details"] = []
                    variation_page = 1
                    while True:
                        resp = await client.get(
                            f"{_woo_base_url()}/products/{product['id']}/variations",
                            auth=_auth(), params={"page": variation_page, "per_page": 100},
                        )
                        resp.raise_for_status()
                        variations = resp.json()
                        product["variation_details"].extend(variations)
                        if len(variations) < 100:
                            break
                        variation_page += 1
                yield product

            logger.info(f"WooCommerce: fetched page {page} with {len(products)} products")

            if len(products) < per_page:
                break  # Last page
            page += 1


def normalize_woocommerce_product(product: Dict[str, Any]) -> Dict[str, Any]:
    """Convert WooCommerce REST product to internal product format."""
    # Price
    price = None
    try:
        if product.get("price"):
            price = float(product["price"])
        elif product.get("regular_price"):
            price = float(product["regular_price"])
    except (ValueError, TypeError):
        price = None

    compare_at_price = None
    try:
        if product.get("regular_price") and product.get("sale_price"):
            compare_at_price = float(product["regular_price"])
    except (ValueError, TypeError):
        compare_at_price = None

    # Images
    images = []
    for i, img in enumerate(product.get("images", [])):
        images.append({
            "url": img.get("src", ""),
            "alt_text": img.get("alt", ""),
            "position": i,
            "is_primary": i == 0,
        })

    # Variants (WooCommerce calls them "variations" — they're separate API objects)
    # For now, capture attribute combinations from product-level data
    variants = []
    for v in product.get("variation_details", []):
        options = [a.get("option", "") for a in v.get("attributes", [])]
        variants.append({
            "external_variant_id": str(v["id"]), "sku": v.get("sku"),
            "title": " / ".join(options),
            "price": float(v["price"]) if v.get("price") else None,
            "compare_at_price": float(v["regular_price"]) if v.get("sale_price") and v.get("regular_price") else None,
            "stock": v.get("stock_quantity"),
            "is_available": v.get("stock_status") in ("instock", "onbackorder"),
            **{f"option{i+1}": options[i] if i < len(options) else None for i in range(3)},
        })

    # Categories
    categories = []
    for cat in product.get("categories", []):
        slug = cat.get("slug", cat["name"].lower().replace(" ", "-"))
        categories.append({"name": cat["name"], "slug": slug})

    # Availability
    stock_status = product.get("stock_status", "instock")
    in_stock = stock_status == "instock"
    availability = "preorder" if stock_status == "onbackorder" else ("in_stock" if in_stock else "out_of_stock")

    stock_quantity = product.get("stock_quantity")

    return {
        "source_type": "woocommerce",
        "external_product_id": str(product["id"]),
        "name": product.get("name", ""),
        "slug": product.get("slug"),
        "sku": product.get("sku"),
        "description": product.get("description") or product.get("short_description"),
        "short_description": product.get("short_description"),
        "price": price,
        "compare_at_price": compare_at_price,
        "stock": stock_quantity,
        "availability": availability,
        "source_url": product.get("permalink"),
        "is_active": product.get("status") == "publish",
        "source_updated_at": parse_timestamp(product.get("date_modified_gmt") or product.get("date_modified")),
        "images": images,
        "variants": variants,
        "categories": categories,
    }

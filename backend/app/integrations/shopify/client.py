"""
Shopify GraphQL Admin API client.
Uses cursor-based pagination to retrieve all products.
"""
import logging
from typing import Tuple, List, Optional, Dict, Any, AsyncGenerator

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from app.core.config import settings

logger = logging.getLogger(__name__)

from app.integrations.timestamps import parse_timestamp


def _shopify_base_url() -> str:
    domain = settings.shopify_store_domain.strip().rstrip("/")
    if not domain:
        raise ValueError("SHOPIFY_STORE_DOMAIN is not configured")
    return f"https://{domain}/admin/api/{settings.shopify_api_version}/graphql.json"


def _headers() -> dict:
    return {
        "X-Shopify-Access-Token": settings.shopify_admin_access_token,
        "Content-Type": "application/json",
    }


PRODUCTS_QUERY = """
query GetProducts($first: Int!, $after: String) {
  products(first: $first, after: $after) {
    pageInfo {
      hasNextPage
      endCursor
    }
    edges {
      node {
        id
        title
        handle
        descriptionHtml
        description
        status
        onlineStoreUrl
        createdAt
        updatedAt
        priceRangeV2 {
          minVariantPrice { amount currencyCode }
          maxVariantPrice { amount currencyCode }
        }
        featuredImage {
          url
          altText
        }
        images(first: 10) {
          pageInfo { hasNextPage endCursor }
          edges {
            node {
              url
              altText
            }
          }
        }
        variants(first: 50) {
          pageInfo { hasNextPage endCursor }
          edges {
            node {
              id
              title
              sku
              price
              compareAtPrice
              availableForSale
              inventoryQuantity
              selectedOptions {
                name
                value
              }
            }
          }
        }
        collections(first: 5) {
          pageInfo { hasNextPage endCursor }
          edges {
            node {
              id
              title
              handle
            }
          }
        }
      }
    }
  }
}
"""


async def test_shopify_connection() -> Tuple[bool, str]:
    """Test Shopify API connection."""
    if not settings.shopify_store_domain or not settings.shopify_admin_access_token:
        return False, "Shopify credentials not configured"
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                _shopify_base_url(),
                headers=_headers(),
                json={"query": "{ shop { name } }"},
            )
            resp.raise_for_status()
            data = resp.json()
            if "errors" in data:
                return False, f"GraphQL error: {data['errors']}"
            shop_name = data.get("data", {}).get("shop", {}).get("name", "Unknown")
            return True, f"Connected to Shopify store: {shop_name}"
    except Exception as e:
        return False, f"Connection failed: {str(e)}"


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
async def _fetch_page(client: httpx.AsyncClient, cursor: Optional[str] = None) -> dict:
    resp = await client.post(
        _shopify_base_url(),
        headers=_headers(),
        json={
            "query": PRODUCTS_QUERY,
            "variables": {"first": 10, "after": cursor},
        },
    )
    resp.raise_for_status()
    body = resp.json()
    if body.get('errors'):
        raise ValueError(f"Shopify GraphQL error: {body['errors']}")
    return body


async def fetch_all_products() -> AsyncGenerator[Dict[str, Any], None]:
    """Yield all Shopify products using cursor pagination."""
    cursor = None
    has_next = True

    async with httpx.AsyncClient(timeout=30.0) as client:
        while has_next:
            data = await _fetch_page(client, cursor)

            if "errors" in data:
                raise ValueError(f"Shopify GraphQL error: {data['errors']}")

            products_data = data.get("data", {}).get("products", {})
            edges = products_data.get("edges", [])
            page_info = products_data.get("pageInfo", {})

            for edge in edges:
                node = edge['node']
                for field, selection in (
                    ('images', 'url altText'),
                    ('variants', 'id title sku price compareAtPrice availableForSale inventoryQuantity selectedOptions { name value }'),
                    ('collections', 'id title handle'),
                ):
                    connection = node.get(field, {})
                    while connection.get('pageInfo', {}).get('hasNextPage'):
                        next_cursor = connection['pageInfo']['endCursor']
                        query = 'query($id: ID!, $after: String) { product(id: $id) { ' + field + '(first: 100, after: $after) { pageInfo { hasNextPage endCursor } edges { node { ' + selection + ' } } } } }'
                        response = await client.post(_shopify_base_url(), headers=_headers(), json={
                            'query': query, 'variables': {'id': node['id'], 'after': next_cursor},
                        })
                        response.raise_for_status()
                        body = response.json()
                        if body.get('errors'):
                            raise ValueError('Shopify nested connection request failed')
                        page = body['data']['product'][field]
                        if page.get('pageInfo', {}).get('hasNextPage') and page['pageInfo']['endCursor'] == next_cursor:
                            raise ValueError('Shopify returned a repeated nested cursor')
                        connection['edges'].extend(page['edges'])
                        connection['pageInfo'] = page['pageInfo']
                yield node

            has_next = page_info.get("hasNextPage", False)
            next_cursor = page_info.get("endCursor")
            if has_next and (not next_cursor or next_cursor == cursor):
                raise ValueError('Shopify returned an invalid pagination cursor')
            cursor = next_cursor
            logger.info(f"Shopify: fetched {len(edges)} products, hasNextPage={has_next}")


def normalize_shopify_product(node: Dict[str, Any]) -> Dict[str, Any]:
    """Convert Shopify GraphQL product node to internal product format."""
    external_id = node["id"].split("/")[-1]  # gid://shopify/Product/12345 → 12345

    # Price: use minimum variant price
    min_price = node.get("priceRangeV2", {}).get("minVariantPrice", {})
    price = float(min_price.get("amount", 0)) if min_price else None

    # Images
    images = []
    featured = node.get("featuredImage")
    if featured:
        images.append({
            "url": featured["url"],
            "alt_text": featured.get("altText", ""),
            "position": 0,
            "is_primary": True,
        })
    for i, img_edge in enumerate(node.get("images", {}).get("edges", [])):
        img = img_edge["node"]
        if img["url"] != (featured["url"] if featured else None):
            images.append({
                "url": img["url"],
                "alt_text": img.get("altText", ""),
                "position": i + 1,
                "is_primary": False,
            })

    # Variants
    variants = []
    for v_edge in node.get("variants", {}).get("edges", []):
        v = v_edge["node"]
        options = v.get("selectedOptions", [])
        variants.append({
            "external_variant_id": v["id"].split("/")[-1],
            "title": v.get("title"),
            "sku": v.get("sku"),
            "price": float(v["price"]) if v.get("price") else None,
            "compare_at_price": float(v["compareAtPrice"]) if v.get("compareAtPrice") else None,
            "stock": v.get("inventoryQuantity"),
            "is_available": v.get("availableForSale", True),
            "option1": options[0]["value"] if len(options) > 0 else None,
            "option2": options[1]["value"] if len(options) > 1 else None,
            "option3": options[2]["value"] if len(options) > 2 else None,
        })

    # Categories (collections)
    categories = []
    for c_edge in node.get("collections", {}).get("edges", []):
        c = c_edge["node"]
        categories.append({"name": c["title"], "slug": c["handle"]})

    # Availability
    has_stock = any(v.get("is_available") for v in variants) if variants else True
    availability = "in_stock" if has_stock else "out_of_stock"
    if node.get("status") == "ARCHIVED":
        availability = "discontinued"

    return {
        "source_type": "shopify",
        "external_product_id": external_id,
        "name": node["title"],
        "slug": node.get("handle"),
        "description": node.get("descriptionHtml") or node.get("description"),
        "price": price,
        "availability": availability,
        "source_url": node.get("onlineStoreUrl"),
        "is_active": node.get("status", "ACTIVE") == "ACTIVE",
        "source_updated_at": parse_timestamp(node.get("updatedAt")),
        "sku": variants[0].get("sku") if variants else None,
        "stock": sum(v["stock"] or 0 for v in variants) if variants else None,
        "images": images,
        "variants": variants,
        "categories": categories,
    }

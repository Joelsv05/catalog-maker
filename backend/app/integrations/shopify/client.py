"""
Shopify GraphQL Admin API client.
Uses cursor-based pagination to retrieve all products.
"""
import logging
from typing import Tuple, List, Optional, Dict, Any, AsyncGenerator

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

logger = logging.getLogger(__name__)

from app.integrations.timestamps import parse_timestamp


from app.integrations.shopify.auth import graphql_request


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
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            data = await graphql_request(client, "{ shop { name } }")
            shop_name = data["data"]["shop"]["name"]
            if not shop_name:
                return False, "Shopify returned no store name"
            return True, f"Connected to Shopify store: {shop_name}"
    except Exception:
        # Never return upstream response bodies or credentials to the admin UI.
        return False, "Shopify connection failed. Check client credentials, shop, and app installation/scopes."


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
async def _fetch_page(client: httpx.AsyncClient, cursor: Optional[str] = None) -> dict:
    return await graphql_request(client, PRODUCTS_QUERY, {"first": 10, "after": cursor})


async def fetch_all_products() -> AsyncGenerator[Dict[str, Any], None]:
    """Yield all Shopify products using cursor pagination."""
    cursor = None
    has_next = True

    async with httpx.AsyncClient(timeout=30.0) as client:
        while has_next:
            data = await _fetch_page(client, cursor)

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
                        next_cursor = connection['pageInfo'].get('endCursor')
                        if not next_cursor:
                            raise ValueError('Shopify returned a missing nested cursor')
                        query = 'query($id: ID!, $after: String) { product(id: $id) { ' + field + '(first: 100, after: $after) { pageInfo { hasNextPage endCursor } edges { node { ' + selection + ' } } } } }'
                        body = await graphql_request(client, query, {'id': node['id'], 'after': next_cursor})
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

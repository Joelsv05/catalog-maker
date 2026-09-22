"""
Populate Real Shopify Store with 50+ Products.

Usage:
  python scripts/populate_shopify_store.py

Requires in .env:
  SHOPIFY_STORE_DOMAIN=your-store.myshopify.com
  SHOPIFY_ADMIN_ACCESS_TOKEN=shpat_xxxx
"""
import os
import sys
import time
import httpx
from dotenv import load_dotenv

load_dotenv()

SHOPIFY_STORE_DOMAIN = os.getenv("SHOPIFY_STORE_DOMAIN", "").strip().rstrip("/")
SHOPIFY_ADMIN_ACCESS_TOKEN = os.getenv("SHOPIFY_ADMIN_ACCESS_TOKEN", "").strip()

if not SHOPIFY_STORE_DOMAIN or not SHOPIFY_ADMIN_ACCESS_TOKEN:
    print("ERROR: SHOPIFY_STORE_DOMAIN and SHOPIFY_ADMIN_ACCESS_TOKEN must be set in .env")
    sys.exit(1)

URL = f"https://{SHOPIFY_STORE_DOMAIN}/admin/api/2024-10/graphql.json"
HEADERS = {
    "X-Shopify-Access-Token": SHOPIFY_ADMIN_ACCESS_TOKEN,
    "Content-Type": "application/json",
}

MUTATION = """
mutation CreateProduct($input: ProductInput!) {
  productCreate(input: $input) {
    product {
      id
      title
      handle
    }
    userErrors {
      field
      message
    }
  }
}
"""

CARPET_TITLES = [
    "Rajdhani Imperial Medallion Rug", "Kashmir Heritage Pure Silk Carpet",
    "Isfahan Royal Garden Rug", "Tabriz Floral Sovereign Carpet",
    "Bokhara Artisan Geometric Runner", "Nain Classic Ivory Floor Cover",
    "Herat Antique Arabesque Rug", "Qom Vintage Silk Prayer Rug",
    "Oushak Distressed Warm Neutral Rug", "Anatolian Tribal Kilim Rug",
    "Jaipur Hand-Tufted Wool Rug", "Agra Moghul Crest Area Carpet",
    "Persian Crimson Blossom Runner", "Scandinavian Minimalist Flatweave",
    "Contemporary Abstract Slate Rug", "Moroccan Berber Trellis Carpet",
    "Kashan Deep Indigo Heritage Rug", "Shiraz Nomadic Diamond Kilim",
    "Shirvan Star Medallion Carpet", "Hamadan Hand-Spun Wool Rug",
    "Sarouk Floral Vintage Carpet", "Bakhtiari Garden Panel Rug",
    "Malayer Rustic Runner Rug", "Kerman Antique Rose Carpet",
    "Sultanabad Heritage Large Carpet", "Afshar Geometric Diamond Rug",
    "Beluch Handwoven Tribal Rug", "Lori Nomadic Wool Kilim",
    "Yalameh Multi-Bordered Floor Cover", "Senneh Fine Weave Flat Carpet",
    "Bijar Iron Rug Heavy Wool", "Heriz Geometric Terracotta Carpet",
    "Ghashghai Sunset Kilim", "Kuba Caucasian Antique Rug",
    "Kazak Bold Geometric Runner", "Daghestan Star Motif Rug",
    "Karabagh Rose Floral Carpet", "Genje Striped Runner",
    "Talish Circular Medallion Carpet", "Khorasan Floral Vine Rug",
    "Mashhad Ruby Red Traditional Rug", "Qashqai Tree of Life Kilim",
    "Turkmen Elephant Footprint Rug", "Tekke Deep Burgundy Carpet",
    "Yomut Diamond Pattern Runner", "Baluch Vintage Dark Wool Rug",
    "Chodor Octagonal Medallion Rug", "Ersari Heritage Camel Hair Rug",
    "Saryk Tribal Weave Floor Covering", "Kizil-Ayak Antique Runner",
    "Beshiro Red Field Carpet", "Salor Imperial Silk-Weft Carpet"
]


def create_products():
    print(f"Connecting to Shopify store: {SHOPIFY_STORE_DOMAIN}")
    created = 0

    with httpx.Client(timeout=30.0) as client:
        # Check shop
        resp = client.post(URL, headers=HEADERS, json={"query": "{ shop { name } }"})
        if resp.status_code != 200 or "errors" in resp.json():
            print(f"Failed to authenticate with Shopify: {resp.text}")
            sys.exit(1)
        shop_name = resp.json().get("data", {}).get("shop", {}).get("name")
        print(f"Authenticated with store '{shop_name}'. Creating products...")

        for i, title in enumerate(CARPET_TITLES):
            price = round(299.0 + (i * 45) % 1500, 2)
            payload = {
                "query": MUTATION,
                "variables": {
                    "input": {
                        "title": title,
                        "descriptionHtml": f"<p>Authentic hand-knotted {title}. Crafted with generational artisanal techniques.</p>",
                        "status": "ACTIVE",
                        "variants": [
                            {
                                "price": str(price),
                                "sku": f"SHP-{1000 + i}",
                            }
                        ],
                    }
                },
            }
            res = client.post(URL, headers=HEADERS, json=payload)
            if res.status_code == 200:
                body = res.json()
                data = body.get("data", {}).get("productCreate", {})
                errors = data.get("userErrors", [])
                if errors:
                    print(f"[{i+1}/52] Error creating {title}: {errors}")
                else:
                    prod = data.get("product", {})
                    created += 1
                    print(f"[{i+1}/52] Created: {prod.get('title')} ({prod.get('id')})")
            else:
                print(f"[{i+1}/52] HTTP error {res.status_code}: {res.text}")

            time.sleep(0.5)  # Rate limiting safety

    print(f"\nDone! Created {created}/{len(CARPET_TITLES)} products in Shopify store.")


if __name__ == "__main__":
    create_products()

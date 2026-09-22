"""
Populate Real WooCommerce Store with 50+ Products.

Usage:
  python scripts/populate_woocommerce_store.py

Requires in .env:
  WOOCOMMERCE_STORE_URL=https://your-wordpress-site.com
  WOOCOMMERCE_CONSUMER_KEY=ck_xxxx
  WOOCOMMERCE_CONSUMER_SECRET=cs_xxxx
"""
import os
import sys
import time
import httpx
from dotenv import load_dotenv

load_dotenv()

WOOCOMMERCE_STORE_URL = os.getenv("WOOCOMMERCE_STORE_URL", "").strip().rstrip("/")
WOOCOMMERCE_CONSUMER_KEY = os.getenv("WOOCOMMERCE_CONSUMER_KEY", "").strip()
WOOCOMMERCE_CONSUMER_SECRET = os.getenv("WOOCOMMERCE_CONSUMER_SECRET", "").strip()

if not WOOCOMMERCE_STORE_URL or not WOOCOMMERCE_CONSUMER_KEY or not WOOCOMMERCE_CONSUMER_SECRET:
    print("ERROR: WOOCOMMERCE_STORE_URL, WOOCOMMERCE_CONSUMER_KEY, and WOOCOMMERCE_CONSUMER_SECRET must be set in .env")
    sys.exit(1)

BASE_URL = f"{WOOCOMMERCE_STORE_URL}/wp-json/wc/v3"
AUTH = (WOOCOMMERCE_CONSUMER_KEY, WOOCOMMERCE_CONSUMER_SECRET)

DECOR_TITLES = [
    "Solid Sheesham Dining Table", "Artisanal Brass Temple Lantern",
    "Hand-Carved Jodhpur Armchair", "Inlaid Marble Centerpiece Platter",
    "Handwoven Pashmina Fringe Throw", "Stoneware Studio Ceramic Vase",
    "Fluted Oak Bedside Console", "Brushed Brass Multi-Arm Candelabra",
    "Rustic Reclaimed Wood Bench", "Terracotta Glazed Urn",
    "Mid-Century Rattan Lounge Seat", "Cast Iron Geometric Bookends",
    "Mother of Pearl Inlay Chest", "Hand-Tufted Cotton Floor Pouf",
    "Antique Bronze Floor Lamp", "Woven Cane Dining Chair",
    "Sculpted Alabaster Table Lamp", "Teak Root Organic Coffee Table",
    "Carved Floral Wall Mirror Frame", "Hammered Copper Fruit Bowl",
    "Slatted Walnut TV Credenza", "Art Deco Brass Wall Sconce",
    "Hand-Thrown Porcelain Pitcher", "Velvet Accent Dressing Stool",
    "Heritage Indian Spice Box Décor", "Bespoke Mango Wood Sideboard",
    "Ribbed Ceramic Pendant Light", "Woven Abaca Accent Rug",
    "Live-Edge Acacia Console", "Etched Brass Tea Service Tray",
    "Linen Upholstered Daybed", "Black Marble Sphere Bookends",
    "Hand-Blocked Indigo Cushion Set", "Distressed Iron Plant Pedestal",
    "Wicker & Teak Veranda Chair", "Earthenware Fermentation Jar Vase",
    "Spindle Back Solid Teak Bench", "Gilded Leaf Vanity Mirror",
    "Natural Jute Hanging Planter", "Turned Wood Decorative Urn",
    "Industrial Iron Rivet Stool", "Parchment Paper Drum Chandelier",
    "Brocade Silk Table Runner", "Glazed Celadon Serving Bowl",
    "Minimalist Ash Wood Coffee Table", "Vintage Metal Milk Canister",
    "Hand-Knot Macrame Wall Tapestry", "Carved Soapstone Tealight Lantern",
    "French Cane Bookshelf Cabinet", "Smoked Glass Brass Chandelier",
    "Reclaimed Railway Sleeper Table", "Monolithic Sandstone Garden Vessel"
]


def create_products():
    print(f"Connecting to WooCommerce store: {WOOCOMMERCE_STORE_URL}")
    created = 0

    with httpx.Client(timeout=30.0) as client:
        # Check system status
        resp = client.get(f"{BASE_URL}/system_status", auth=AUTH)
        if resp.status_code != 200:
            print(f"Failed to connect to WooCommerce: HTTP {resp.status_code}: {resp.text[:300]}")
            sys.exit(1)
        print("Connected to WooCommerce store. Creating products in batches...")

        # Batch in groups of 10
        batch_size = 10
        for i in range(0, len(DECOR_TITLES), batch_size):
            chunk = DECOR_TITLES[i:i + batch_size]
            create_items = []
            for j, title in enumerate(chunk):
                idx = i + j
                price = round(89.0 + (idx * 32.5) % 850, 2)
                create_items.append({
                    "name": title,
                    "type": "simple",
                    "regular_price": str(price),
                    "description": f"<p>Artisanal {title}. Individually crafted using traditional methods and sustainable materials.</p>",
                    "short_description": f"<p>Curated {title} for refined living spaces.</p>",
                    "sku": f"WC-{2000 + idx}",
                    "manage_stock": True,
                    "stock_quantity": 15 + (idx * 3) % 25,
                    "status": "publish",
                })

            res = client.post(
                f"{BASE_URL}/products/batch",
                auth=AUTH,
                json={"create": create_items},
            )
            if res.status_code in (200, 201):
                data = res.json()
                successful = data.get("create", [])
                created += len(successful)
                print(f"Created batch {i // batch_size + 1}: {len(successful)} products.")
            else:
                print(f"Batch failed: HTTP {res.status_code}: {res.text[:200]}")

            time.sleep(1)

    print(f"\nDone! Created {created}/{len(DECOR_TITLES)} products in WooCommerce store.")


if __name__ == "__main__":
    create_products()

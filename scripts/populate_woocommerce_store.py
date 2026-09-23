"""Create 52 products in an authorized WooCommerce DEVELOPMENT store.
Run from repository root: python scripts/populate_woocommerce_store.py --confirm-development-store
Reuses deterministic SKUs so reruns do not create duplicates.
"""
import argparse
import os
import time
import httpx
from dotenv import load_dotenv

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
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--confirm-development-store', action='store_true', required=True)
    parser.parse_args()
    load_dotenv()
    base = os.environ['WOOCOMMERCE_STORE_URL'].rstrip('/') + '/wp-json/wc/v3'
    auth = (os.environ['WOOCOMMERCE_CONSUMER_KEY'], os.environ['WOOCOMMERCE_CONSUMER_SECRET'])
    completed = 0
    with httpx.Client(auth=auth, timeout=60) as client:
        def request(method, path, **kwargs):
            r = client.request(method, base + path, **kwargs)
            r.raise_for_status()
            value = r.json()
            if isinstance(value, dict) and value.get('code'):
                raise RuntimeError(value.get('message', value['code']))
            return value
        categories = request('GET', '/products/categories', params={'slug': 'catalog-maker-demo'})
        category = categories[0] if categories else request('POST', '/products/categories', json={
            'name': 'Catalog Maker Demo', 'slug': 'catalog-maker-demo'})
        for i, title in enumerate(DECOR_TITLES):
            sku = f'CM-DEMO-WC-{i+1:03d}'
            existing = request('GET', '/products', params={'sku': sku})
            variable = i % 10 == 0
            data = {'name': title, 'sku': sku, 'status': 'publish',
                'type': 'variable' if variable else 'simple',
                'description': f'<p>{title}. Individually crafted from sustainable materials for refined living spaces.</p>',
                'categories': [{'id': category['id']}],
                'images': [{'src': 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=960&q=80', 'alt': title}],
            }
            price = 89 + (i * 32.5) % 850
            if variable:
                data['attributes'] = [{'name': 'Finish', 'visible': True, 'variation': True, 'options': ['Natural', 'Walnut']}]
            else:
                data.update(regular_price=str(price), manage_stock=True, stock_quantity=0 if i % 9 == 0 else 15)
            product = request('PUT', f"/products/{existing[0]['id']}", json=data) if existing else request('POST', '/products', json=data)
            if variable:
                variations = request('GET', f"/products/{product['id']}/variations", params={'per_page':100})
                for j, finish in enumerate(['Natural', 'Walnut']):
                    vsku = f'{sku}-{j}'
                    old = next((v for v in variations if v['sku'] == vsku), None)
                    path = f"/products/{product['id']}/variations"
                    if old: path += f"/{old['id']}"
                    request('PUT' if old else 'POST', path, json={'sku': vsku, 'regular_price': str(price + j*20),
                        'manage_stock': True, 'stock_quantity': 10, 'attributes': [{'name': 'Finish', 'option': finish}]})
            completed += 1
            print(f'{completed}/52 ready: {title}')
            time.sleep(0.25)
    print(f'{completed} products ready. Import through Catalog Maker admin and record the sync.')

if __name__ == '__main__':
    create_products()

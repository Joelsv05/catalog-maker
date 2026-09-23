from pathlib import Path
p=Path('scripts/populate_shopify_store.py');s=p.read_text(encoding='utf-8')
titles=s[s.index('CARPET_TITLES = ['):s.index('\n\n\ndef create_products')]
s='''"""Create 52 products in an authorized Shopify DEVELOPMENT store only.
Run from repository root: python scripts/populate_shopify_store.py --confirm-development-store
Requires read_products, write_products; images are sent through productCreate media.
"""
import argparse
import os
import time
import httpx
from dotenv import load_dotenv

CREATE = """mutation($product: ProductCreateInput!, $media: [CreateMediaInput!]) {
  productCreate(product: $product, media: $media) {
    product { id title variants(first: 1) { nodes { id } } }
    userErrors { field message }
  }
}"""
UPDATE = """mutation($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
  productVariantsBulkUpdate(productId: $productId, variants: $variants) {
    productVariants { id } userErrors { field message }
  }
}"""

def graphql(client, url, headers, query, variables=None):
    response = client.post(url, headers=headers, json={"query": query, "variables": variables or {}})
    response.raise_for_status()
    body = response.json()
    if body.get("errors"):
        raise RuntimeError(str(body["errors"]))
    return body["data"]

'''+titles+'''

def create_products():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--confirm-development-store', action='store_true', required=True)
    parser.parse_args()
    load_dotenv()
    domain = os.environ['SHOPIFY_STORE_DOMAIN'].strip().rstrip('/')
    token = os.environ['SHOPIFY_ADMIN_ACCESS_TOKEN']
    version = os.getenv('SHOPIFY_API_VERSION', '2026-07')
    url = f'https://{domain}/admin/api/{version}/graphql.json'
    headers = {'X-Shopify-Access-Token': token}
    completed = 0
    with httpx.Client(timeout=60) as client:
        graphql(client, url, headers, '{ shop { name } }')
        for i, title in enumerate(CARPET_TITLES):
            handle = f'catalog-maker-demo-{i+1:03d}'
            lookup = graphql(client, url, headers,
                'query($q: String!) { products(first: 1, query: $q) { nodes { id variants(first: 1) { nodes { id } } } } }',
                {'q': f'handle:{handle}'})['products']['nodes']
            if lookup:
                product = lookup[0]
            else:
                result = graphql(client, url, headers, CREATE, {'product': {
                    'title': title, 'handle': handle, 'status': 'ACTIVE',
                    'productType': 'Handcrafted Rugs', 'tags': ['Catalog Maker Demo'],
                    'descriptionHtml': f'<p>{title}: hand-woven wool, heritage motifs, suitable for living rooms. Size 5 x 8 ft.</p>',
                }, 'media': [{'mediaContentType': 'IMAGE', 'alt': title,
                    'originalSource': 'https://images.unsplash.com/photo-1600121848594-d8644e57abab?auto=format&fit=crop&w=960&q=80'}]})['productCreate']
                if result.get('userErrors'):
                    raise RuntimeError(str(result['userErrors']))
                product = result['product']
            result = graphql(client, url, headers, UPDATE, {'productId': product['id'], 'variants': [{
                'id': product['variants']['nodes'][0]['id'], 'price': str(299 + (i * 45) % 1500),
                'inventoryItem': {'sku': f'CM-DEMO-SHP-{i+1:03d}', 'tracked': False},
            }]})['productVariantsBulkUpdate']
            if result.get('userErrors'):
                raise RuntimeError(str(result['userErrors']))
            completed += 1
            print(f'{completed}/52 ready: {title}')
            time.sleep(0.5)
    print(f'{completed} products ready. Import through Catalog Maker admin; record the actual sync.')

if __name__ == '__main__':
    create_products()
''';p.write_text(s,encoding='utf-8')
p=Path('scripts/populate_woocommerce_store.py');s=p.read_text(encoding='utf-8');titles=s[s.index('DECOR_TITLES = ['):s.index('\n\n\ndef create_products')]
s='''"""Create 52 products in an authorized WooCommerce DEVELOPMENT store.
Run from repository root: python scripts/populate_woocommerce_store.py --confirm-development-store
Reuses deterministic SKUs so reruns do not create duplicates.
"""
import argparse
import os
import time
import httpx
from dotenv import load_dotenv

'''+titles+'''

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
''';p.write_text(s,encoding='utf-8')

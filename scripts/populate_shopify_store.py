"""Create 52 products in an authorized Shopify DEVELOPMENT store only.
Run from repository root: python scripts/populate_shopify_store.py --confirm-development-store
Requires read_products, write_products; images are sent through productCreate media.
"""
import argparse
import os
import asyncio
import sys
from pathlib import Path
import httpx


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

async def graphql(client, query, variables=None):
    from app.integrations.shopify.auth import graphql_request
    return (await graphql_request(client, query, variables))["data"]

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

async def populate_products():
    completed = 0
    async with httpx.AsyncClient(timeout=60) as client:
        await graphql(client, '{ shop { name } }')
        for i, title in enumerate(CARPET_TITLES):
            handle = f'catalog-maker-demo-{i+1:03d}'
            lookup = (await graphql(client,
                'query($q: String!) { products(first: 1, query: $q) { nodes { id variants(first: 1) { nodes { id } } } } }',
                {'q': f'handle:{handle}'}))['products']['nodes']
            if lookup:
                product = lookup[0]
            else:
                result = (await graphql(client, CREATE, {'product': {
                    'title': title, 'handle': handle, 'status': 'ACTIVE',
                    'productType': 'Handcrafted Rugs', 'tags': ['Catalog Maker Demo'],
                    'descriptionHtml': f'<p>{title}: hand-woven wool, heritage motifs, suitable for living rooms. Size 5 x 8 ft.</p>',
                }, 'media': [{'mediaContentType': 'IMAGE', 'alt': title,
                    'originalSource': 'https://images.unsplash.com/photo-1600121848594-d8644e57abab?auto=format&fit=crop&w=960&q=80'}]}))['productCreate']
                if result.get('userErrors'):
                    raise RuntimeError(str(result['userErrors']))
                product = result['product']
            result = (await graphql(client, UPDATE, {'productId': product['id'], 'variants': [{
                'id': product['variants']['nodes'][0]['id'], 'price': str(299 + (i * 45) % 1500),
                'inventoryItem': {'sku': f'CM-DEMO-SHP-{i+1:03d}', 'tracked': False},
            }]}))['productVariantsBulkUpdate']
            if result.get('userErrors'):
                raise RuntimeError(str(result['userErrors']))
            completed += 1
            print(f'{completed}/52 ready: {title}')
            await asyncio.sleep(0.5)
    print(f'{completed} products ready. Import through Catalog Maker admin; record the actual sync.')

def create_products():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--confirm-development-store', action='store_true', required=True)
    parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    sys.path.insert(0, str(root / 'backend'))
    os.chdir(root / 'backend')
    asyncio.run(populate_products())


if __name__ == '__main__':
    create_products()

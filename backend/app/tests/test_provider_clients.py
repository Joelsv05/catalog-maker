"""HTTP-boundary tests; never contact a real store."""
import json
import httpx
import pytest
from app.integrations.shopify import client as shopify
from app.integrations.shopify import auth as shopify_auth
from app.integrations.woocommerce import client as woo


@pytest.mark.anyio
async def test_shopify_product_and_nested_pagination(monkeypatch):
    calls = []
    def handle(request):
        if request.url.path.endswith('/oauth/access_token'):
            return httpx.Response(200, json={'access_token': 'mock-token', 'expires_in': 86400})
        assert request.headers['X-Shopify-Access-Token'] == 'mock-token'
        body = json.loads(request.content)
        calls.append(body)
        if 'GetProducts' in body['query']:
            after = body['variables']['after']
            node = {'id': 'gid://shopify/Product/' + ('2' if after else '1'), 'title': 'Rug',
                    'variants': {'edges': [], 'pageInfo': {'hasNextPage': not after, 'endCursor': 'v1'}}}
            return httpx.Response(200, json={'data': {'products': {'edges': [{'node': node}],
                'pageInfo': {'hasNextPage': not after, 'endCursor': 'p2' if after else 'p1'}}}})
        return httpx.Response(200, json={'data': {'product': {'variants': {
            'edges': [{'node': {'id': 'gid://shopify/ProductVariant/7', 'price': '12', 'selectedOptions': []}}],
            'pageInfo': {'hasNextPage': False, 'endCursor': 'v2'}}}}})
    real = httpx.AsyncClient
    monkeypatch.setattr(shopify_auth.settings, 'shopify_shop', 'test')
    monkeypatch.setattr(shopify.httpx, 'AsyncClient', lambda **kw: real(transport=httpx.MockTransport(handle), **kw))
    values = [p async for p in shopify.fetch_all_products()]
    assert len(values) == 2
    assert values[0]['variants']['edges'][0]['node']['price'] == '12'
    assert len(calls) == 3
    assert calls[0]['variables']['first'] == 10


@pytest.mark.anyio
async def test_woo_product_and_variation_pages(monkeypatch):
    paths = []
    def handle(request):
        paths.append((request.url.path, request.url.params.get('page')))
        page = int(request.url.params['page'])
        if request.url.path.endswith('/variations'):
            return httpx.Response(200, json=[{'id': 700 + i, 'sku': f'V{i}'} for i in range(100)] if page == 1 else [{'id': 900}])
        if page == 1:
            return httpx.Response(200, json=[{'id': i, 'type': 'variable' if i == 1 else 'simple'} for i in range(1, 51)])
        return httpx.Response(200, json=[{'id': 51, 'type': 'simple'}])
    real = httpx.AsyncClient
    monkeypatch.setattr(woo.settings, 'woocommerce_store_url', 'https://woo.example.com')
    monkeypatch.setattr(woo.httpx, 'AsyncClient', lambda **kw: real(transport=httpx.MockTransport(handle), **kw))
    values = [p async for p in woo.fetch_all_products()]
    assert len(values) == 51
    assert len(values[0]['variation_details']) == 101
    assert ('/wp-json/wc/v3/products/1/variations', '2') in paths


@pytest.mark.anyio
async def test_shopify_http_error_never_connected(monkeypatch):
    real = httpx.AsyncClient
    monkeypatch.setattr(shopify_auth.settings, 'shopify_shop', 'test')
    monkeypatch.setattr(shopify_auth.settings, 'shopify_client_secret', 'test-secret')
    monkeypatch.setattr(shopify.httpx, 'AsyncClient', lambda **kw: real(transport=httpx.MockTransport(lambda r: httpx.Response(401, json={})), **kw))
    success, _ = await shopify.test_shopify_connection()
    assert not success

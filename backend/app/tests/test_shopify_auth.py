import asyncio
import importlib.util
import json
from pathlib import Path
from urllib.parse import parse_qs

import httpx
import pytest

from app.integrations.shopify import auth


def test_settings_use_client_credentials(monkeypatch):
    from app.core.config import Settings
    monkeypatch.setenv('SHOPIFY_SHOP', 'configured-shop')
    monkeypatch.setenv('SHOPIFY_CLIENT_ID', 'configured-client')
    monkeypatch.setenv('SHOPIFY_CLIENT_SECRET', 'configured-secret')
    monkeypatch.setenv('SHOPIFY_API_VERSION', '2026-07')
    config = Settings(_env_file=None)
    assert config.shopify_shop == 'configured-shop'
    assert config.shopify_client_id == 'configured-client'
    assert config.shopify_client_secret == 'configured-secret'
    assert config.shopify_api_version == '2026-07'
    assert 'configured-secret' not in repr(config)


@pytest.mark.anyio
async def test_admin_connection_endpoint_uses_oauth(client, monkeypatch):
    from app.tests.conftest import get_admin_token
    from app.integrations.shopify import client as shopify
    admin_token = await get_admin_token(client)
    requests = []
    def handle(request):
        requests.append(request.url.path)
        if request.url.path.endswith('/access_token'):
            return httpx.Response(200, json={'access_token': 'private-token', 'expires_in': 86400})
        assert request.headers['X-Shopify-Access-Token'] == 'private-token'
        return httpx.Response(200, json={'data': {'shop': {'name': 'Mock Store'}}})
    real_client = httpx.AsyncClient
    monkeypatch.setattr(shopify.httpx, 'AsyncClient', lambda **kw: real_client(transport=httpx.MockTransport(handle), **kw))
    response = await client.post('/api/v1/admin/connections/shopify/test',
                                 headers={'Authorization': f'Bearer {admin_token}'})
    assert response.status_code == 200
    assert response.json() == {'success': True, 'message': 'Connected to Shopify store: Mock Store'}
    assert len(requests) == 2


@pytest.mark.anyio
async def test_auth_failure_does_not_expose_response_secrets(monkeypatch):
    from app.integrations.shopify import client as shopify
    real_client = httpx.AsyncClient
    transport = httpx.MockTransport(lambda r: httpx.Response(401, json={'error': 'test-secret private-token'}))
    monkeypatch.setattr(shopify.httpx, 'AsyncClient', lambda **kw: real_client(transport=transport, **kw))
    ok, message = await shopify.test_shopify_connection()
    assert not ok
    assert 'test-secret' not in message and 'private-token' not in message


@pytest.mark.anyio
async def test_credentials_cache_expiry_and_rotation(monkeypatch):
    now = [100.0]
    monkeypatch.setattr(auth.time, 'monotonic', lambda: now[0])
    calls = []

    def handle(request):
        calls.append(request)
        assert str(request.url) == 'https://test.myshopify.com/admin/oauth/access_token'
        assert request.headers['Content-Type'] == 'application/x-www-form-urlencoded'
        assert parse_qs(request.content.decode()) == {
            'grant_type': ['client_credentials'], 'client_id': ['test-client'],
            'client_secret': [auth.settings.shopify_client_secret]}
        return httpx.Response(200, json={'access_token': f'token-{len(calls)}', 'expires_in': 3600})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
        assert await asyncio.gather(*(auth.token_cache.get(client) for _ in range(5))) == ['token-1'] * 5
        now[0] = 3639
        assert await auth.token_cache.get(client) == 'token-1'
        now[0] = 3641
        assert await auth.token_cache.get(client) == 'token-2'
        monkeypatch.setattr(auth.settings, 'shopify_client_secret', 'rotated-secret')
        assert await auth.token_cache.get(client) == 'token-3'
    assert len(calls) == 3


@pytest.mark.anyio
async def test_graphql_refreshes_once_on_unauthorized():
    tokens, requests = [], []

    def handle(request):
        if request.url.path.endswith('/access_token'):
            tokens.append(f'token-{len(tokens)}')
            return httpx.Response(200, json={'access_token': tokens[-1], 'expires_in': 86400})
        requests.append(request)
        assert request.url.path == '/admin/api/2026-07/graphql.json'
        assert request.headers['X-Shopify-Access-Token'] == tokens[-1]
        return httpx.Response(401, json={}) if len(requests) == 1 else httpx.Response(200, json={'data': {'shop': {'name': 'Demo'}}})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
        result = await auth.graphql_request(client, '{ shop { name } }')
        assert result['data']['shop']['name'] == 'Demo'
        await auth.graphql_request(client, '{ shop { name } }')
    assert len(tokens) == 2
    assert len(requests) == 3


@pytest.mark.anyio
@pytest.mark.parametrize('body', [{}, {'access_token': '', 'expires_in': 100},
    {'access_token': 'secret', 'expires_in': 0}, {'access_token': 'secret', 'expires_in': 'NaN'}])
async def test_bad_token_response_not_cached(body):
    async with httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(200, json=body))) as client:
        with pytest.raises(auth.ShopifyError, match='authentication failed'):
            await auth.token_cache.get(client)
    assert auth.token_cache._token is None


@pytest.mark.anyio
async def test_missing_credentials_do_not_send_requests(monkeypatch):
    monkeypatch.setattr(auth.settings, 'shopify_client_secret', '')
    def handle(request):
        pytest.fail('Missing credentials must not make a request')
    async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
        with pytest.raises(auth.ShopifyError, match='not configured'):
            await auth.token_cache.get(client)


@pytest.mark.anyio
async def test_population_creates_52_and_reuses_existing_handles(monkeypatch):
    path = Path(__file__).resolve().parents[3] / 'scripts' / 'populate_shopify_store.py'
    spec = importlib.util.spec_from_file_location('populate_shopify', path)
    script = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(script)
    products, updates, grants = {}, [], []

    def handle(request):
        if request.url.path.endswith('/access_token'):
            grants.append(1)
            return httpx.Response(200, json={'access_token': 'mock-token', 'expires_in': 86400})
        assert request.headers['X-Shopify-Access-Token'] == 'mock-token'
        body = json.loads(request.content)
        query, variables = body['query'], body['variables']
        if 'productCreate' in query:
            item = variables['product']
            product = {'id': str(len(products) + 1), 'variants': {'nodes': [{'id': 'variant'}]}}
            products[item['handle']] = product
            assert item['title'] and item['descriptionHtml'] and variables['media']
            data = {'productCreate': {'product': product, 'userErrors': []}}
        elif 'productVariantsBulkUpdate' in query:
            updates.append(variables)
            assert float(variables['variants'][0]['price']) > 0
            assert variables['variants'][0]['inventoryItem']['sku']
            data = {'productVariantsBulkUpdate': {'userErrors': []}}
        elif 'products(' in query:
            product = products.get(variables['q'].removeprefix('handle:'))
            data = {'products': {'nodes': [product] if product else []}}
        else:
            data = {'shop': {'name': 'Mock'}}
        return httpx.Response(200, json={'data': data})

    real_client = httpx.AsyncClient
    monkeypatch.setattr(script.httpx, 'AsyncClient', lambda **kw: real_client(transport=httpx.MockTransport(handle), **kw))
    async def no_sleep(_):
        pass
    monkeypatch.setattr(script.asyncio, 'sleep', no_sleep)
    await script.populate_products()
    await script.populate_products()
    assert len(products) == 52
    assert len(updates) == 104
    assert len(grants) == 1

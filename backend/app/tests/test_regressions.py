from copy import deepcopy
from datetime import timezone
import pytest
from sqlalchemy import select
from app.sync.engine import _upsert_product, _do_sync
from app.models.product import Product
from app.models.sync import SyncRun, SyncError
from app.models.source import SourceConnection
from app.integrations.timestamps import parse_timestamp
from app.integrations.woocommerce.client import normalize_woocommerce_product
from app.core.config import Settings


def payload(ext):
    return dict(source_type='shopify', external_product_id=ext, name='Regression rug',
                price=12, stock=4, availability='in_stock', is_active=True,
                images=[], variants=[], categories=[])


@pytest.mark.anyio
@pytest.mark.parametrize('field,value', [
    ('images', [{'url': 'https://example.com/new.jpg'}]),
    ('variants', [{'external_variant_id': 'v1', 'price': 20, 'option1': 'Blue'}]),
    ('categories', [{'slug': 'regression', 'name': 'Regression'}]),
    ('price', 15), ('stock', 0), ('description', 'Updated description'),
    ('price', None),
])
async def test_all_change_types(db, field, value):
    p = payload(f'regression-{field}-{value}')
    await _upsert_product(db, p)
    await db.commit()
    p[field] = value
    assert await _upsert_product(db, p) == 'updated'
    await db.commit()
    assert await _upsert_product(db, p) == 'unchanged'


def test_timestamps_and_variations():
    for value in ['2026-09-23T10:20:00Z', '2026-09-23T10:20:00', '2026-09-23T12:20:00+02:00']:
        assert parse_timestamp(value).tzinfo == timezone.utc
        assert parse_timestamp(value).hour == 10
    p = normalize_woocommerce_product({'id': 4, 'name': 'Variable', 'status': 'publish',
        'date_modified_gmt': '2026-09-23T10:20:00', 'variation_details': [
        {'id': 8, 'sku': 'BLUE', 'price': '42.50', 'stock_quantity': 0,
         'stock_status': 'outofstock', 'attributes': [{'name': 'Color', 'option': 'Blue'}]}]})
    assert p['source_updated_at'].tzinfo == timezone.utc
    assert p['variants'][0]['option1'] == 'Blue'
    assert p['variants'][0]['price'] == 42.5
    assert not p['variants'][0]['is_available']


def test_production_rejects_defaults():
    with pytest.raises(ValueError):
        Settings(app_env='production', _env_file=None)
    valid = dict(app_env='production', admin_password='a-unique-long-password', jwt_secret_key='a'*40,
                 cors_origins='https://catalog.example.com', database_url='postgresql://u:p@host/db', _env_file=None)
    assert Settings(**valid).app_env == 'production'
    with pytest.raises(ValueError):
        Settings(**{**valid, 'cors_origins': '*'})


@pytest.mark.anyio
async def test_real_sync_failure_preserves_previous_data(db, monkeypatch):
    from app.integrations.shopify import client
    good = payload('preserved-regression')
    await _upsert_product(db, good)
    await db.commit()
    async def source():
        yield {**good, 'price': 'not-a-number'}
        yield payload('after-bad-product')
        raise RuntimeError('provider unavailable')
    monkeypatch.setattr(client, 'fetch_all_products', source)
    monkeypatch.setattr(client, 'normalize_shopify_product', lambda x: x)
    run = SyncRun(source_type='shopify', status='running')
    db.add(run); await db.commit()
    rid = run.id
    await _do_sync(db, 'shopify', rid)
    previous = (await db.execute(select(Product).where(Product.external_product_id == good['external_product_id']))).scalar_one()
    assert previous.price == 12
    await db.refresh(run)
    assert run.status == 'failed'
    assert run.products_added == 1
    assert run.products_failed == 1
    errors = (await db.execute(select(SyncError).where(SyncError.sync_run_id == rid))).scalars().all()
    assert len(errors) == 2
    conn = (await db.execute(select(SourceConnection).where(SourceConnection.source_type == 'shopify'))).scalar_one()
    count = len((await db.execute(select(Product).where(Product.source_type == 'shopify'))).scalars().all())
    assert conn.product_count == count
    assert not conn.is_connected

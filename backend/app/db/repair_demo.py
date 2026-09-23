"""Reclassify only records bearing the old demo seeder's unmistakable IDs."""
from sqlalchemy import select, func
from app.models.product import Product
from app.models.sync import SyncRun
from app.models.source import SourceConnection


async def repair_legacy_demo(db):
    rows = (await db.execute(select(Product).where(
        Product.external_product_id.like('gid://shopify/Product/demo-%') |
        Product.external_product_id.like('woo-demo-%')
    ))).scalars().all()
    for p in rows:
        p.source_type = 'manual'
        p.source_url = None
    runs = (await db.execute(select(SyncRun).where(SyncRun.summary.like('Dev/Evaluation Demo import:%')))).scalars().all()
    for run in runs:
        run.status = 'failed'
        run.summary = 'Local demo generation only. This was not a provider import.'
    await db.flush()
    for conn in (await db.execute(select(SourceConnection))).scalars():
        real = (await db.execute(select(SyncRun).where(SyncRun.source_type == conn.source_type, SyncRun.status.in_(['completed', 'partial'])))).scalars().first()
        if not real:
            conn.is_connected = False
            conn.last_sync_at = None
            conn.last_sync_status = None
        conn.product_count = (await db.execute(select(func.count(Product.id)).where(Product.source_type == conn.source_type))).scalar_one()

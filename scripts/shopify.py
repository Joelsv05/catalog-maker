"""Shopify-only operations. Run from the repository root: python scripts/shopify.py test|sync."""
import argparse
import asyncio
import os
import sys
from pathlib import Path


async def main(action):
    from app.integrations.shopify.client import test_shopify_connection

    ok, message = await test_shopify_connection()
    print(message)
    if not ok:
        return 1
    if action == "test":
        return 0

    from app.db.session import AsyncSessionLocal
    from app.models.sync import SyncRun
    from app.sync.engine import run_sync

    async with AsyncSessionLocal() as db:
        run = SyncRun(source_type="shopify", status="running")
        db.add(run)
        await db.commit()
        await db.refresh(run)
        run_id = run.id
    await run_sync("shopify", run_id)
    async with AsyncSessionLocal() as db:
        run = await db.get(SyncRun, run_id)
        print(f"Status={run.status}, Discovered={run.products_discovered}, "
              f"Added={run.products_added}, Updated={run.products_updated}, Failed={run.products_failed}")
        return 0 if run.status == "completed" and not run.products_failed else 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("test", "sync"))
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    sys.path.insert(0, str(root / "backend"))
    os.chdir(root / "backend")
    sys.exit(asyncio.run(main(args.action)))

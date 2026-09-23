"""
Test Live Shopify and WooCommerce Sync.

Usage:
  python scripts/test_live_sync.py shopify
  python scripts/test_live_sync.py woocommerce
"""
import sys
from pathlib import Path
import os
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
os.chdir(ROOT / "backend")
import asyncio
from app.db.session import AsyncSessionLocal
from app.integrations.shopify.client import test_shopify_connection
from app.integrations.woocommerce.client import test_woocommerce_connection
from app.sync.engine import run_sync
from app.models.sync import SyncRun
from sqlalchemy import select


async def main():
    target = sys.argv[1].lower() if len(sys.argv) > 1 else "all"

    if target in ("shopify", "all"):
        print("\n--- Testing Shopify Connection ---")
        ok, msg = await test_shopify_connection()
        print(f"Shopify status: {'OK' if ok else 'FAILED'} — {msg}")

    if target in ("woocommerce", "all"):
        print("\n--- Testing WooCommerce Connection ---")
        ok, msg = await test_woocommerce_connection()
        print(f"WooCommerce status: {'OK' if ok else 'FAILED'} — {msg}")

    if target in ("shopify", "woocommerce"):
        print(f"\nTriggering live sync for: {target}")
        async with AsyncSessionLocal() as db:
            sr = SyncRun(source_type=target, status="running")
            db.add(sr)
            await db.commit()
            await db.refresh(sr)
            sr_id = sr.id

        await run_sync(target, sr_id)

        async with AsyncSessionLocal() as db:
            res = await db.execute(select(SyncRun).where(SyncRun.id == sr_id))
            run = res.scalar_one()
            print(f"Sync Result: Status={run.status}, Discovered={run.products_discovered}, Added={run.products_added}, Updated={run.products_updated}, Failed={run.products_failed}")
            print(f"Summary: {run.summary}")


if __name__ == "__main__":
    asyncio.run(main())

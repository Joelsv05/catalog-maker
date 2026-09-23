"""Seed initial data: admin user and catalog settings."""
import logging

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import get_password_hash
from app.db.session import AsyncSessionLocal
from app.models.admin import AdminUser
from app.models.settings import CatalogSettings

logger = logging.getLogger(__name__)


async def seed_initial_data():
    """Create default admin user and catalog settings if they don't exist."""
    async with AsyncSessionLocal() as db:
        await _seed_admin(db)
        await _seed_settings(db)
        from app.db.repair_demo import repair_legacy_demo
        await repair_legacy_demo(db)
        await db.commit()


async def _seed_admin(db: AsyncSession):
    result = await db.execute(select(AdminUser).where(AdminUser.email == settings.admin_email))
    existing = result.scalar_one_or_none()
    if not existing:
        admin = AdminUser(
            email=settings.admin_email,
            hashed_password=get_password_hash(settings.admin_password),
            is_active=True,
        )
        db.add(admin)
        logger.info(f"Created default admin: {settings.admin_email}")
    else:
        # Sync password with environment variable on startup
        existing.hashed_password = get_password_hash(settings.admin_password)
        existing.is_active = True


async def _seed_settings(db: AsyncSession):
    result = await db.execute(select(CatalogSettings))
    existing = result.scalar_one_or_none()
    if not existing:
        cs = CatalogSettings(
            business_name="My Catalog",
            whatsapp_number="",
            active_design="design_a",
        )
        db.add(cs)
        logger.info("Created default catalog settings.")

"""Category service."""
import re
import logging
from typing import List, Optional

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.category import Category, ProductCategory
from app.schemas.schemas import CategoryOut, CategoryCreate, CategoryUpdate

logger = logging.getLogger(__name__)


def slugify(text: str) -> str:
    text = text.lower().strip()
    text = re.sub(r"[^\w\s-]", "", text)
    text = re.sub(r"[\s_-]+", "-", text)
    return text[:200]


async def get_categories(db: AsyncSession, visible_only: bool = True) -> List[CategoryOut]:
    q = select(Category).order_by(Category.display_order, Category.name)
    if visible_only:
        q = q.where(Category.is_visible == True)
    result = await db.execute(q)
    categories = result.scalars().all()
    return [CategoryOut.model_validate(c) for c in categories]


async def get_category_by_id(db: AsyncSession, category_id: int) -> Optional[Category]:
    result = await db.execute(select(Category).where(Category.id == category_id))
    return result.scalar_one_or_none()


async def create_category(db: AsyncSession, data: CategoryCreate) -> Category:
    slug = data.slug or slugify(data.name)
    cat = Category(
        name=data.name,
        slug=slug,
        description=data.description,
        is_visible=data.is_visible,
        display_order=data.display_order,
    )
    db.add(cat)
    await db.commit()
    await db.refresh(cat)
    return cat


async def update_category(
    db: AsyncSession, category_id: int, data: CategoryUpdate
) -> Optional[Category]:
    result = await db.execute(select(Category).where(Category.id == category_id))
    cat = result.scalar_one_or_none()
    if not cat:
        return None
    for field, val in data.model_dump(exclude_none=True).items():
        setattr(cat, field, val)
    await db.commit()
    await db.refresh(cat)
    return cat


async def delete_category(db: AsyncSession, category_id: int) -> bool:
    result = await db.execute(select(Category).where(Category.id == category_id))
    cat = result.scalar_one_or_none()
    if not cat:
        return False
    await db.delete(cat)
    await db.commit()
    return True


async def get_category_product_count(db: AsyncSession, category_id: int) -> int:
    result = await db.execute(
        select(func.count()).where(ProductCategory.category_id == category_id)
    )
    return result.scalar_one()

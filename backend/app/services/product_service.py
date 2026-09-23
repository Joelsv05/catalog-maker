"""
Product service — handles all product CRUD, listing, and search operations.
Uses selectinload to avoid N+1 queries.
"""
import re
import logging
from typing import Optional, List, Tuple

from sqlalchemy import func, or_, select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload, load_only

from app.models.product import Product
from app.models.image import ProductImage
from app.models.category import Category, ProductCategory
from app.schemas.schemas import ProductListItem, ProductDetail, PaginatedProducts

logger = logging.getLogger(__name__)

DEFAULT_IMAGE = "https://placehold.co/400x400/e2e8f0/94a3b8?text=No+Image"


def slugify(text: str) -> str:
    text = text.lower().strip()
    text = re.sub(r"[^\w\s-]", "", text)
    text = re.sub(r"[\s_-]+", "-", text)
    return text[:200]


def _product_list_item(product: Product) -> ProductListItem:
    """Convert ORM Product to minimal list schema."""
    primary_image = next((img for img in product.images if img.is_primary), None)
    if not primary_image and product.images:
        primary_image = product.images[0]

    return ProductListItem(
        id=product.id,
        name=product.name,
        slug=product.slug,
        price=product.price,
        compare_at_price=product.compare_at_price,
        availability=product.availability,
        is_active=product.is_active,
        source_type=product.source_type,
        thumbnail_url=primary_image.thumbnail_url if primary_image else None,
        primary_image_url=primary_image.url if primary_image else DEFAULT_IMAGE,
        category_ids=[pc.category_id for pc in product.product_categories],
    )


async def get_products(
    db: AsyncSession,
    page: int = 1,
    page_size: int = 24,
    search: Optional[str] = None,
    category_id: Optional[int] = None,
    availability: Optional[str] = None,
    source_type: Optional[str] = None,
    is_active: bool = True,
) -> PaginatedProducts:
    """Return paginated, filtered product list with minimal payload."""

    q = (
        select(Product)
        .options(
            load_only(Product.id, Product.name, Product.slug, Product.price, Product.compare_at_price, Product.availability, Product.is_active, Product.source_type),
            selectinload(Product.images),
            selectinload(Product.product_categories),
        )
        .where(Product.is_active == is_active)
    )

    if search:
        pattern = f"%{search}%"
        q = q.where(
            or_(
                Product.name.ilike(pattern),
                Product.sku.ilike(pattern),
                Product.description.ilike(pattern),
            )
        )

    if availability:
        q = q.where(Product.availability == availability)

    if source_type:
        q = q.where(Product.source_type == source_type)

    if category_id:
        q = q.join(ProductCategory, ProductCategory.product_id == Product.id).where(
            ProductCategory.category_id == category_id
        )

    # Count total (separate query for accuracy)
    count_q = select(func.count()).select_from(q.subquery())
    total_result = await db.execute(count_q)
    total = total_result.scalar_one()

    # Paginate
    offset = (page - 1) * page_size
    q = q.order_by(Product.created_at.desc(), Product.id.desc()).offset(offset).limit(page_size)
    result = await db.execute(q)
    products = result.scalars().unique().all()

    total_pages = max(1, (total + page_size - 1) // page_size)

    return PaginatedProducts(
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        items=[_product_list_item(p) for p in products],
    )


async def get_product_detail(db: AsyncSession, product_id: int, public: bool = True) -> Optional[ProductDetail]:
    """Return full product detail including images, variants, categories."""
    q = (
        select(Product)
        .options(
            selectinload(Product.images),
            selectinload(Product.variants),
            selectinload(Product.product_categories).selectinload(ProductCategory.category),
        )
        .where(Product.id == product_id)
        .where(Product.is_active == True if public else True)
    )
    result = await db.execute(q)
    product = result.scalar_one_or_none()
    if not product:
        return None

    categories = [pc.category for pc in product.product_categories]
    return ProductDetail(
        id=product.id,
        source_type=product.source_type,
        external_product_id=product.external_product_id,
        name=product.name,
        slug=product.slug,
        sku=product.sku,
        description=product.description,
        short_description=product.short_description,
        price=product.price,
        compare_at_price=product.compare_at_price,
        stock=product.stock,
        availability=product.availability,
        source_url=product.source_url,
        is_active=product.is_active,
        images=product.images,
        variants=product.variants,
        categories=categories,
        created_at=product.created_at,
        updated_at=product.updated_at,
    )


async def get_related_products(
    db: AsyncSession, product_id: int, limit: int = 6
) -> List[ProductListItem]:
    """Get related products by shared category."""
    # Get category IDs for this product
    cat_q = select(ProductCategory.category_id).where(
        ProductCategory.product_id == product_id
    )
    cat_result = await db.execute(cat_q)
    category_ids = [row[0] for row in cat_result.all()]

    if not category_ids:
        # Fallback: return recent products
        q = (
            select(Product)
            .options(selectinload(Product.images), selectinload(Product.product_categories))
            .where(Product.id != product_id, Product.is_active == True)
            .order_by(Product.created_at.desc())
            .limit(limit)
        )
    else:
        q = (
            select(Product)
            .options(selectinload(Product.images), selectinload(Product.product_categories))
            .join(ProductCategory, ProductCategory.product_id == Product.id)
            .where(
                ProductCategory.category_id.in_(category_ids),
                Product.id != product_id,
                Product.is_active == True,
            )
            .distinct()
            .limit(limit)
        )

    result = await db.execute(q)
    products = result.scalars().unique().all()
    return [_product_list_item(p) for p in products]

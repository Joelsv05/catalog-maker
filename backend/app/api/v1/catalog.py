"""
Public catalog API router.
All endpoints are unauthenticated and return customer-facing data.
"""
import time
import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.deps import get_db
from app.models.settings import CatalogSettings
from app.schemas.schemas import (
    CategoryOut,
    PaginatedProducts,
    ProductDetail,
    ProductListItem,
    SettingsOut,
)
from app.services import product_service, category_service

router = APIRouter()
logger = logging.getLogger(__name__)


@router.get("/settings", response_model=SettingsOut)
async def get_settings(db: AsyncSession = Depends(get_db)):
    """Get public catalog configuration."""
    result = await db.execute(select(CatalogSettings))
    settings = result.scalar_one_or_none()
    if not settings:
        raise HTTPException(status_code=404, detail="Settings not configured")
    return settings


@router.get("/categories", response_model=list[CategoryOut])
async def get_categories(db: AsyncSession = Depends(get_db)):
    """Get all visible categories."""
    return await category_service.get_categories(db, visible_only=True)


@router.get("/products", response_model=PaginatedProducts)
async def get_products(
    request: Request,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=24, ge=1, le=100),
    search: Optional[str] = Query(default=None, max_length=200),
    category_id: Optional[int] = Query(default=None),
    availability: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    """Get paginated, searchable, filterable product list. Minimal payload for performance."""
    start = time.perf_counter()
    result = await product_service.get_products(
        db=db,
        page=page,
        page_size=page_size,
        search=search,
        category_id=category_id,
        availability=availability,
    )
    elapsed_ms = (time.perf_counter() - start) * 1000
    logger.info(f"GET /products page={page} search={search!r} → {result.total} total ({elapsed_ms:.1f}ms)")
    return result


@router.get("/products/{product_id}", response_model=ProductDetail)
async def get_product_detail(
    product_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Get full product detail including images, variants, and categories."""
    product = await product_service.get_product_detail(db, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@router.get("/products/{product_id}/related", response_model=list[ProductListItem])
async def get_related_products(
    product_id: int,
    limit: int = Query(default=6, ge=1, le=20),
    db: AsyncSession = Depends(get_db),
):
    """Get related products by shared category."""
    return await product_service.get_related_products(db, product_id, limit)

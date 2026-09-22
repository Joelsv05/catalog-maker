"""Pydantic schemas for API responses and requests."""
from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict


# ── Image Schemas ────────────────────────────────────────────────────────────
class ImageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    url: str
    thumbnail_url: Optional[str] = None
    alt_text: Optional[str] = None
    position: int
    is_primary: bool


# ── Variant Schemas ───────────────────────────────────────────────────────────
class VariantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: Optional[str] = None
    sku: Optional[str] = None
    price: Optional[float] = None
    compare_at_price: Optional[float] = None
    stock: Optional[int] = None
    is_available: bool
    option1: Optional[str] = None
    option2: Optional[str] = None
    option3: Optional[str] = None


# ── Category Schemas ──────────────────────────────────────────────────────────
class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    slug: str
    description: Optional[str] = None
    is_visible: bool
    display_order: int


class CategoryCreate(BaseModel):
    name: str
    slug: str
    description: Optional[str] = None
    is_visible: bool = True
    display_order: int = 0


class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    description: Optional[str] = None
    is_visible: Optional[bool] = None
    display_order: Optional[int] = None


# ── Product Schemas (List — minimal payload) ──────────────────────────────────
class ProductListItem(BaseModel):
    """Minimal product data for list/grid views — keeps API responses small."""
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    slug: Optional[str] = None
    price: Optional[float] = None
    compare_at_price: Optional[float] = None
    availability: str
    is_active: bool
    source_type: str
    thumbnail_url: Optional[str] = None  # computed from primary image
    primary_image_url: Optional[str] = None
    category_ids: List[int] = []


# ── Product Schemas (Detail — full payload) ───────────────────────────────────
class ProductDetail(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    source_type: str
    external_product_id: Optional[str] = None
    name: str
    slug: Optional[str] = None
    sku: Optional[str] = None
    description: Optional[str] = None
    short_description: Optional[str] = None
    price: Optional[float] = None
    compare_at_price: Optional[float] = None
    stock: Optional[int] = None
    availability: str
    source_url: Optional[str] = None
    is_active: bool
    images: List[ImageOut] = []
    variants: List[VariantOut] = []
    categories: List[CategoryOut] = []
    created_at: datetime
    updated_at: datetime


# ── Image Create Schema ────────────────────────────────────────────────────────
class ImageCreate(BaseModel):
    url: str
    alt_text: Optional[str] = None
    position: int = 0
    is_primary: bool = False


# ── Product Admin CRUD ────────────────────────────────────────────────────────
class ProductCreate(BaseModel):
    name: str
    slug: Optional[str] = None
    sku: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = None
    compare_at_price: Optional[float] = None
    stock: Optional[int] = None
    availability: str = "in_stock"
    is_active: bool = True
    source_type: str = "manual"
    category_ids: Optional[List[int]] = []
    image_urls: Optional[List[str]] = []


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    sku: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = None
    compare_at_price: Optional[float] = None
    stock: Optional[int] = None
    availability: Optional[str] = None
    is_active: Optional[bool] = None
    category_ids: Optional[List[int]] = None


# ── Paginated Response ────────────────────────────────────────────────────────
class PaginatedProducts(BaseModel):
    total: int
    page: int
    page_size: int
    total_pages: int
    items: List[ProductListItem]


# ── Settings Schemas ──────────────────────────────────────────────────────────
class SettingsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    business_name: str
    whatsapp_number: str
    active_design: str
    tagline: Optional[str] = None
    logo_url: Optional[str] = None
    primary_color: Optional[str] = None


class SettingsUpdate(BaseModel):
    business_name: Optional[str] = None
    whatsapp_number: Optional[str] = None
    active_design: Optional[str] = None
    tagline: Optional[str] = None
    logo_url: Optional[str] = None
    primary_color: Optional[str] = None


# ── Sync Schemas ──────────────────────────────────────────────────────────────
class SyncRunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    source_type: str
    started_at: datetime
    finished_at: Optional[datetime] = None
    status: str
    products_discovered: int
    products_added: int
    products_updated: int
    products_unchanged: int
    products_failed: int
    summary: Optional[str] = None


class SyncErrorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    external_product_id: Optional[str] = None
    error_type: str
    error_message: str
    created_at: datetime


class SyncRunDetail(SyncRunOut):
    errors: List[SyncErrorOut] = []


# ── Source Connection Schemas ─────────────────────────────────────────────────
class SourceConnectionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    source_type: str
    store_url: Optional[str] = None
    is_connected: bool
    last_sync_at: Optional[datetime] = None
    last_sync_status: Optional[str] = None
    product_count: int


# ── Dashboard Schema ──────────────────────────────────────────────────────────
class DashboardStats(BaseModel):
    total_products: int
    active_products: int
    out_of_stock: int
    shopify_products: int
    woocommerce_products: int
    manual_products: int
    total_categories: int
    last_shopify_sync: Optional[datetime] = None
    last_woocommerce_sync: Optional[datetime] = None
    last_shopify_status: Optional[str] = None
    last_woocommerce_status: Optional[str] = None

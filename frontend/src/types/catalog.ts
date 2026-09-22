/**
 * Catalog Maker Type Definitions.
 */

export interface ProductImage {
  id: number;
  url: string;
  thumbnail_url?: string | null;
  alt_text?: string | null;
  position: number;
  is_primary: boolean;
}

export interface ProductVariant {
  id: number;
  external_variant_id?: string | null;
  title?: string | null;
  sku?: string | null;
  price?: number | null;
  compare_at_price?: number | null;
  stock?: number | null;
  is_available: boolean;
  option1?: string | null;
  option2?: string | null;
  option3?: string | null;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  is_visible: boolean;
  display_order: number;
}

export interface ProductListItem {
  id: number;
  name: string;
  slug?: string | null;
  price?: number | null;
  compare_at_price?: number | null;
  availability: 'in_stock' | 'out_of_stock' | 'discontinued';
  is_active: boolean;
  source_type: 'shopify' | 'woocommerce' | 'manual';
  thumbnail_url?: string | null;
  primary_image_url?: string | null;
  category_ids: number[];
}

export interface ProductDetail {
  id: number;
  source_type: 'shopify' | 'woocommerce' | 'manual';
  external_product_id?: string | null;
  name: string;
  slug?: string | null;
  sku?: string | null;
  description?: string | null;
  short_description?: string | null;
  price?: number | null;
  compare_at_price?: number | null;
  stock?: number | null;
  availability: 'in_stock' | 'out_of_stock' | 'discontinued';
  source_url?: string | null;
  is_active: boolean;
  images: ProductImage[];
  variants: ProductVariant[];
  categories: Category[];
  created_at: string;
  updated_at: string;
}

export interface PaginatedProducts {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  items: ProductListItem[];
}

export interface CatalogSettings {
  id: number;
  business_name: string;
  whatsapp_number: string;
  active_design: 'design_a' | 'design_b' | string;
  tagline?: string | null;
  logo_url?: string | null;
  primary_color?: string | null;
}

export interface DashboardStats {
  total_products: number;
  active_products: number;
  out_of_stock: number;
  shopify_products: number;
  woocommerce_products: number;
  manual_products: number;
  total_categories: number;
  last_shopify_sync?: string | null;
  last_woocommerce_sync?: string | null;
  last_shopify_status?: string | null;
  last_woocommerce_status?: string | null;
}

export interface SyncError {
  id: number;
  external_product_id?: string | null;
  error_type: string;
  error_message: string;
  created_at: string;
}

export interface SyncRun {
  id: number;
  source_type: string;
  started_at: string;
  finished_at?: string | null;
  status: 'running' | 'completed' | 'failed' | 'partial';
  products_discovered: number;
  products_added: number;
  products_updated: number;
  products_unchanged: number;
  products_failed: number;
  summary?: string | null;
}

export interface SyncRunDetail extends SyncRun {
  errors: SyncError[];
}

export interface SourceConnection {
  id: number;
  source_type: string;
  store_url?: string | null;
  is_connected: boolean;
  last_sync_at?: string | null;
  last_sync_status?: string | null;
  product_count: number;
  notes?: string | null;
}

export interface WishlistItem {
  id: number;
  name: string;
  price?: number | null;
  primary_image_url?: string | null;
  availability: string;
  source_type: string;
}

export interface WhatsAppEnquiryItem {
  id: number;
  name: string;
  price?: number | null;
  primary_image_url?: string | null;
  sku?: string | null;
}

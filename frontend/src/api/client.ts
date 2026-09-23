/**
 * Typed API Client for Catalog Maker.
 * Handles both public catalog requests and authenticated admin operations.
 */
import type {
  CatalogSettings,
  Category,
  DashboardStats,
  PaginatedProducts,
  ProductDetail,
  ProductImage,
  ProductListItem,
  SourceConnection,
  SyncRun,
  SyncRunDetail,
} from '../types/catalog';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

function getToken(): string | null {
  return localStorage.getItem('catalog_admin_token');
}

export function setToken(token: string | null) {
  if (token) {
    localStorage.setItem('catalog_admin_token', token);
  } else {
    localStorage.removeItem('catalog_admin_token');
  }
}

const cache = new Map<string, { expires: number; promise: Promise<unknown> }>();

function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const read = !options.method || options.method === 'GET';
  const cacheable = read && endpoint.startsWith('/api/v1/catalog/') && !endpoint.endsWith('/settings');
  if (!read) cache.clear();
  const existing = cache.get(endpoint);
  if (cacheable && existing && existing.expires > Date.now()) return existing.promise as Promise<T>;
  const promise = fetchRequest<T>(endpoint, options).catch(error => { cache.delete(endpoint); throw error; });
  if (cacheable) {
    if (cache.size >= 100) cache.delete(cache.keys().next().value!);
    cache.set(endpoint, { expires: Date.now() + 15000, promise });
  }
  return promise;
}

async function fetchRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const headers = new Headers(options.headers || {});

  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const token = getToken();
  if (token && !endpoint.startsWith('/api/v1/catalog/')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, { ...options, headers });

  if (res.status === 204) {
    return {} as T;
  }

  if (!res.ok) {
    let errData: any = {};
    try {
      errData = await res.json();
    } catch {
      errData = { detail: res.statusText };
    }
    const message = errData?.detail || `API Request failed with status ${res.status}`;
    throw new ApiError(message, res.status, errData);
  }

  return res.json();
}

// ── Public Catalog API ─────────────────────────────────────────────────────────

export const api = {
  // Public
  getSettings: () => request<CatalogSettings>('/api/v1/catalog/settings'),
  getCategories: () => request<Category[]>('/api/v1/catalog/categories'),
  getProducts: (params?: {
    page?: number;
    page_size?: number;
    search?: string;
    category_id?: number;
    availability?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params?.page) sp.set('page', String(params.page));
    if (params?.page_size) sp.set('page_size', String(params.page_size));
    if (params?.search) sp.set('search', params.search);
    if (params?.category_id) sp.set('category_id', String(params.category_id));
    if (params?.availability && params.availability !== 'all') sp.set('availability', params.availability);
    const qs = sp.toString();
    return request<PaginatedProducts>(`/api/v1/catalog/products${qs ? `?${qs}` : ''}`);
  },
  getProductDetail: (id: number) => request<ProductDetail>(`/api/v1/catalog/products/${id}`),
  getRelatedProducts: (id: number, limit = 6) =>
    request<ProductListItem[]>(`/api/v1/catalog/products/${id}/related?limit=${limit}`),

  // Auth
  login: async (username: string, password: string) => {
    const body = new URLSearchParams();
    body.set('username', username);
    body.set('password', password);
    const data = await request<{ access_token: string; token_type: string; admin_email: string }>(
      '/api/v1/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      }
    );
    setToken(data.access_token);
    return data;
  },
  logout: () => {
    setToken(null);
  },
  isAuthenticated: () => !!getToken(),

  // Admin
  getDashboard: () => request<DashboardStats>('/api/v1/admin/dashboard'),
  getAdminProducts: (params?: {
    page?: number;
    page_size?: number;
    search?: string;
    category_id?: number;
    availability?: string;
    source_type?: string;
    is_active?: boolean;
  }) => {
    const sp = new URLSearchParams();
    if (params?.page) sp.set('page', String(params.page));
    if (params?.page_size) sp.set('page_size', String(params.page_size));
    if (params?.search) sp.set('search', params.search);
    if (params?.category_id) sp.set('category_id', String(params.category_id));
    if (params?.availability && params.availability !== 'all') sp.set('availability', params.availability);
    if (params?.source_type && params.source_type !== 'all') sp.set('source_type', params.source_type);
    if (params?.is_active !== undefined) sp.set('is_active', String(params.is_active));
    const qs = sp.toString();
    return request<PaginatedProducts>(`/api/v1/admin/products${qs ? `?${qs}` : ''}`);
  },
  getAdminProduct: (id: number) => request<ProductDetail>(`/api/v1/admin/products/${id}`),
  createProduct: (data: any) =>
    request<ProductDetail>('/api/v1/admin/products', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateProduct: (id: number, data: any) =>
    request<ProductDetail>(`/api/v1/admin/products/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteProduct: (id: number) =>
    request<void>(`/api/v1/admin/products/${id}`, {
      method: 'DELETE',
    }),

  // Images
  addProductImage: (productId: number, image: { url: string; alt_text?: string; is_primary?: boolean }) =>
    request<ProductImage>(`/api/v1/admin/products/${productId}/images`, {
      method: 'POST',
      body: JSON.stringify(image),
    }),
  deleteProductImage: (productId: number, imageId: number) =>
    request<void>(`/api/v1/admin/products/${productId}/images/${imageId}`, {
      method: 'DELETE',
    }),
  setPrimaryImage: (productId: number, imageId: number) =>
    request<ProductImage>(`/api/v1/admin/products/${productId}/images/${imageId}/primary`, {
      method: 'PUT',
    }),

  // Categories
  getAdminCategories: () => request<Category[]>('/api/v1/admin/categories'),
  createCategory: (data: { name: string; slug: string; description?: string; is_visible?: boolean }) =>
    request<Category>('/api/v1/admin/categories', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateCategory: (id: number, data: Partial<Category>) =>
    request<Category>(`/api/v1/admin/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteCategory: (id: number) =>
    request<void>(`/api/v1/admin/categories/${id}`, {
      method: 'DELETE',
    }),

  // Settings
  getAdminSettings: () => request<CatalogSettings>('/api/v1/admin/settings'),
  updateAdminSettings: (data: Partial<CatalogSettings>) =>
    request<CatalogSettings>('/api/v1/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  // Source Connections & Sync
  getConnections: () => request<SourceConnection[]>('/api/v1/admin/connections'),
  testConnection: (sourceType: 'shopify' | 'woocommerce') =>
    request<{ success: boolean; message: string }>(`/api/v1/admin/connections/${sourceType}/test`, {
      method: 'POST',
    }),
  updateConnection: (sourceType: string, data: { store_url?: string; notes?: string }) =>
    request<SourceConnection>(`/api/v1/admin/connections/${sourceType}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  triggerSync: (sourceType: 'shopify' | 'woocommerce') =>
    request<SyncRun>(`/api/v1/admin/sync/${sourceType}`, {
      method: 'POST',
    }),
  getSyncHistory: (sourceType?: string, limit = 20) => {
    const sp = new URLSearchParams();
    if (sourceType) sp.set('source_type', sourceType);
    sp.set('limit', String(limit));
    return request<SyncRun[]>(`/api/v1/admin/sync/history?${sp.toString()}`);
  },
  getSyncRunDetail: (id: number) => request<SyncRunDetail>(`/api/v1/admin/sync/history/${id}`),

  // Dev & Evaluation Seed
  seedDemoData: () =>
    request<{ status: string; shopify_products_count: number; woocommerce_products_count: number; total_demo_products: number }>(
      '/api/v1/admin/seed-demo',
      { method: 'POST' }
    ),
};

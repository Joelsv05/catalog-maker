# Catalog Maker: High-Speed Product Catalog Platform — Implementation Plan

This plan outlines the end-to-end execution to complete the Catalog Maker project from its current state, fulfilling every requirement in [Catalog_Maker_Examination_Assignment.pdf](file:///c:/Users/Joel/Documents/Catalog-Maker/Catalog_Maker_Examination_Assignment.pdf).

## User Review Required

> [!IMPORTANT]
> **External Credentials Status**:
> Live Shopify and WooCommerce stores require external API keys (`SHOPIFY_SHOP`, `SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET`, `SHOPIFY_API_VERSION=2026-07`, `WOOCOMMERCE_STORE_URL`, `WOOCOMMERCE_CONSUMER_KEY`, `WOOCOMMERCE_CONSUMER_SECRET`).
> 
> As specified in the assignment ("If the external environments cannot remain live..."), we will:
> 1. Complete and test the live integration clients (`app/integrations/shopify/client.py` and `app/integrations/woocommerce/client.py`).
> 2. Implement an automated **Realistic Demo Import & Simulation Engine** that can seed 50+ realistic Shopify products and 50+ WooCommerce products with rich categories, variants, and high-performance imagery directly into the database or via simulated sync, ensuring the entire system can be tested and demonstrated immediately.
> 3. Provide exact instructions for plugging in live store credentials whenever available.

## Status Analysis (Current State)

1. **Fully Implemented**:
   - Backend database schema with SQLAlchemy 2.0 async models (`Product`, `Category`, `ProductCategory`, `ProductImage`, `ProductVariant`, `SourceConnection`, `SyncRun`, `SyncError`, `CatalogSettings`, `AdminUser`).
   - Database session setup with SQLite async (`aiosqlite`) & PostgreSQL async (`asyncpg`).
   - Initial seed script (`seed_initial_data`: creates default admin `admin@catalogmaker.com` and default `CatalogSettings`).
   - Authentication system (`core/security.py`, JWT creation & validation, passlib bcrypt, `core/deps.py` for token verification).
   - Public Catalog API endpoints in `app/api/v1/catalog.py`: settings, categories, products list (paginated, search, category filter, availability filter), product details, related products.
   - Initial backend unit test suite (`app/tests/test_catalog.py` with 13 tests passing).

2. **Partially Implemented**:
   - Admin API (`app/api/v1/admin.py`): CRUD endpoints exist but lack image management sub-endpoints and comprehensive unit test coverage.
   - Shopify GraphQL Client & WooCommerce REST Client: scaffolded with pagination and normalization, but need mock tests and live verification handling.
   - Sync Engine (`app/sync/engine.py`): core upsert and error logging written, needs test verification of duplicate avoidance and change detection.

3. **Missing**:
   - **React Frontend**: `frontend/src/App.tsx` is still Vite default boilerplate. Needs complete React application:
     - API client layer with error resilience and caching
     - Customer Catalog with mobile-first layout
     - Search with debouncing, category tabs, availability filters
     - Product detail pop-up / modal with image gallery & lightbox
     - Wishlist using `localStorage`
     - Multi-product WhatsApp enquiry with formatted URL generator
     - Two substantially different catalog designs (Design A: Clean Boutique / Modern Grid; Design B: Editorial Showcase / Luxe Dark)
     - Dynamic design switcher controlled by backend settings
     - Full Admin Panel: Login, Dashboard, Product CRUD (with image upload/URLs, pricing, stock), Category management, Settings (WhatsApp number, Design switcher), Sync & Integrations status
   - Backend demo data seeder: 50+ Shopify + 50+ WooCommerce realistic products
   - Comprehensive backend test suite for admin endpoints, auth, and sync engine
   - Deployment configuration for Vercel + Railway + PostgreSQL (`railway.json`, `Procfile`, `vercel.json`)
   - `BUILD_STATUS.md` tracking all requirements

4. **Currently Fails to Run or Build**:
   - Frontend `node_modules` was missing; now installed via `npm install` and initial build passes.
   - Backend uvicorn server runs successfully on port 8000.

5. **External Credentials Required**:
   - Live Shopify Admin API and WooCommerce REST API keys are required for connecting to live production stores. All features function locally and testably using internal API and realistic seed data.

6. **Previous Agent State**:
   - Stopped after initial backend scaffold and committing `37a2f6e`.

---

## Proposed Changes

### Phase 1: Backend Polish & Demo Data Generation

#### [MODIFY] [backend/app/api/v1/admin.py](file:///c:/Users/Joel/Documents/Catalog-Maker/backend/app/api/v1/admin.py)
- Add image management endpoints:
  - `POST /api/v1/admin/products/{id}/images` (add image to product)
  - `DELETE /api/v1/admin/products/{id}/images/{image_id}` (delete image)
  - `PUT /api/v1/admin/products/{id}/images/{image_id}/primary` (set primary)
- Add demo seed endpoint:
  - `POST /api/v1/admin/seed-demo` (creates 50+ Shopify demo products and 50+ WooCommerce demo products with rich categories, images, and variants)

#### [NEW] [backend/app/db/demo_data.py](file:///c:/Users/Joel/Documents/Catalog-Maker/backend/app/db/demo_data.py)
- Generate 50+ Shopify products (Carpets, Rugs, Home Decor) with variants, pricing, high-quality images, and collections.
- Generate 50+ WooCommerce products (Textiles, Handcrafted Furniture, Accessories) with categories, regular/sale prices, stock quantities, and gallery images.
- Provide a standalone CLI script to run seed anytime: `python -m app.db.demo_data`.

#### [NEW] [backend/app/tests/test_admin.py](file:///c:/Users/Joel/Documents/Catalog-Maker/backend/app/tests/test_admin.py)
- Test admin login with valid/invalid credentials.
- Test dashboard stats endpoint.
- Test product CRUD (create, update price/stock, delete).
- Test category CRUD and visibility toggling.
- Test catalog settings update (active design, WhatsApp number).
- Test image management endpoints.

#### [NEW] [backend/app/tests/test_sync.py](file:///c:/Users/Joel/Documents/Catalog-Maker/backend/app/tests/test_sync.py)
- Test sync engine upsert logic with mock external data.
- Test price updates, availability changes, and duplicate avoidance.
- Test sync error recording and failure isolation.

---

### Phase 2: Frontend Architecture & Client Layer

#### [NEW] [frontend/src/types/catalog.ts](file:///c:/Users/Joel/Documents/Catalog-Maker/frontend/src/types/catalog.ts)
- TypeScript interfaces matching backend schemas: `ProductListItem`, `ProductDetail`, `ProductImage`, `ProductVariant`, `Category`, `CatalogSettings`, `DashboardStats`, `SyncRun`, `SourceConnection`.
- Wishlist item types and WhatsApp enquiry item types.

#### [NEW] [frontend/src/api/client.ts](file:///c:/Users/Joel/Documents/Catalog-Maker/frontend/src/api/client.ts)
- Typed API client covering:
  - Public catalog: `getSettings()`, `getCategories()`, `getProducts(params)`, `getProductDetail(id)`, `getRelatedProducts(id)`
  - Admin: `login()`, `getDashboard()`, `getAdminProducts()`, `createProduct()`, `updateProduct()`, `deleteProduct()`, `getAdminCategories()`, `createCategory()`, `updateCategory()`, `deleteCategory()`, `getSettings()`, `updateSettings()`, `getConnections()`, `testConnection()`, `triggerSync()`, `getSyncHistory()`, `seedDemoData()`
- Error handling with user-friendly fallback and no raw stack trace leaks.

#### [NEW] [frontend/src/context/CatalogContext.tsx](file:///c:/Users/Joel/Documents/Catalog-Maker/frontend/src/context/CatalogContext.tsx)
- Manages global catalog state:
  - Current settings (active design, WhatsApp number, business name)
  - Wishlist management backed by `localStorage` (add, remove, clear, check status)
  - WhatsApp enquiry selection cart (add, remove, clear, open WhatsApp)
  - Quick-view product modal state
  - Active design template selection

---

### Phase 3: Catalog Experience & Two Substantially Different Designs

#### [NEW] [frontend/src/components/common/ImageWithFallback.tsx](file:///c:/Users/Joel/Documents/Catalog-Maker/frontend/src/components/common/ImageWithFallback.tsx)
- Lazy loading image component with skeleton placeholder and graceful fallback if an image fails to load.

#### [NEW] [frontend/src/components/common/ProductDetailModal.tsx](file:///c:/Users/Joel/Documents/Catalog-Maker/frontend/src/components/common/ProductDetailModal.tsx)
- Mobile-first detail pop-up modal:
  - Image gallery with full lightbox view
  - Title, SKU, price, availability status badge
  - Variant picker (options, size, color)
  - Description tabs
  - "Direct WhatsApp Enquiry" button (single item)
  - "Add to WhatsApp Enquiry" (multi-item)
  - "Wishlist" toggle button
  - Related products carousel/grid

#### [NEW] [frontend/src/components/common/WhatsAppEnquiryDrawer.tsx](file:///c:/Users/Joel/Documents/Catalog-Maker/frontend/src/components/common/WhatsAppEnquiryDrawer.tsx)
- Floating inquiry bar / slide-out drawer showing selected items.
- Formats message according to assignment spec:
  ```
  Hi, I am interested in the following products:
  1. Product A - product URL
  2. Product B - product URL
  Please share more details and pricing.
  ```
- Generates `https://wa.me/{whatsapp_number}?text=...` URI.

#### [NEW] [frontend/src/components/common/WishlistModal.tsx](file:///c:/Users/Joel/Documents/Catalog-Maker/frontend/src/components/common/WishlistModal.tsx)
- Saved items drawer/modal with remove actions, "Enquire All on WhatsApp", and quick view.

#### [NEW] [frontend/src/components/designs/DesignA/DesignA.tsx](file:///c:/Users/Joel/Documents/Catalog-Maker/frontend/src/components/designs/DesignA/DesignA.tsx)
- **Clean Boutique / Rajdhani Digital Carpets Inspiration**:
  - Light, crisp modern aesthetic with warm earthy tones.
  - Sticky category pills bar with horizontal touch scroll.
  - Clean card grid (2-col mobile, 3-4 col desktop) with high-res product photos, badges, price display, and quick hover actions.
  - Fast skeleton loading grid.

#### [NEW] [frontend/src/components/designs/DesignB/DesignB.tsx](file:///c:/Users/Joel/Documents/Catalog-Maker/frontend/src/components/designs/DesignB/DesignB.tsx)
- **Editorial Showcase / Luxe Dark**:
  - High-end dark aesthetic (`#0b0f19` dark backdrop, champagne gold accents, serif typography for headings).
  - Editorial featured banner highlighting top collections.
  - Asymmetric/masonry card layout with rich metadata badges, quick preview trigger, and side-peek drawer.
  - Substantially different visual identity, layout, colors, and typography using the exact same underlying backend API.

---

### Phase 4: Complete Admin Panel

#### [NEW] [frontend/src/components/admin/AdminLayout.tsx](file:///c:/Users/Joel/Documents/Catalog-Maker/frontend/src/components/admin/AdminLayout.tsx)
- Responsive admin navigation (Dashboard, Products, Categories, Settings, Integrations & Sync).
- Authentication guard with automatic redirect to `/admin/login`.

#### [NEW] [frontend/src/components/admin/AdminDashboard.tsx](file:///c:/Users/Joel/Documents/Catalog-Maker/frontend/src/components/admin/AdminDashboard.tsx)
- Metric cards: total products, active products, out of stock, Shopify vs WooCommerce counts, category count.
- Recent sync status alerts and quick actions.

#### [NEW] [frontend/src/components/admin/AdminProducts.tsx](file:///c:/Users/Joel/Documents/Catalog-Maker/frontend/src/components/admin/AdminProducts.tsx)
- Product data table with search, category filter, source filter (`shopify`, `woocommerce`, `manual`).
- Add Product modal, Edit Product modal (change price, stock, availability, images), Delete product with confirmation.

#### [NEW] [frontend/src/components/admin/AdminCategories.tsx](file:///c:/Users/Joel/Documents/Catalog-Maker/frontend/src/components/admin/AdminCategories.tsx)
- Category list, create category, edit category, toggle visibility, reorder display order.

#### [NEW] [frontend/src/components/admin/AdminSettings.tsx](file:///c:/Users/Joel/Documents/Catalog-Maker/frontend/src/components/admin/AdminSettings.tsx)
- Configure WhatsApp business phone number.
- Business name and tagline.
- **Select Active Catalog Design**: Instant toggle between Design A and Design B.
- Seed 50+ Shopify + 50+ WooCommerce demo products one-click action.

#### [NEW] [frontend/src/components/admin/AdminIntegrations.tsx](file:///c:/Users/Joel/Documents/Catalog-Maker/frontend/src/components/admin/AdminIntegrations.tsx)
- Shopify & WooCommerce connection cards with credentials guide and connection test buttons.
- Trigger manual sync for Shopify or WooCommerce.
- Sync run history table with status, duration, item counts, and sync error logs.

---

### Phase 5: Verification, Reliability & Deployment

#### [NEW] [BUILD_STATUS.md](file:///c:/Users/Joel/Documents/Catalog-Maker/BUILD_STATUS.md)
- Complete status matrix covering: COMPLETE, PARTIAL, MISSING, BLOCKED, TESTED.

#### [NEW] [Procfile](file:///c:/Users/Joel/Documents/Catalog-Maker/Procfile) & [railway.json](file:///c:/Users/Joel/Documents/Catalog-Maker/railway.json)
- Backend Railway deployment configuration.

#### [NEW] [frontend/vercel.json](file:///c:/Users/Joel/Documents/Catalog-Maker/frontend/vercel.json)
- Frontend Vercel single-page application routing rewrite configuration.

---

## Verification Plan

### Automated Tests
1. **Backend Tests**:
   - `pytest` in `backend` running `test_catalog.py`, `test_admin.py`, `test_sync.py`.
   - Verify 100% pass rate across public API, admin CRUD, auth, and sync engine.
2. **Frontend Type Check & Build**:
   - `npm run build` in `frontend` (runs `tsc -b && vite build`) to confirm 0 TypeScript errors and clean production bundle.
3. **Demo Data Seed Verification**:
   - Run seed script and query `GET /api/v1/catalog/products` to verify >= 50 Shopify products and >= 50 WooCommerce products exist in the database.

### Manual & Interactive Verification
1. **Admin Panel**:
   - Log in with `admin@catalogmaker.com` / `admin1234`.
   - View dashboard stats.
   - Edit product price, toggle availability, add category.
   - Switch active design between Design A and Design B.
2. **Customer Catalog**:
   - Browse categories and filter by availability.
   - Search products with instant results.
   - Open product detail modal and view image lightbox.
   - Add multiple products to Wishlist, verify localStorage persistence on page refresh.
   - Select multiple products and click "Enquire on WhatsApp", verify pre-filled WhatsApp message URL format.
   - Toggle between Design A (Clean Boutique) and Design B (Editorial Showcase).

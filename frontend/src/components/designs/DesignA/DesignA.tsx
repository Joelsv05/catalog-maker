import React, { useEffect, useState } from 'react';
import { Search, Heart, MessageCircle, ArrowUpDown, X, Plus, Check, ChevronRight } from 'lucide-react';
import { useCatalog } from '../../../context/CatalogContext';
import { api } from '../../../api/client';
import type { PaginatedProducts } from '../../../types/catalog';
import { ImageWithFallback } from '../../common/ImageWithFallback';

interface DesignAProps {
  onOpenAdmin: () => void;
}

export const DesignA: React.FC<DesignAProps> = ({ onOpenAdmin }) => {
  const {
    settings,
    categories,
    wishlist,
    addToWishlist,
    removeFromWishlist,
    isInWishlist,
    setIsWishlistOpen,
    enquiryItems,
    addToEnquiry,
    removeFromEnquiry,
    isInEnquiry,
    setIsEnquiryDrawerOpen,
    openProductModal,
  } = useCatalog();

  const [productsData, setProductsData] = useState<PaginatedProducts | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'in_stock' | 'out_of_stock'>('all');
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc'>('default');
  const [page, setPage] = useState(1);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch products
  useEffect(() => {
    let cancelled = false;
    setError(false);
    setLoading(true);
    api
      .getProducts({
        page,
        page_size: 24,
        search: debouncedSearch || undefined,
        category_id: selectedCategoryId || undefined,
        availability: availabilityFilter !== 'all' ? availabilityFilter : undefined,
      })
      .then((data) => {
        if (cancelled) return;
        setProductsData(data);
      })
      .catch((err) => {
        if (!cancelled) setError(true);
        console.error('Failed to load products in Design A:', err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [page, selectedCategoryId, debouncedSearch, availabilityFilter]);

  // Client-side sorting for current page items
  const sortedItems = [...(productsData?.items || [])].sort((a, b) => {
    if (sortBy === 'price_asc') return (a.price || 0) - (b.price || 0);
    if (sortBy === 'price_desc') return (b.price || 0) - (a.price || 0);
    return 0;
  });

  return (
    <div className="min-h-screen bg-[#faf8f5] text-stone-900 flex flex-col font-sans">
      {/* ── Top Header ────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 bg-[#faf8f5]/90 backdrop-blur-md border-b border-stone-200/80 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          {/* Brand Identity */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-700 text-white flex items-center justify-center font-serif font-bold text-lg shadow-sm">
              {settings?.business_name ? settings.business_name[0] : 'R'}
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-stone-900 leading-tight">
                {settings?.business_name || 'Rajdhani Artisanal Living'}
              </h1>
              <p className="text-[11px] text-stone-500 font-medium hidden sm:block">
                {settings?.tagline || 'Direct Handcrafted Catalogue · WhatsApp Ordering'}
              </p>
            </div>
          </div>

          {/* Quick Header Actions */}
          <div className="flex items-center gap-2">
            {/* Wishlist Button */}
            <button
              onClick={() => setIsWishlistOpen(true)}
              className="relative p-2.5 text-stone-700 hover:text-stone-900 hover:bg-stone-200/60 rounded-full transition"
              aria-label="Open Wishlist"
            >
              <Heart size={20} className={wishlist.length > 0 ? 'fill-rose-500 text-rose-500' : ''} />
              {wishlist.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow">
                  {wishlist.length}
                </span>
              )}
            </button>

            {/* WhatsApp Enquiry Badge Button */}
            <button
              onClick={() => setIsEnquiryDrawerOpen(true)}
              className="relative p-2.5 text-stone-700 hover:text-stone-900 hover:bg-stone-200/60 rounded-full transition"
              aria-label="Open WhatsApp Enquiry List"
            >
              <MessageCircle size={20} className={enquiryItems.length > 0 ? 'text-emerald-600' : ''} />
              {enquiryItems.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center shadow">
                  {enquiryItems.length}
                </span>
              )}
            </button>

            {/* Admin Access Button */}
            <button
              onClick={onOpenAdmin}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-stone-300 text-stone-700 hover:bg-stone-200/50 hover:text-stone-900 transition ml-1"
            >
              Admin
            </button>
          </div>
        </div>

        {/* ── Search & Filter Bar ────────────────────────────────────────────── */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-3 pt-1">
          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
            {/* Search Input with Instant Clear */}
            <div className="relative flex-1 max-w-md">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none"
              />
              <input
                type="text"
                placeholder="Search carpet designs, styles, materials, SKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-white rounded-xl border border-stone-300 focus:outline-hidden focus:border-amber-600 focus:ring-1 focus:ring-amber-600 transition placeholder:text-stone-400"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Availability & Sorting Controls */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              <div className="flex items-center bg-white border border-stone-300 rounded-xl p-0.5 text-xs font-medium">
                <button
                  onClick={() => setAvailabilityFilter('all')}
                  className={`px-2.5 py-1.5 rounded-lg transition ${
                    availabilityFilter === 'all'
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => setAvailabilityFilter('in_stock')}
                  className={`px-2.5 py-1.5 rounded-lg transition ${
                    availabilityFilter === 'in_stock'
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  In Stock
                </button>
                <button
                  onClick={() => setAvailabilityFilter('out_of_stock')}
                  className={`px-2.5 py-1.5 rounded-lg transition ${
                    availabilityFilter === 'out_of_stock'
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  Out of Stock
                </button>
              </div>

              {/* Sort selector */}
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="appearance-none bg-white border border-stone-300 rounded-xl px-3 py-1.5 pr-8 text-xs font-medium text-stone-700 focus:outline-hidden focus:border-amber-600 transition"
                >
                  <option value="default">Featured</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
                <ArrowUpDown
                  size={12}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── Category Pill Tabs (Sticky Touch-Friendly Scroll) ───────────────── */}
        <div className="border-t border-stone-200/60 bg-[#f7f4ef]">
          <nav aria-label="Product categories" className="category-navigation max-w-7xl mx-auto no-scrollbar">
          <div className="category-navigation-track px-4 sm:px-6 py-2 gap-2">
            <button
              onClick={() => {
                setSelectedCategoryId(null);
                setPage(1);
              }}
              className={`flex-shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide transition ${
                selectedCategoryId === null
                  ? 'bg-amber-700 text-white shadow-sm'
                  : 'bg-white text-stone-700 hover:bg-stone-200/70 border border-stone-200'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => {
                  setSelectedCategoryId(cat.id);
                  setPage(1);
                }}
                className={`flex-shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide transition ${
                  selectedCategoryId === cat.id
                    ? 'bg-amber-700 text-white shadow-sm'
                    : 'bg-white text-stone-700 hover:bg-stone-200/70 border border-stone-200'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
          </nav>
        </div>
      </header>

      {/* ── Main Catalog Grid ─────────────────────────────────────────────────── */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-6 w-full">
        {/* Results count & active filter breadcrumb */}
        <div className="flex items-center justify-between mb-4 text-xs text-stone-500">
          <p>
            Showing <span className="font-bold text-stone-800">{sortedItems.length}</span> of{' '}
            <span className="font-bold text-stone-800">{productsData?.total || 0}</span> products
            {selectedCategoryId && (
              <span className="ml-1 text-amber-800 font-semibold">
                in {categories.find((c) => c.id === selectedCategoryId)?.name}
              </span>
            )}
            {debouncedSearch && (
              <span className="ml-1 text-stone-700 italic">for "{debouncedSearch}"</span>
            )}
          </p>
        </div>

        {/* Loading Skeleton Grid */}
        {error ? <p role="alert" className="p-8 text-center">Unable to load products. Please refresh to try again.</p> : loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-stone-200/80 overflow-hidden shadow-xs flex flex-col animate-pulse"
              >
                <div className="aspect-square bg-stone-200" />
                <div className="p-3.5 space-y-2">
                  <div className="h-3 bg-stone-200 rounded w-1/3" />
                  <div className="h-4 bg-stone-200 rounded w-4/5" />
                  <div className="h-4 bg-stone-200 rounded w-1/2 pt-1" />
                </div>
              </div>
            ))}
          </div>
        ) : sortedItems.length === 0 ? (
          /* Empty State */
          <div className="text-center py-16 px-4 bg-white rounded-2xl border border-stone-200 max-w-md mx-auto my-8">
            <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto mb-3">
              <Search size={22} />
            </div>
            <h3 className="text-base font-bold text-stone-800 mb-1">No products match your criteria</h3>
            <p className="text-xs text-stone-500 mb-4">
              Try adjusting your search terms, changing category filters, or showing out of stock items.
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategoryId(null);
                setAvailabilityFilter('all');
              }}
              className="px-4 py-2 bg-stone-900 text-white text-xs font-semibold rounded-xl hover:bg-stone-800 transition"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          /* Product Cards Grid */
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {sortedItems.map((prod) => {
              const inWish = isInWishlist(prod.id);
              const inEnq = isInEnquiry(prod.id);
              const isOOS = prod.availability === 'out_of_stock';

              return (
                <div
                  key={prod.id}
                  onClick={() => openProductModal(prod.id)}
                  className="group relative bg-white rounded-2xl border border-stone-200/80 hover:border-amber-600/40 hover:shadow-lg transition-all duration-300 flex flex-col overflow-hidden cursor-pointer"
                >
                  {/* Image Container */}
                  <div className="relative aspect-square w-full bg-stone-100 overflow-hidden">
                    <ImageWithFallback
                      src={prod.primary_image_url || prod.thumbnail_url || ''}
                      alt={prod.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />

                    {/* Top Left Badges: Source & Availability */}
                    <div className="absolute top-2 left-2 flex flex-col gap-1 z-10">
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md bg-stone-900/80 text-white backdrop-blur-xs">
                        {prod.source_type}
                      </span>
                      {isOOS && (
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-rose-600/90 text-white backdrop-blur-xs">
                          Out of Stock
                        </span>
                      )}
                    </div>

                    {/* Top Right Wishlist Button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (inWish) removeFromWishlist(prod.id);
                        else addToWishlist(prod);
                      }}
                      className="absolute top-2 right-2 z-10 p-2 rounded-full bg-white/85 hover:bg-white text-stone-600 hover:text-rose-600 shadow-sm backdrop-blur-xs transition"
                      aria-label="Toggle Wishlist"
                    >
                      <Heart
                        size={15}
                        className={inWish ? 'fill-rose-500 text-rose-500' : ''}
                      />
                    </button>

                    {/* Quick WhatsApp Action Overlay */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (inEnq) removeFromEnquiry(prod.id);
                        else addToEnquiry(prod);
                      }}
                      className={`absolute bottom-2 right-2 z-10 p-2 rounded-xl backdrop-blur-md shadow-md text-xs font-semibold flex items-center gap-1.5 transition ${
                        inEnq
                          ? 'bg-emerald-600 text-white shadow-emerald-600/30'
                          : 'bg-white/95 text-stone-800 hover:bg-emerald-50 hover:text-emerald-700'
                      }`}
                      aria-label="Add to WhatsApp Enquiry"
                    >
                      {inEnq ? <Check size={14} /> : <Plus size={14} />}
                      <span className="hidden sm:inline">
                        {inEnq ? 'Added' : 'Enquire'}
                      </span>
                    </button>
                  </div>

                  {/* Product Metadata */}
                  <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-xs sm:text-sm font-semibold text-stone-900 line-clamp-2 leading-snug group-hover:text-amber-800 transition">
                        {prod.name}
                      </h3>
                    </div>

                    {/* Price Row */}
                    <div className="mt-2.5 pt-2 border-t border-stone-100 flex items-baseline justify-between">
                      {prod.price !== undefined && prod.price !== null ? (
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-sm sm:text-base font-extrabold text-stone-900">
                            ₹{prod.price.toLocaleString('en-IN')}
                          </span>
                          {prod.compare_at_price && (
                            <span className="text-[11px] text-stone-400 line-through">
                              ₹{prod.compare_at_price.toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-stone-500">Price on request</span>
                      )}
                      <span className="text-[11px] text-amber-700 font-semibold group-hover:underline flex items-center">
                        Details <ChevronRight size={12} />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── Pagination ────────────────────────────────────────────────────────── */}
        {productsData && productsData.total_pages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-4 py-2 bg-white border border-stone-300 rounded-xl text-xs font-semibold text-stone-700 disabled:opacity-40 disabled:pointer-events-none hover:bg-stone-100 transition"
            >
              Previous
            </button>
            <span className="text-xs text-stone-600 font-medium px-2">
              Page {page} of {productsData.total_pages}
            </span>
            <button
              disabled={page >= productsData.total_pages}
              onClick={() => setPage((p) => Math.min(productsData.total_pages, p + 1))}
              className="px-4 py-2 bg-white border border-stone-300 rounded-xl text-xs font-semibold text-stone-700 disabled:opacity-40 disabled:pointer-events-none hover:bg-stone-100 transition"
            >
              Next
            </button>
          </div>
        )}
      </main>

      {/* ── Footer ────────────────────────────────────────────────────────────── */}
      <footer className="bg-stone-100 border-t border-stone-200 mt-16 py-8 text-stone-500 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 text-center space-y-2">
          <p className="font-semibold text-stone-700">
            {settings?.business_name || 'Rajdhani Artisanal Living'} — High-Speed Product Catalog
          </p>
          <p>Direct WhatsApp Enquiry Mechanism · No customer login required</p>
          <p className="text-[11px] text-stone-400">
            Template: Design A (Clean Boutique / Modern Grid)
          </p>
        </div>
      </footer>
    </div>
  );
};

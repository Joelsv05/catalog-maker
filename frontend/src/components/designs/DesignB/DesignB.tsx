import React, { useEffect, useState } from 'react';
import { Search, Heart, MessageCircle, X, Plus, Check, Sparkles, Eye } from 'lucide-react';
import { useCatalog } from '../../../context/CatalogContext';
import { api } from '../../../api/client';
import type { PaginatedProducts } from '../../../types/catalog';
import { ImageWithFallback } from '../../common/ImageWithFallback';

interface DesignBProps {
  onOpenAdmin: () => void;
}

export const DesignB: React.FC<DesignBProps> = ({ onOpenAdmin }) => {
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
  const [page, setPage] = useState(1);

  // Debounce search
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
        console.error('Failed to load products in Design B:', err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [page, selectedCategoryId, debouncedSearch, availabilityFilter]);

  const items = productsData?.items || [];

  return (
    <div className="min-h-screen bg-[#0b0f19] text-stone-100 flex flex-col font-sans selection:bg-amber-500 selection:text-black">
      {/* ── Editorial Top Navigation ────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 bg-[#0b0f19]/90 backdrop-blur-md border-b border-stone-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          {/* Logo & Headline */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full border border-amber-500/60 bg-gradient-to-tr from-amber-600/30 to-amber-400/20 text-amber-400 flex items-center justify-center text-xs font-serif font-bold shadow-inner">
              ✦
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-[0.25em] text-amber-400/80 font-semibold block">
                Editorial Showcase
              </span>
              <h1 className="text-base sm:text-xl font-serif tracking-tight text-white font-normal">
                {settings?.business_name || 'Rajdhani Curated Heritage'}
              </h1>
            </div>
          </div>

          {/* Quick Header Actions */}
          <div className="flex items-center gap-3">
            {/* Wishlist */}
            <button
              onClick={() => setIsWishlistOpen(true)}
              className="relative p-2 text-stone-300 hover:text-white rounded-full transition hover:bg-white/5"
              aria-label="Wishlist"
            >
              <Heart size={20} className={wishlist.length > 0 ? 'fill-amber-400 text-amber-400' : ''} />
              {wishlist.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-stone-950 text-[10px] font-bold flex items-center justify-center shadow">
                  {wishlist.length}
                </span>
              )}
            </button>

            {/* WhatsApp Enquiry Trigger */}
            <button
              onClick={() => setIsEnquiryDrawerOpen(true)}
              className="relative p-2 text-stone-300 hover:text-white rounded-full transition hover:bg-white/5"
              aria-label="WhatsApp Enquiries"
            >
              <MessageCircle size={20} className={enquiryItems.length > 0 ? 'text-emerald-400' : ''} />
              {enquiryItems.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center shadow">
                  {enquiryItems.length}
                </span>
              )}
            </button>

            {/* Admin Access Button */}
            <button
              onClick={onOpenAdmin}
              className="text-xs font-medium px-3 py-1.5 rounded-full border border-stone-700 text-stone-300 hover:border-amber-500/60 hover:text-amber-400 transition ml-1"
            >
              Admin
            </button>
          </div>
        </div>

        {/* ── Editorial Category Reel ────────────────────────────────────────── */}
        <div className="border-t border-stone-800/60 bg-[#0f1422]">
          <nav aria-label="Product categories" className="category-navigation max-w-7xl mx-auto no-scrollbar">
          <div className="category-navigation-track px-4 sm:px-6 py-2.5 gap-2">
            <button
              onClick={() => {
                setSelectedCategoryId(null);
                setPage(1);
              }}
              className={`flex-shrink-0 px-4 py-1.5 rounded-full text-xs font-medium tracking-wide transition ${
                selectedCategoryId === null
                  ? 'bg-amber-500 text-stone-950 font-bold shadow-md shadow-amber-500/20'
                  : 'bg-stone-900 text-stone-400 hover:text-white border border-stone-800'
              }`}
            >
              All Volumes
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  setSelectedCategoryId(c.id);
                  setPage(1);
                }}
                className={`flex-shrink-0 px-4 py-1.5 rounded-full text-xs font-medium tracking-wide transition ${
                  selectedCategoryId === c.id
                    ? 'bg-amber-500 text-stone-950 font-bold shadow-md shadow-amber-500/20'
                    : 'bg-stone-900 text-stone-400 hover:text-white border border-stone-800'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
          </nav>
        </div>
      </header>

      {/* ── Editorial Hero Banner ────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-radial from-stone-900 via-[#0b0f19] to-[#080b12] py-10 sm:py-14 border-b border-stone-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/20 text-amber-300 text-xs font-semibold mb-3">
              <Sparkles size={13} /> Vol. 2026 Collection Catalogue
            </span>
            <h2 className="text-2xl sm:text-4xl font-serif text-white font-normal tracking-tight leading-tight">
              Curated masterworks of woven art and artisanal craftsmanship.
            </h2>
            <p className="text-sm text-stone-400 mt-2 font-light">
              Direct high-resolution catalog. Select pieces to generate instant customized WhatsApp quotation.
            </p>
          </div>

          {/* Search bar inside hero */}
          <div className="w-full md:w-80">
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500 pointer-events-none"
              />
              <input
                type="text"
                placeholder="Search gallery..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-2.5 bg-stone-900/90 border border-stone-700/80 rounded-full text-xs text-white placeholder:text-stone-500 focus:outline-hidden focus:border-amber-500 transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Quick stock toggle */}
            <div className="flex items-center justify-between mt-2 px-1 text-[11px] text-stone-400">
              <span>Filter Availability:</span>
              <div className="flex gap-2">
                <button
                  onClick={() => setAvailabilityFilter('all')}
                  className={`hover:text-white transition ${
                    availabilityFilter === 'all' ? 'text-amber-400 font-bold underline' : ''
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => setAvailabilityFilter('in_stock')}
                  className={`hover:text-white transition ${
                    availabilityFilter === 'in_stock' ? 'text-amber-400 font-bold underline' : ''
                  }`}
                >
                  In Stock
                </button>
                <button
                  onClick={() => setAvailabilityFilter('out_of_stock')}
                  className={`hover:text-white transition ${
                    availabilityFilter === 'out_of_stock' ? 'text-amber-400 font-bold underline' : ''
                  }`}
                >
                  Out of Stock
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Product Grid Section ──────────────────────────────────────────────── */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-8 w-full">
        <div className="flex items-center justify-between mb-6 pb-2 border-b border-stone-800 text-xs text-stone-400">
          <span>
            Displaying <strong className="text-stone-200">{items.length}</strong> items in collection
          </span>
          <span className="text-amber-400/90 font-mono tracking-wider uppercase text-[11px]">
            Design B · Editorial Luxe
          </span>
        </div>

        {error ? <p role="alert" className="p-8 text-center">Unable to load products. Please refresh to try again.</p> : loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                className="bg-[#121724] border border-stone-800 rounded-2xl overflow-hidden animate-pulse flex flex-col"
              >
                <div className="aspect-[4/5] bg-stone-800" />
                <div className="p-4 space-y-2">
                  <div className="h-3 bg-stone-800 rounded w-1/4" />
                  <div className="h-4 bg-stone-800 rounded w-3/4" />
                  <div className="h-4 bg-stone-800 rounded w-1/2 pt-2" />
                </div>
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-20 px-4 bg-[#121724] border border-stone-800 rounded-3xl max-w-md mx-auto my-8">
            <p className="text-base font-serif text-stone-300 mb-1">No items found in this volume</p>
            <p className="text-xs text-stone-500 mb-4">Try clearing your filters or search keywords.</p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategoryId(null);
                setAvailabilityFilter('all');
              }}
              className="px-4 py-2 rounded-full bg-amber-500 text-stone-950 font-bold text-xs hover:bg-amber-400 transition"
            >
              Reset Archive
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {items.map((prod) => {
              const inWish = isInWishlist(prod.id);
              const inEnq = isInEnquiry(prod.id);
              const isOOS = prod.availability === 'out_of_stock';

              return (
                <div
                  key={prod.id}
                  onClick={() => openProductModal(prod.id)}
                  className="group relative bg-[#121724] border border-stone-800/90 hover:border-amber-500/50 rounded-2xl overflow-hidden transition-all duration-300 flex flex-col cursor-pointer shadow-lg hover:shadow-amber-500/5"
                >
                  {/* Image Frame (editorial 4:5 aspect ratio) */}
                  <div className="relative aspect-[4/5] w-full bg-stone-900 overflow-hidden">
                    <ImageWithFallback
                      src={prod.primary_image_url || prod.thumbnail_url || ''}
                      alt={prod.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                    />

                    {/* Gradient Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none" />

                    {/* Top Badges */}
                    <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 z-10">
                      <span className="px-2 py-0.5 text-[9px] uppercase tracking-widest font-mono font-bold rounded bg-black/70 text-amber-300 border border-amber-500/30 backdrop-blur-xs">
                        {prod.source_type}
                      </span>
                      {isOOS && (
                        <span className="px-2 py-0.5 text-[9px] font-bold rounded bg-rose-950/80 text-rose-300 border border-rose-500/30 backdrop-blur-xs">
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
                      className="absolute top-2.5 right-2.5 z-10 p-2 rounded-full bg-black/60 hover:bg-black text-stone-300 hover:text-amber-400 backdrop-blur-xs border border-white/10 transition"
                      aria-label="Wishlist toggle"
                    >
                      <Heart
                        size={15}
                        className={inWish ? 'fill-amber-400 text-amber-400' : ''}
                      />
                    </button>

                    {/* Bottom overlay with quick enquiry button */}
                    <div className="absolute bottom-2.5 inset-x-2.5 z-10 flex items-center justify-between">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (inEnq) removeFromEnquiry(prod.id);
                          else addToEnquiry(prod);
                        }}
                        className={`py-1.5 px-3 rounded-full text-[11px] font-semibold flex items-center gap-1.5 backdrop-blur-md transition ${
                          inEnq
                            ? 'bg-emerald-500 text-white shadow'
                            : 'bg-white/15 hover:bg-white/25 text-white border border-white/20'
                        }`}
                      >
                        {inEnq ? <Check size={13} /> : <Plus size={13} />}
                        <span>{inEnq ? 'Selected' : 'WhatsApp'}</span>
                      </button>

                      <span className="text-[10px] uppercase tracking-wider text-stone-300 flex items-center gap-1 opacity-80 group-hover:opacity-100">
                        <Eye size={12} /> Inspect
                      </span>
                    </div>
                  </div>

                  {/* Editorial Card Footer */}
                  <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between bg-[#121724]">
                    <h3 className="text-xs sm:text-sm font-serif text-stone-200 line-clamp-2 leading-snug group-hover:text-amber-300 transition">
                      {prod.name}
                    </h3>

                    <div className="mt-3 pt-2.5 border-t border-stone-800/80 flex items-baseline justify-between">
                      {prod.price !== undefined && prod.price !== null ? (
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-sm sm:text-base font-bold text-amber-400 font-mono">
                            ₹{prod.price.toLocaleString('en-IN')}
                          </span>
                          {prod.compare_at_price && (
                            <span className="text-[10px] text-stone-500 line-through">
                              ₹{prod.compare_at_price.toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-stone-400 italic">Price on request</span>
                      )}
                      <span className="text-[10px] uppercase font-mono tracking-widest text-amber-500/80 group-hover:text-amber-400">
                        View →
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
          <div className="mt-12 flex items-center justify-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-4 py-2 bg-stone-900 border border-stone-800 rounded-full text-xs font-semibold text-stone-300 disabled:opacity-40 disabled:pointer-events-none hover:bg-stone-800 transition"
            >
              Previous
            </button>
            <span className="text-xs text-stone-400 font-mono px-3">
              Volume {page} of {productsData.total_pages}
            </span>
            <button
              disabled={page >= productsData.total_pages}
              onClick={() => setPage((p) => Math.min(productsData.total_pages, p + 1))}
              className="px-4 py-2 bg-stone-900 border border-stone-800 rounded-full text-xs font-semibold text-stone-300 disabled:opacity-40 disabled:pointer-events-none hover:bg-stone-800 transition"
            >
              Next
            </button>
          </div>
        )}
      </main>

      {/* ── Editorial Footer ──────────────────────────────────────────────────── */}
      <footer className="bg-[#080b12] border-t border-stone-800 py-10 mt-16 text-xs text-stone-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 text-center space-y-2">
          <p className="font-serif text-sm text-stone-300">
            {settings?.business_name || 'Rajdhani Curated Heritage'}
          </p>
          <p className="text-stone-500">
            Template: Design B (Editorial Showcase / Luxe Dark Mode)
          </p>
        </div>
      </footer>
    </div>
  );
};

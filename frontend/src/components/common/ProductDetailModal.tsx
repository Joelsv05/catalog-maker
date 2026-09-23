import React, { useEffect, useState } from 'react';
import { X, Heart, MessageCircle, Check, ChevronLeft, ChevronRight, Maximize2, Share2, PackageCheck, PackageX, Plus } from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext';
import { api } from '../../api/client';
import type { ProductDetail, ProductListItem } from '../../types/catalog';
import { ImageWithFallback } from './ImageWithFallback';

export const ProductDetailModal: React.FC = () => {
  const {
    activeProductId,
    closeProductModal,
    addToWishlist,
    removeFromWishlist,
    isInWishlist,
    addToEnquiry,
    removeFromEnquiry,
    isInEnquiry,
    generateWhatsAppUrl,
    openProductModal,
  } = useCatalog();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [related, setRelated] = useState<ProductListItem[]>([]);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!activeProductId) {
      setProduct(null);
      return;
    }

    let cancelled = false;
    setError(false);
    setProduct(null);
    setLightboxOpen(false);
    setSelectedVariantId(null);
    setLoading(true);
    setSelectedImageIndex(0);

    Promise.all([
      api.getProductDetail(activeProductId),
      api.getRelatedProducts(activeProductId, 4),
    ])
      .then(([detail, rel]) => {
        if (cancelled) return;
        setProduct(detail);
        setRelated(rel);
        if (detail.variants && detail.variants.length > 0) {
          setSelectedVariantId(detail.variants[0].id);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(true);
        console.error('Failed to load product detail:', err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [activeProductId]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (activeProductId) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [activeProductId]);

  if (!activeProductId) return null;

  const inWish = product ? isInWishlist(product.id) : false;
  const inEnquiry = product ? isInEnquiry(product.id) : false;

  const currentVariant = product?.variants?.find((v) => v.id === selectedVariantId);
  const displayPrice = currentVariant?.price ?? product?.price;
  const displayComparePrice = currentVariant?.compare_at_price ?? product?.compare_at_price;
  const isOutOfStock = product?.availability === 'out_of_stock' || (currentVariant && !currentVariant.is_available);

  const images = product?.images && product.images.length > 0
    ? product.images
    : [{ id: 0, url: '/image-placeholder.svg', is_primary: true, position: 0 }];

  const handleShare = () => {
    const url = `${window.location.origin}?product=${product?.id}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleDirectWhatsApp = () => {
    if (!product) return;
    const url = generateWhatsAppUrl(
      [{ id: product.id, name: product.name, price: displayPrice, sku: product.sku }],
      'single'
    );
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
    else alert('WhatsApp contact is not configured yet.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
      {/* Lightbox Overlay */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-60 bg-black/95 flex flex-col items-center justify-center p-4 animate-scaleIn"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 p-3 text-white/80 hover:text-white bg-white/10 rounded-full"
            aria-label="Close Lightbox"
          >
            <X size={24} />
          </button>
          <img
            src={images[selectedImageIndex]?.url}
            alt="Product view enlarged"
            className="max-h-[85vh] max-w-[90vw] object-contain rounded-lg shadow-2xl"
          />
          {images.length > 1 && (
            <div className="flex gap-2 mt-4 overflow-x-auto max-w-full p-2">
              {images.map((img, i) => (
                <button
                  key={i}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedImageIndex(i);
                  }}
                  className={`w-14 h-14 rounded overflow-hidden border-2 transition ${
                    selectedImageIndex === i ? 'border-amber-500 scale-105' : 'border-transparent opacity-60'
                  }`}
                >
                  <img src={img.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Modal Box */}
      <div
        className="relative w-full max-w-4xl max-h-[92dvh] bg-white text-stone-900 rounded-2xl shadow-2xl flex flex-col md:flex-row overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={closeProductModal}
          className="fixed top-3 right-3 z-50 p-2 text-stone-500 hover:text-stone-900 bg-white/90 backdrop-blur rounded-full shadow hover:bg-stone-100 transition"
          aria-label="Close product view"
        >
          <X size={20} />
        </button>

        {error ? <p role="alert" className="p-12">Could not load this product. Close this window and try again.</p> : loading || !product ? (
          <div className="flex-1 p-12 flex flex-col items-center justify-center min-h-[400px]">
            <div className="w-10 h-10 border-4 border-amber-600 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-stone-500 text-sm font-medium">Opening product details...</p>
          </div>
        ) : (
          <>
            {/* Left Column: Image Gallery & Lightbox Trigger */}
            <div className="md:w-1/2 shrink-0 bg-stone-50 flex flex-col border-b md:border-b-0 md:border-r border-stone-200">
              <div className="relative aspect-square max-h-[45dvh] md:max-h-none shrink-0 w-full bg-stone-100 group">
                <ImageWithFallback
                  src={images[selectedImageIndex]?.url}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />

                {/* Lightbox button */}
                <button
                  onClick={() => setLightboxOpen(true)}
                  className="absolute bottom-3 right-3 p-2 bg-black/60 hover:bg-black/80 text-white rounded-lg backdrop-blur text-xs flex items-center gap-1.5 transition opacity-90 group-hover:opacity-100"
                >
                  <Maximize2 size={14} /> Fullscreen
                </button>

                {/* Arrow navigation if multiple images */}
                {images.length > 1 && (
                  <>
                    <button
                      onClick={() =>
                        setSelectedImageIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1))
                      }
                      className="absolute left-2 top-1/2 -translate-y-1/2 p-2 bg-white/80 hover:bg-white text-stone-800 rounded-full shadow backdrop-blur"
                      aria-label="Previous image"
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <button
                      onClick={() =>
                        setSelectedImageIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0))
                      }
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-white/80 hover:bg-white text-stone-800 rounded-full shadow backdrop-blur"
                      aria-label="Next image"
                    >
                      <ChevronRight size={18} />
                    </button>
                  </>
                )}

                {/* Source badge */}
                <span className="absolute top-3 left-3 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider rounded-md bg-stone-900/80 text-white backdrop-blur">
                  {product.source_type}
                </span>
              </div>

              {/* Thumbnails strip */}
              {images.length > 1 && (
                <div className="flex gap-2 p-3 overflow-x-auto bg-stone-100/50">
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedImageIndex(idx)}
                      className={`relative w-16 h-16 rounded-lg overflow-hidden border-2 flex-shrink-0 transition ${
                        selectedImageIndex === idx
                          ? 'border-amber-600 ring-2 ring-amber-600/30'
                          : 'border-stone-200 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={img.url} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right Column: Details, Variants, Actions */}
            <div className="md:w-1/2 shrink-0 min-w-0 flex flex-col p-5 sm:p-6 md:overflow-y-auto md:max-h-[85dvh]">
              {/* Category & Status */}
              <div className="flex items-center justify-between gap-2 mb-2 text-xs">
                <span className="text-amber-700 font-semibold tracking-wide uppercase">
                  {product.categories?.[0]?.name || 'Uncategorized'}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-medium ${
                    isOutOfStock
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {isOutOfStock ? (
                    <>
                      <PackageX size={12} /> Out of Stock
                    </>
                  ) : (
                    <>
                      <PackageCheck size={12} /> In Stock
                    </>
                  )}
                </span>
              </div>

              {/* Product Title */}
              <h1 className="text-xl sm:text-2xl font-bold text-stone-900 mb-2 leading-tight">
                {product.name}
              </h1>

              {/* SKU & Meta */}
              {product.sku && (
                <p className="text-xs text-stone-400 font-mono mb-3">SKU: {product.sku}</p>
              )}

              {/* Price Row */}
              <div className="flex items-baseline gap-3 mb-4">
                {displayPrice !== undefined && displayPrice !== null ? (
                  <span className="text-2xl sm:text-3xl font-extrabold text-stone-900">
                    ₹{displayPrice.toLocaleString('en-IN')}
                  </span>
                ) : (
                  <span className="text-lg text-stone-500 font-medium">Price on request</span>
                )}
                {displayComparePrice && (
                  <span className="text-sm sm:text-base text-stone-400 line-through">
                    ₹{displayComparePrice.toLocaleString('en-IN')}
                  </span>
                )}
              </div>

              {/* Variants selection if available */}
              {product.variants && product.variants.length > 0 && (
                <div className="mb-5 p-3.5 bg-stone-50 rounded-xl border border-stone-200">
                  <span className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-2">
                    Available Options / Sizes
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {product.variants.map((v) => (
                      <button
                        key={v.id}
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition border ${
                          selectedVariantId === v.id
                            ? 'bg-stone-900 text-white border-stone-900 shadow-sm'
                            : 'bg-white text-stone-700 border-stone-300 hover:border-stone-400'
                        }`}
                      >
                        {v.title || `Variant ${v.id}`}
                        {v.price && selectedVariantId !== v.id && (
                          <span className="ml-1 text-stone-400">· ₹{v.price}</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Description */}
              <div className="mb-6">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2">
                  Product Overview
                </h2>
                <div className="text-sm text-stone-600 leading-relaxed space-y-2 max-h-40 overflow-y-auto pr-1">
                  {product.description ? (
                    <p className="whitespace-pre-line">{new DOMParser().parseFromString(product.description, "text/html").body.textContent}</p>
                  ) : (
                    <p>No description provided.</p>
                  )}
                </div>
              </div>

              {/* Primary Action Buttons */}
              <div className="space-y-2.5 mt-auto pt-4 border-t border-stone-200">
                {/* 1. Direct WhatsApp Enquiry for this single item */}
                <button
                  onClick={handleDirectWhatsApp}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-md shadow-emerald-600/20 active:scale-[0.99] transition"
                >
                  <MessageCircle size={18} />
                  Enquire on WhatsApp Now
                </button>

                {/* 2. Add to Multi-Product WhatsApp Enquiry Cart */}
                <button
                  onClick={() => {
                    if (inEnquiry) {
                      removeFromEnquiry(product.id);
                    } else {
                      addToEnquiry(product);
                    }
                  }}
                  className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-medium text-sm border transition ${
                    inEnquiry
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                      : 'bg-stone-100 hover:bg-stone-200 text-stone-800 border-stone-200'
                  }`}
                >
                  {inEnquiry ? (
                    <>
                      <Check size={16} className="text-emerald-600" />
                      Added to WhatsApp Enquiry List
                    </>
                  ) : (
                    <>
                      <Plus size={16} />
                      Add to Multi-Product Enquiry
                    </>
                  )}
                </button>

                {/* 3. Auxiliary actions: Wishlist + Share */}
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => {
                      if (inWish) {
                        removeFromWishlist(product.id);
                      } else {
                        addToWishlist(product);
                      }
                    }}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium border transition ${
                      inWish
                        ? 'bg-rose-50 text-rose-600 border-rose-200'
                        : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    <Heart size={14} className={inWish ? 'fill-rose-600' : ''} />
                    {inWish ? 'Saved in Wishlist' : 'Add to Wishlist'}
                  </button>

                  <button
                    onClick={handleShare}
                    className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium bg-white text-stone-700 border border-stone-200 hover:bg-stone-50 transition"
                  >
                    <Share2 size={14} />
                    {copiedLink ? 'Link Copied!' : 'Share'}
                  </button>
                </div>
              </div>

              {/* Related Products Section */}
              {related && related.length > 0 && (
                <div className="mt-8 pt-5 border-t border-stone-200">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-3">
                    You May Also Like
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    {related.map((rel) => (
                      <div
                        key={rel.id}
                        onClick={() => openProductModal(rel.id)}
                        className="group flex gap-2.5 p-2 rounded-lg bg-stone-50 hover:bg-stone-100 border border-stone-200 cursor-pointer transition"
                      >
                        <div className="w-12 h-12 rounded-md overflow-hidden bg-stone-200 flex-shrink-0">
                          <ImageWithFallback
                            src={rel.primary_image_url || rel.thumbnail_url || ''}
                            alt={rel.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-stone-800 truncate group-hover:text-amber-700">
                            {rel.name}
                          </p>
                          <p className="text-[11px] font-bold text-stone-900 mt-0.5">
                            {rel.price ? `₹${rel.price.toLocaleString('en-IN')}` : 'Request'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

import React from 'react';
import { Heart, X, Trash2, MessageCircle, ArrowRight } from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext';
import { ImageWithFallback } from './ImageWithFallback';

export const WishlistDrawer: React.FC = () => {
  const {
    wishlist,
    removeFromWishlist,
    isWishlistOpen,
    setIsWishlistOpen,
    openProductModal,
    addToEnquiry,
    generateWhatsAppUrl,
  } = useCatalog();

  if (!isWishlistOpen) return null;

  const count = wishlist.length;

  const handleEnquireAll = () => {
    const items = wishlist.map((w) => ({
      id: w.id,
      name: w.name,
      price: w.price,
      primary_image_url: w.primary_image_url,
    }));
    const url = generateWhatsAppUrl(items);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
    else alert('WhatsApp contact is not configured yet.');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end animate-fadeIn"
      onClick={() => setIsWishlistOpen(false)}
    >
      <div
        className="w-full max-w-md h-full bg-white text-stone-900 shadow-2xl flex flex-col animate-slideLeft"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-rose-100 text-rose-600">
              <Heart size={20} className="fill-rose-600" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Saved Wishlist</h2>
              <p className="text-xs text-stone-500">
                {count} {count === 1 ? 'item' : 'items'} saved in your browser
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsWishlistOpen(false)}
            className="p-2 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200 transition"
            aria-label="Close wishlist"
          >
            <X size={20} />
          </button>
        </div>

        {/* Wishlist Items List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 divide-y divide-stone-100">
          {count === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6">
              <div className="w-14 h-14 rounded-full bg-rose-50 flex items-center justify-center text-rose-400 mb-3">
                <Heart size={28} />
              </div>
              <h3 className="text-sm font-semibold text-stone-700 mb-1">Your Wishlist is Empty</h3>
              <p className="text-xs text-stone-400 max-w-xs mb-4">
                Tap the heart icon on any product to save it here for later reference.
              </p>
              <button
                onClick={() => setIsWishlistOpen(false)}
                className="px-4 py-2 bg-stone-900 text-white rounded-xl text-xs font-semibold hover:bg-stone-800 transition"
              >
                Explore Products
              </button>
            </div>
          ) : (
            wishlist.map((item) => (
              <div key={item.id} className="py-3.5 flex items-center gap-3 group">
                <div
                  className="w-16 h-16 rounded-lg overflow-hidden bg-stone-100 flex-shrink-0 cursor-pointer border border-stone-200"
                  onClick={() => {
                    openProductModal(item.id);
                    setIsWishlistOpen(false);
                  }}
                >
                  <ImageWithFallback
                    src={item.primary_image_url || ''}
                    alt={item.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <h4
                    className="text-sm font-medium text-stone-800 truncate cursor-pointer hover:text-amber-700"
                    onClick={() => {
                      openProductModal(item.id);
                      setIsWishlistOpen(false);
                    }}
                  >
                    {item.name}
                  </h4>
                  {item.price && (
                    <p className="text-xs font-bold text-stone-900 mt-0.5">
                      ₹{item.price.toLocaleString('en-IN')}
                    </p>
                  )}
                  <span
                    className={`inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded ${
                      item.availability === 'in_stock'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {item.availability === 'in_stock' ? 'In Stock' : 'Out of Stock'}
                  </span>
                </div>

                <div className="flex flex-col gap-1 items-end">
                  <button
                    onClick={() => removeFromWishlist(item.id)}
                    className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                    aria-label="Remove from wishlist"
                  >
                    <Trash2 size={16} />
                  </button>
                  <button
                    onClick={() => {
                      addToEnquiry(item);
                    }}
                    className="text-[11px] text-emerald-700 hover:text-emerald-800 font-medium px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 transition flex items-center gap-1"
                  >
                    <MessageCircle size={12} />
                    Enquire
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Actions */}
        {count > 0 && (
          <div className="p-4 sm:p-5 border-t border-stone-200 bg-stone-50 space-y-2.5">
            <button
              onClick={handleEnquireAll}
              className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 active:scale-[0.99] transition"
            >
              <MessageCircle size={18} />
              Enquire All Wishlist on WhatsApp ({count})
              <ArrowRight size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

import React from 'react';
import { MessageCircle, X, Trash2, ArrowRight } from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext';
import { ImageWithFallback } from './ImageWithFallback';

export const WhatsAppEnquiryDrawer: React.FC = () => {
  const {
    enquiryItems,
    removeFromEnquiry,
    clearEnquiry,
    isEnquiryDrawerOpen,
    setIsEnquiryDrawerOpen,
    generateWhatsAppUrl,
    settings,
  } = useCatalog();

  const count = enquiryItems.length;

  if (count === 0 && !isEnquiryDrawerOpen) return null;

  const handleSendWhatsApp = () => {
    const url = generateWhatsAppUrl();
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
    else alert('WhatsApp contact is not configured yet.');
  };

  return (
    <>
      {/* Floating Bottom Action Bar when items are selected */}
      {count > 0 && !isEnquiryDrawerOpen && (
        <aside
          aria-label="WhatsApp Enquiry Summary"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-lg bg-stone-900/95 backdrop-blur-md text-white rounded-full py-2.5 px-4 shadow-2xl border border-stone-700/50 flex items-center justify-between gap-3 animate-slideUp"
        >
          <div
            className="flex items-center gap-2.5 cursor-pointer min-w-0"
            onClick={() => setIsEnquiryDrawerOpen(true)}
          >
            <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-xs flex-shrink-0 shadow">
              {count}
            </div>
            <div className="truncate">
              <p className="text-xs font-semibold leading-tight">
                {count} {count === 1 ? 'Product' : 'Products'} Selected
              </p>
              <p className="text-[11px] text-stone-400 truncate">Tap to review enquiry list</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsEnquiryDrawerOpen(true)}
              className="text-xs font-medium text-stone-300 hover:text-white px-2 py-1 rounded transition"
            >
              Review
            </button>
            <button
              onClick={handleSendWhatsApp}
              className="flex items-center gap-1.5 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-full text-xs font-bold shadow-md shadow-emerald-500/30 active:scale-95 transition"
            >
              <MessageCircle size={15} />
              Enquire
            </button>
          </div>
        </aside>
      )}

      {/* Slide-out Drawer Overlay */}
      {isEnquiryDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end animate-fadeIn"
          onClick={() => setIsEnquiryDrawerOpen(false)}
        >
          <div
            className="w-full max-w-md h-full bg-white text-stone-900 shadow-2xl flex flex-col animate-slideLeft"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-100 text-emerald-700">
                  <MessageCircle size={20} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-stone-900">WhatsApp Enquiry List</h2>
                  <p className="text-xs text-stone-500">
                    {count} {count === 1 ? 'item' : 'items'} ready for quotation
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsEnquiryDrawerOpen(false)}
                className="p-2 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200 transition"
              >
                <X size={20} />
              </button>
            </div>

            {/* Content List */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 divide-y divide-stone-100">
              {count === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6">
                  <div className="w-14 h-14 rounded-full bg-stone-100 flex items-center justify-center text-stone-400 mb-3">
                    <MessageCircle size={28} />
                  </div>
                  <h3 className="text-sm font-semibold text-stone-700 mb-1">Your Enquiry List is Empty</h3>
                  <p className="text-xs text-stone-400 max-w-xs mb-4">
                    Browse the catalog and tap "Add to WhatsApp Enquiry" on items you wish to discuss.
                  </p>
                  <button
                    onClick={() => setIsEnquiryDrawerOpen(false)}
                    className="px-4 py-2 bg-stone-900 text-white rounded-xl text-xs font-semibold hover:bg-stone-800 transition"
                  >
                    Browse Catalog
                  </button>
                </div>
              ) : (
                enquiryItems.map((item) => (
                  <div key={item.id} className="py-3 flex items-center gap-3 group">
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-stone-100 flex-shrink-0 border border-stone-200">
                      <ImageWithFallback
                        src={item.primary_image_url || ''}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-medium text-stone-800 truncate">{item.name}</h4>
                      {item.price && (
                        <p className="text-xs font-bold text-stone-900 mt-0.5">
                          ₹{item.price.toLocaleString('en-IN')}
                        </p>
                      )}
                      {item.sku && (
                        <p className="text-[10px] text-stone-400 font-mono">SKU: {item.sku}</p>
                      )}
                    </div>
                    <button
                      onClick={() => removeFromEnquiry(item.id)}
                      className="p-2 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                      aria-label="Remove item"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Footer with Pre-filled Message Preview & WhatsApp Action */}
            {count > 0 && (
              <div className="p-4 sm:p-5 border-t border-stone-200 bg-stone-50 space-y-3">
                <div className="bg-white p-3 rounded-xl border border-stone-200 text-xs text-stone-600">
                  <span className="font-semibold text-stone-700 block mb-1">
                    Pre-filled Message Preview:
                  </span>
                  <p className="text-[11px] font-mono text-stone-500 line-clamp-3">
                    Hi, I am interested in the following products:
                    <br />
                    {enquiryItems.slice(0, 2).map((it, i) => `${i + 1}. ${it.name} - URL\n`)}
                    {count > 2 ? `... and ${count - 2} more.` : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs text-stone-500 pt-1">
                  <span>Destination: {settings?.whatsapp_number || '+91 98765 43210'}</span>
                  <button
                    onClick={clearEnquiry}
                    className="text-stone-400 hover:text-rose-600 underline transition"
                  >
                    Clear All
                  </button>
                </div>

                <button
                  onClick={handleSendWhatsApp}
                  className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 active:scale-[0.99] transition"
                >
                  <MessageCircle size={18} />
                  Send WhatsApp Enquiry ({count})
                  <ArrowRight size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

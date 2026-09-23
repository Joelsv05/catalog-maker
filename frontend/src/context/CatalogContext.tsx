import React, { createContext, useContext, useEffect, useState } from 'react';
import type { CatalogSettings, Category, ProductListItem, WishlistItem, WhatsAppEnquiryItem } from '../types/catalog';
import { api } from '../api/client';

interface CatalogContextType {
  settings: CatalogSettings | null;
  activeDesign: string;
  setActiveDesignOverride: (design: string | null) => void;
  designOverride: string | null;
  categories: Category[];
  wishlist: WishlistItem[];
  addToWishlist: (product: ProductListItem | any) => void;
  removeFromWishlist: (productId: number) => void;
  isInWishlist: (productId: number) => boolean;
  isWishlistOpen: boolean;
  setIsWishlistOpen: (open: boolean) => void;
  enquiryItems: WhatsAppEnquiryItem[];
  addToEnquiry: (product: ProductListItem | any) => void;
  removeFromEnquiry: (productId: number) => void;
  isInEnquiry: (productId: number) => boolean;
  clearEnquiry: () => void;
  isEnquiryDrawerOpen: boolean;
  setIsEnquiryDrawerOpen: (open: boolean) => void;
  generateWhatsAppUrl: (items?: WhatsAppEnquiryItem[], singleNote?: string) => string;
  activeProductId: number | null;
  openProductModal: (id: number) => void;
  closeProductModal: () => void;
  refreshSettings: () => Promise<void>;
  refreshCategories: () => Promise<void>;
}

const CatalogContext = createContext<CatalogContextType | undefined>(undefined);

const WISHLIST_STORAGE_KEY = 'catalog_maker_wishlist_v1';

export const CatalogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<CatalogSettings | null>(null);
  const [designOverride, setDesignOverride] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItem[]>(() => {
    try {
      const stored = localStorage.getItem(WISHLIST_STORAGE_KEY);
      const parsed = stored ? JSON.parse(stored) : [];
      return Array.isArray(parsed) ? parsed.filter(item => item && Number.isInteger(item.id) && typeof item.name === "string") : [];
    } catch {
      return [];
    }
  });
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [enquiryItems, setEnquiryItems] = useState<WhatsAppEnquiryItem[]>([]);
  const [isEnquiryDrawerOpen, setIsEnquiryDrawerOpen] = useState(false);
  const [activeProductId, setActiveProductId] = useState<number | null>(() => { const id = Number(new URLSearchParams(location.search).get("product")); return id > 0 ? id : null; });

  const fetchSettings = async () => {
    try {
      const data = await api.getSettings();
      setSettings(data);
    } catch (err) {
      console.error('Failed to load catalog settings:', err);
    }
  };

  const fetchCategories = async () => {
    try {
      const data = await api.getCategories();
      setCategories(data);
    } catch (err) {
      console.error('Failed to load categories:', err);
    }
  };

  useEffect(() => {
    fetchSettings();
    fetchCategories();
    const refresh = () => { void fetchSettings(); };
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 30000);
    return () => { window.removeEventListener("focus", refresh); clearInterval(timer); };
  }, []);

  // Save wishlist to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch (e) {
      console.error('Failed to persist wishlist in localStorage:', e);
    }
  }, [wishlist]);

  // Wishlist actions
  const addToWishlist = (product: ProductListItem | any) => {
    setWishlist((prev) => {
      if (prev.some((item) => item.id === product.id)) return prev;
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          price: product.price,
          primary_image_url: product.primary_image_url || product.images?.[0]?.url,
          availability: product.availability,
          source_type: product.source_type,
        },
      ];
    });
  };

  const removeFromWishlist = (productId: number) => {
    setWishlist((prev) => prev.filter((item) => item.id !== productId));
  };

  const isInWishlist = (productId: number) => {
    return wishlist.some((item) => item.id === productId);
  };

  // WhatsApp Enquiry Cart actions
  const addToEnquiry = (product: ProductListItem | any) => {
    setEnquiryItems((prev) => {
      if (prev.some((item) => item.id === product.id)) return prev;
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          price: product.price,
          primary_image_url: product.primary_image_url || product.images?.[0]?.url,
          sku: product.sku,
        },
      ];
    });
  };

  const removeFromEnquiry = (productId: number) => {
    setEnquiryItems((prev) => prev.filter((item) => item.id !== productId));
  };

  const isInEnquiry = (productId: number) => {
    return enquiryItems.some((item) => item.id === productId);
  };

  const clearEnquiry = () => {
    setEnquiryItems([]);
  };

  /**
   * Generates WhatsApp direct chat link using assignment specification format:
   * Hi, I am interested in the following products:
   * 1. Product A - product URL
   * 2. Product B - product URL
   * Please share more details and pricing.
   */
  const generateWhatsAppUrl = (
    itemsToEnquire?: WhatsAppEnquiryItem[],
    singleNote?: string
  ): string => {
    const rawNumber = settings?.whatsapp_number || '';
    if (!rawNumber.replace(/[^0-9]/g, '')) return ''; 
    // Clean phone number: digits and optional leading +
    const cleanPhone = rawNumber.replace(/[^0-9]/g, '');
    const currentDomain = window.location.origin;

    const list = itemsToEnquire || enquiryItems;

    let messageText = '';
    if (list.length === 1 && singleNote) {
      const item = list[0];
      const prodUrl = `${currentDomain}?product=${item.id}`;
      messageText = `Hi, I am interested in this product:\n• ${item.name} (${prodUrl})\nPlease share more details and pricing.`;
    } else if (list.length > 0) {
      const productLines = list
        .map((p, idx) => {
          const prodUrl = `${currentDomain}?product=${p.id}`;
          return `${idx + 1}. ${p.name} - ${prodUrl}`;
        })
        .join('\n');
      messageText = `Hi, I am interested in the following products:\n${productLines}\n\nPlease share more details and pricing.`;
    } else {
      messageText = `Hi, I am browsing your catalog and would like more details and pricing.`;
    }

    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(messageText)}`;
  };

  // Product modal
  const openProductModal = (id: number) => setActiveProductId(id);
  const closeProductModal = () => setActiveProductId(null);

  // Active design: backend settings determines it by default; dev override allowed for convenience
  const activeDesign = (import.meta.env.DEV ? designOverride : null) || settings?.active_design || 'design_a';

  return (
    <CatalogContext.Provider
      value={{
        settings,
        activeDesign,
        setActiveDesignOverride: setDesignOverride,
        designOverride,
        categories,
        wishlist,
        addToWishlist,
        removeFromWishlist,
        isInWishlist,
        isWishlistOpen,
        setIsWishlistOpen,
        enquiryItems,
        addToEnquiry,
        removeFromEnquiry,
        isInEnquiry,
        clearEnquiry,
        isEnquiryDrawerOpen,
        setIsEnquiryDrawerOpen,
        generateWhatsAppUrl,
        activeProductId,
        openProductModal,
        closeProductModal,
        refreshSettings: fetchSettings,
        refreshCategories: fetchCategories,
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
};

export const useCatalog = () => {
  const context = useContext(CatalogContext);
  if (!context) {
    throw new Error('useCatalog must be used within a CatalogProvider');
  }
  return context;
};

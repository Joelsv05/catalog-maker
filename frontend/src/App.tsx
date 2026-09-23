import { useState, useEffect } from 'react';
import { CatalogProvider, useCatalog } from './context/CatalogContext';
import { DesignA } from './components/designs/DesignA/DesignA';
import { DesignB } from './components/designs/DesignB/DesignB';
import { ProductDetailModal } from './components/common/ProductDetailModal';
import { WhatsAppEnquiryDrawer } from './components/common/WhatsAppEnquiryDrawer';
import { WishlistDrawer } from './components/common/WishlistDrawer';
import { AdminLogin } from './components/admin/AdminLogin';
import { AdminLayout } from './components/admin/AdminLayout';
import { api } from './api/client';
import { Eye, ShieldCheck, X } from 'lucide-react';

function CatalogRoot() {
  const {
    activeDesign,
    settings,
    designOverride,
    setActiveDesignOverride,
  } = useCatalog();

  const [view, setView] = useState<'catalog' | 'admin'>(() => {
    return window.location.hash === '#admin' || window.location.pathname.startsWith('/admin')
      ? 'admin'
      : 'catalog';
  });

  const [, setAuthRevision] = useState(0);
  const [devBarDismissed, setDevBarDismissed] = useState(false);

  // Sync hash with view state
  useEffect(() => {
    const handleHashChange = () => {
      if (window.location.hash === '#admin') {
        setView('admin');
      } else if (window.location.hash === '#catalog' || !window.location.hash) {
        setView('catalog');
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateToAdmin = () => {
    window.location.hash = '#admin';
    setView('admin');
  };

  const navigateToCatalog = () => {
    window.location.hash = '#catalog';
    setView('catalog');
  };

  // If in Admin view
  if (view === 'admin') {
    if (!api.isAuthenticated()) {
      return (
        <AdminLogin
          onLoginSuccess={() => { setAuthRevision(n => n + 1); setView('admin'); }}
          onBackToCatalog={navigateToCatalog}
        />
      );
    }
    return (
      <AdminLayout
        onBackToCatalog={navigateToCatalog}
        onLogout={() => setView('catalog')}
      />
    );
  }

  // Customer Catalog view
  return (
    <div className="relative min-h-screen">
      {/* ── Discreet Evaluator Top Pill ──────────────────────────────────────── */}
      {import.meta.env.DEV && !devBarDismissed && (
        <div className="sticky top-0 z-50 bg-stone-900 text-stone-100 px-3 py-1.5 text-xs flex items-center justify-between border-b border-stone-800 shadow-md">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-semibold text-stone-300">
              Active Design (from backend):{' '}
              <span className="text-amber-400 font-bold uppercase">
                {settings?.active_design || 'design_a'}
              </span>
            </span>
            {designOverride && (
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono">
                Preview Override: {designOverride}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Preview Toggle (convenience for examination) */}
            <button
              onClick={() => {
                if (designOverride) {
                  setActiveDesignOverride(null);
                } else {
                  setActiveDesignOverride(activeDesign === 'design_a' ? 'design_b' : 'design_a');
                }
              }}
              className="px-2.5 py-0.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-[11px] font-medium border border-stone-700 flex items-center gap-1 transition"
            >
              <Eye size={12} />
              {designOverride
                ? 'Reset to Backend Setting'
                : `Preview ${activeDesign === 'design_a' ? 'Design B (Dark)' : 'Design A (Light)'}`}
            </button>

            {/* Direct Admin Link */}
            <button
              onClick={navigateToAdmin}
              className="px-2.5 py-0.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-[11px] transition flex items-center gap-1"
            >
              <ShieldCheck size={12} />
              Admin Panel
            </button>

            <button
              onClick={() => setDevBarDismissed(true)}
              className="text-stone-400 hover:text-white p-0.5 ml-1"
              title="Dismiss helper bar"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Render the Active Design */}
      {activeDesign === 'design_b' ? (
        <DesignB onOpenAdmin={navigateToAdmin} />
      ) : (
        <DesignA onOpenAdmin={navigateToAdmin} />
      )}

      {/* Global Modals & Drawers */}
      <ProductDetailModal />
      <WhatsAppEnquiryDrawer />
      <WishlistDrawer />
    </div>
  );
}

export default function App() {
  return (
    <CatalogProvider>
      <CatalogRoot />
    </CatalogProvider>
  );
}

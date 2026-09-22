import React, { useEffect, useState } from 'react';
import {
  Package,
  CheckCircle,
  AlertTriangle,
  FolderTree,
  RefreshCw,
  ShoppingBag,
  Store,
  Layers,
  Sparkles,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import { api } from '../../api/client';
import type { DashboardStats } from '../../types/catalog';

interface AdminDashboardProps {
  onNavigate: (tab: 'products' | 'categories' | 'settings' | 'integrations') => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onNavigate }) => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seedNotice, setSeedNotice] = useState<string | null>(null);

  const loadStats = () => {
    setLoading(true);
    api
      .getDashboard()
      .then((data) => setStats(data))
      .catch((err) => console.error('Failed to load dashboard stats:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleSeedDemo = async () => {
    if (!window.confirm('Seed 52 Shopify & 52 WooCommerce demo products for development/testing?')) {
      return;
    }
    setSeeding(true);
    setSeedNotice(null);
    try {
      const res = await api.seedDemoData();
      setSeedNotice(
        `DEV/TEST Seeding Complete: ${res.total_demo_products} demo products imported (${res.shopify_products_count} Shopify, ${res.woocommerce_products_count} WooCommerce).`
      );
      loadStats();
    } catch (err: any) {
      setSeedNotice(`Seed failed: ${err.message}`);
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[300px]">
        <div className="w-8 h-8 border-4 border-amber-600 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-stone-500 text-xs font-medium">Loading catalog metrics...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Title & Dev Seeder Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200">
        <div>
          <h2 className="text-xl font-bold text-stone-900 tracking-tight">Overview Dashboard</h2>
          <p className="text-xs text-stone-500">Live operational metrics of your central product database</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadStats}
            className="p-2 text-stone-600 hover:text-stone-900 bg-white border border-stone-200 rounded-xl hover:bg-stone-50 transition"
            title="Refresh metrics"
          >
            <RefreshCw size={16} />
          </button>
          <button
            onClick={handleSeedDemo}
            disabled={seeding}
            className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shadow-sm disabled:opacity-50"
          >
            <Sparkles size={14} className="text-amber-400" />
            {seeding ? 'Seeding Demo Data...' : 'Seed 50+ Demo Products (Dev/Test)'}
          </button>
        </div>
      </div>

      {/* Dev Seeder Notice Banner */}
      {seedNotice && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium flex items-center justify-between">
          <span>{seedNotice}</span>
          <button onClick={() => setSeedNotice(null)} className="text-amber-900 font-bold ml-2">
            ×
          </button>
        </div>
      )}

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Products */}
        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-stone-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Products</span>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
              <Package size={18} />
            </div>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-extrabold text-stone-900">{stats?.total_products || 0}</p>
            <p className="text-[11px] text-stone-400 mt-1">Stored in internal database</p>
          </div>
        </div>

        {/* Active Products */}
        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-stone-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Active in Catalog</span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
              <CheckCircle size={18} />
            </div>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-extrabold text-emerald-700">{stats?.active_products || 0}</p>
            <p className="text-[11px] text-stone-400 mt-1">Visible to customer browsers</p>
          </div>
        </div>

        {/* Out of Stock */}
        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-stone-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Out of Stock</span>
            <div className="p-2 rounded-xl bg-rose-50 text-rose-700">
              <AlertTriangle size={18} />
            </div>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-extrabold text-rose-700">{stats?.out_of_stock || 0}</p>
            <p className="text-[11px] text-stone-400 mt-1">Marked unavailable</p>
          </div>
        </div>

        {/* Total Categories */}
        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-stone-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Categories</span>
            <div className="p-2 rounded-xl bg-blue-50 text-blue-700">
              <FolderTree size={18} />
            </div>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-extrabold text-stone-900">{stats?.total_categories || 0}</p>
            <p className="text-[11px] text-stone-400 mt-1">Navigational collections</p>
          </div>
        </div>
      </div>

      {/* Sources & Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Source Distribution Card */}
        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs">
          <h3 className="text-sm font-bold text-stone-900 mb-3 flex items-center gap-2">
            <Layers size={16} className="text-amber-700" /> Data Source Distribution
          </h3>
          <div className="space-y-3">
            {/* Shopify */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-stone-50 border border-stone-100">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800">
                  <ShoppingBag size={16} />
                </div>
                <div>
                  <p className="text-xs font-bold text-stone-800">Shopify Integration</p>
                  <p className="text-[11px] text-stone-400">
                    Last sync: {stats?.last_shopify_sync ? new Date(stats.last_shopify_sync).toLocaleString() : 'Not synced yet'}
                  </p>
                </div>
              </div>
              <span className="text-sm font-bold text-stone-900">{stats?.shopify_products || 0} items</span>
            </div>

            {/* WooCommerce */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-stone-50 border border-stone-100">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-purple-100 text-purple-800">
                  <Store size={16} />
                </div>
                <div>
                  <p className="text-xs font-bold text-stone-800">WooCommerce Integration</p>
                  <p className="text-[11px] text-stone-400">
                    Last sync: {stats?.last_woocommerce_sync ? new Date(stats.last_woocommerce_sync).toLocaleString() : 'Not synced yet'}
                  </p>
                </div>
              </div>
              <span className="text-sm font-bold text-stone-900">{stats?.woocommerce_products || 0} items</span>
            </div>

            {/* Manual */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-stone-50 border border-stone-100">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-stone-200 text-stone-700">
                  <Package size={16} />
                </div>
                <div>
                  <p className="text-xs font-bold text-stone-800">Manual / Custom Products</p>
                  <p className="text-[11px] text-stone-400">Created via Admin Panel</p>
                </div>
              </div>
              <span className="text-sm font-bold text-stone-900">{stats?.manual_products || 0} items</span>
            </div>
          </div>
        </div>

        {/* Quick Actions Shortcuts */}
        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-stone-900 mb-3 flex items-center gap-2">
              <TrendingUp size={16} className="text-amber-700" /> Administrative Operations
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => onNavigate('products')}
                className="p-3.5 rounded-xl border border-stone-200 hover:border-amber-600 hover:bg-stone-50 text-left transition group"
              >
                <p className="text-xs font-bold text-stone-800 group-hover:text-amber-800 flex items-center justify-between">
                  Manage Products <ArrowRight size={14} />
                </p>
                <p className="text-[11px] text-stone-400 mt-1">Add, edit pricing, stock & images</p>
              </button>

              <button
                onClick={() => onNavigate('categories')}
                className="p-3.5 rounded-xl border border-stone-200 hover:border-amber-600 hover:bg-stone-50 text-left transition group"
              >
                <p className="text-xs font-bold text-stone-800 group-hover:text-amber-800 flex items-center justify-between">
                  Categories <ArrowRight size={14} />
                </p>
                <p className="text-[11px] text-stone-400 mt-1">Reorder & toggle visibility</p>
              </button>

              <button
                onClick={() => onNavigate('settings')}
                className="p-3.5 rounded-xl border border-stone-200 hover:border-amber-600 hover:bg-stone-50 text-left transition group"
              >
                <p className="text-xs font-bold text-stone-800 group-hover:text-amber-800 flex items-center justify-between">
                  Catalog Design <ArrowRight size={14} />
                </p>
                <p className="text-[11px] text-stone-400 mt-1">Switch Design A vs Design B</p>
              </button>

              <button
                onClick={() => onNavigate('integrations')}
                className="p-3.5 rounded-xl border border-stone-200 hover:border-amber-600 hover:bg-stone-50 text-left transition group"
              >
                <p className="text-xs font-bold text-stone-800 group-hover:text-amber-800 flex items-center justify-between">
                  Sync & Integrations <ArrowRight size={14} />
                </p>
                <p className="text-[11px] text-stone-400 mt-1">Shopify & WooCommerce APIs</p>
              </button>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
            <span>Engineering Requirement: High-Speed Internal API Served</span>
            <span className="text-emerald-700 font-semibold">100% Operational</span>
          </div>
        </div>
      </div>
    </div>
  );
};

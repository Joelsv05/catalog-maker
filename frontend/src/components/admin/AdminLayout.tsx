import React, { useState } from 'react';
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Settings,
  RefreshCw,
  LogOut,
  ExternalLink,
  Store,
} from 'lucide-react';
import { api } from '../../api/client';
import { AdminDashboard } from './AdminDashboard';
import { AdminProducts } from './AdminProducts';
import { AdminCategories } from './AdminCategories';
import { AdminSettings } from './AdminSettings';
import { AdminIntegrations } from './AdminIntegrations';

interface AdminLayoutProps {
  onBackToCatalog: () => void;
  onLogout: () => void;
}

type Tab = 'dashboard' | 'products' | 'categories' | 'settings' | 'integrations';

export const AdminLayout: React.FC<AdminLayoutProps> = ({ onBackToCatalog, onLogout }) => {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');

  const handleLogout = () => {
    api.logout();
    onLogout();
  };

  const navItems: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
    { id: 'products', label: 'Products', icon: <Package size={18} /> },
    { id: 'categories', label: 'Categories', icon: <FolderTree size={18} /> },
    { id: 'settings', label: 'Settings & Design', icon: <Settings size={18} /> },
    { id: 'integrations', label: 'Sync & Integrations', icon: <RefreshCw size={18} /> },
  ];

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900 flex flex-col font-sans">
      {/* Top Header */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-700 text-white flex items-center justify-center font-bold text-sm shadow-xs">
              CM
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-stone-900 leading-tight">
                Catalog Maker Control Panel
              </h1>
              <p className="text-[11px] text-stone-400">Administration & Data Engine</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onBackToCatalog}
              className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 hover:text-stone-900 transition flex items-center gap-1.5"
            >
              <ExternalLink size={13} />
              View Customer Catalog
            </button>
            <button
              onClick={handleLogout}
              className="text-xs font-semibold px-3 py-1.5 rounded-xl text-stone-500 hover:text-rose-600 hover:bg-rose-50 transition flex items-center gap-1"
              title="Sign Out"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs Bar */}
        <div className="border-t border-stone-100 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1 overflow-x-auto no-scrollbar">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`py-3 px-3.5 text-xs font-semibold flex items-center gap-2 border-b-2 transition whitespace-nowrap ${
                  activeTab === item.id
                    ? 'border-amber-700 text-amber-800 bg-amber-50/40'
                    : 'border-transparent text-stone-600 hover:text-stone-900 hover:border-stone-300'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-6 w-full">
        {activeTab === 'dashboard' && <AdminDashboard onNavigate={setActiveTab} />}
        {activeTab === 'products' && <AdminProducts />}
        {activeTab === 'categories' && <AdminCategories />}
        {activeTab === 'settings' && <AdminSettings />}
        {activeTab === 'integrations' && <AdminIntegrations />}
      </main>
    </div>
  );
};

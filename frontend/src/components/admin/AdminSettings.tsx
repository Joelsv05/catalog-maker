import React, { useEffect, useState } from 'react';
import {
  Settings,
  MessageCircle,
  Palette,
  Check,
  Sparkles,
  LayoutGrid,
  Moon,
  Sun,
  ShieldAlert,
  ArrowRight,
} from 'lucide-react';
import { api } from '../../api/client';
import { useCatalog } from '../../context/CatalogContext';
import type { CatalogSettings } from '../../types/catalog';

export const AdminSettings: React.FC = () => {
  const { refreshSettings } = useCatalog();
  const [settings, setSettings] = useState<CatalogSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // Form fields
  const [businessName, setBusinessName] = useState('');
  const [tagline, setTagline] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [activeDesign, setActiveDesign] = useState<'design_a' | 'design_b'>('design_a');

  useEffect(() => {
    setLoading(true);
    api
      .getAdminSettings()
      .then((data) => {
        setSettings(data);
        setBusinessName(data.business_name || '');
        setTagline(data.tagline || '');
        setWhatsappNumber(data.whatsapp_number || '');
        setActiveDesign((data.active_design as any) || 'design_a');
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessNotice(null);

    try {
      const updated = await api.updateAdminSettings({
        business_name: businessName.trim(),
        tagline: tagline.trim() || undefined,
        whatsapp_number: whatsappNumber.trim(),
        active_design: activeDesign,
      });
      setSettings(updated);
      await refreshSettings();
      setSuccessNotice('Catalog settings & active design successfully updated!');
    } catch (err: any) {
      alert(`Failed to save settings: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center">
        <div className="w-8 h-8 border-4 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        <p className="text-xs text-stone-500 font-medium">Loading settings...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header */}
      <div className="pb-2 border-b border-stone-200">
        <h2 className="text-xl font-bold text-stone-900 tracking-tight">Catalog Configuration</h2>
        <p className="text-xs text-stone-500">
          Configure business branding, WhatsApp contact number, and select the customer catalog design
        </p>
      </div>

      {successNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between animate-fadeIn">
          <span className="flex items-center gap-1.5">
            <Check size={16} className="text-emerald-600" />
            {successNotice}
          </span>
          <button onClick={() => setSuccessNotice(null)} className="text-emerald-900 font-bold ml-2">
            ×
          </button>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* ── Active Catalog Design Selection ───────────────────────────────── */}
        <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
              <Palette size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900">Active Catalog Design Template</h3>
              <p className="text-xs text-stone-500">
                The customer catalog will automatically render the selected design without database rebuild
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            {/* Design A Option */}
            <div
              onClick={() => setActiveDesign('design_a')}
              className={`relative p-5 rounded-2xl border-2 cursor-pointer transition-all duration-200 flex flex-col justify-between ${
                activeDesign === 'design_a'
                  ? 'border-amber-600 bg-amber-50/30 ring-2 ring-amber-600/20 shadow-md'
                  : 'border-stone-200 bg-stone-50/50 hover:border-stone-300'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                    <Sun size={12} /> Design A
                  </span>
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                      activeDesign === 'design_a'
                        ? 'border-amber-600 bg-amber-600 text-white'
                        : 'border-stone-300'
                    }`}
                  >
                    {activeDesign === 'design_a' && <Check size={12} />}
                  </div>
                </div>
                <h4 className="text-sm font-bold text-stone-900 mb-1">
                  Clean Boutique / Modern Grid
                </h4>
                <p className="text-xs text-stone-500 leading-relaxed">
                  Inspired by the Rajdhani Carpets reference. Crisp light aesthetic, warm terracotta accents,
                  touch-friendly horizontal category pills, high-visibility 2-col/4-col card layout.
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-stone-200/60 flex items-center gap-1.5 text-[11px] text-amber-800 font-semibold">
                <LayoutGrid size={13} /> Recommended for daylight & retail browsing
              </div>
            </div>

            {/* Design B Option */}
            <div
              onClick={() => setActiveDesign('design_b')}
              className={`relative p-5 rounded-2xl border-2 cursor-pointer transition-all duration-200 flex flex-col justify-between ${
                activeDesign === 'design_b'
                  ? 'border-amber-500 bg-[#101422] text-white ring-2 ring-amber-500/20 shadow-xl'
                  : 'border-stone-200 bg-[#0c0f17] text-stone-300 hover:border-stone-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-bold border border-amber-500/30">
                    <Moon size={12} /> Design B
                  </span>
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                      activeDesign === 'design_b'
                        ? 'border-amber-500 bg-amber-500 text-stone-950 font-bold'
                        : 'border-stone-600'
                    }`}
                  >
                    {activeDesign === 'design_b' && <Check size={12} />}
                  </div>
                </div>
                <h4 className="text-sm font-bold text-white mb-1 font-serif">
                  Editorial Showcase / Luxe Dark
                </h4>
                <p className="text-xs text-stone-400 leading-relaxed font-light">
                  Magazine-style dark editorial canvas with rich champagne gold typography, hero manifesto
                  banner, 4:5 aspect ratio luxury cards, and high contrast imagery.
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-stone-800 flex items-center gap-1.5 text-[11px] text-amber-400 font-medium">
                <Sparkles size={13} /> Recommended for luxury artisanal showcases
              </div>
            </div>
          </div>
        </div>

        {/* ── WhatsApp Enquiry Configuration ─────────────────────────────────── */}
        <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
              <MessageCircle size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900">WhatsApp Primary Conversion Channel</h3>
              <p className="text-xs text-stone-500">
                Single and multi-product enquiries will be routed to this business WhatsApp account
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                WhatsApp Phone Number (with Country Code) *
              </label>
              <input
                type="text"
                required
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                className="w-full p-2.5 border border-stone-300 rounded-xl text-xs font-mono focus:outline-hidden focus:border-amber-600"
                placeholder="+919876543210"
              />
              <p className="text-[11px] text-stone-400 mt-1">
                Format: include country code (e.g. +91 98765 43210 or 919876543210)
              </p>
            </div>

            <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-200 text-xs">
              <span className="font-semibold text-stone-700 block mb-1">Generated Link Format:</span>
              <p className="font-mono text-[11px] text-stone-500">
                https://wa.me/{whatsappNumber.replace(/[^0-9]/g, '') || '919876543210'}?text=...
              </p>
            </div>
          </div>
        </div>

        {/* ── General Branding Configuration ─────────────────────────────────── */}
        <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-stone-100 text-stone-700">
              <Settings size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900">Branding & Store Profile</h3>
              <p className="text-xs text-stone-500">Business name and header taglines</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Business Name *
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full p-2.5 border border-stone-300 rounded-xl text-xs focus:outline-hidden focus:border-amber-600"
                placeholder="Rajdhani Artisanal Living"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Header Tagline (optional)
              </label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full p-2.5 border border-stone-300 rounded-xl text-xs focus:outline-hidden focus:border-amber-600"
                placeholder="Hand-Knotted Carpets & Curated Heritage Interiors"
              />
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-3 bg-amber-700 hover:bg-amber-800 text-white font-bold text-xs rounded-xl shadow-md transition disabled:opacity-50 flex items-center gap-2 active:scale-95"
          >
            {saving ? 'Saving Changes...' : 'Save Settings & Update Design'}
            <ArrowRight size={15} />
          </button>
        </div>
      </form>
    </div>
  );
};

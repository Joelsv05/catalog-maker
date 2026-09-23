import React, { useState } from 'react';
import { Lock, Mail, ArrowRight, AlertCircle } from 'lucide-react';
import { api } from '../../api/client';

interface AdminLoginProps {
  onLoginSuccess: () => void;
  onBackToCatalog: () => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ onLoginSuccess, onBackToCatalog }) => {
  const [email, setEmail] = useState('admin@catalogmaker.com');
  const [password, setPassword] = useState('admin1234');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await api.login(email.trim(), password);
      onLoginSuccess();
    } catch (err: any) {
      setError(err?.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-900 text-stone-100 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-stone-800/90 border border-stone-700/80 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto mb-3 border border-amber-500/30">
            <Lock size={22} />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Catalog Maker Admin
          </h1>
          <p className="text-xs text-stone-400 mt-1">
            Sign in to manage products, categories, designs, and sync
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle size={16} className="flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-stone-300 uppercase tracking-wider mb-1.5">
              Admin Email
            </label>
            <div className="relative">
              <Mail
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500 pointer-events-none"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-stone-900/90 border border-stone-700 rounded-xl text-sm text-white focus:outline-hidden focus:border-amber-500 transition"
                placeholder="admin@catalogmaker.com"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-300 uppercase tracking-wider mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500 pointer-events-none"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-stone-900/90 border border-stone-700 rounded-xl text-sm text-white focus:outline-hidden focus:border-amber-500 transition"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 active:scale-[0.99] transition disabled:opacity-50"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-stone-950 border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                Sign In to Admin Panel <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        {/* Credentials reminder */}
        <div className="mt-6 pt-5 border-t border-stone-700/60 text-center">
          <p hidden={!import.meta.env.DEV} className="text-[11px] text-stone-400">
            Default evaluation credentials: <code className="text-amber-400">admin@catalogmaker.com</code> / <code className="text-amber-400">admin1234</code>
          </p>
          <button
            onClick={onBackToCatalog}
            className="mt-3 text-xs text-stone-400 hover:text-white underline transition"
          >
            ← Back to Customer Catalog
          </button>
        </div>
      </div>
    </div>
  );
};

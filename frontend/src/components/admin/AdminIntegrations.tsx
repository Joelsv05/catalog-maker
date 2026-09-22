import React, { useEffect, useState } from 'react';
import {
  ShoppingBag,
  Store,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  ArrowRight,
  Sparkles,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { api } from '../../api/client';
import type { SourceConnection, SyncRun, SyncRunDetail } from '../../types/catalog';

export const AdminIntegrations: React.FC = () => {
  const [connections, setConnections] = useState<SourceConnection[]>([]);
  const [syncHistory, setSyncHistory] = useState<SyncRun[]>([]);
  const [loading, setLoading] = useState(true);

  // Testing states
  const [testingShopify, setTestingShopify] = useState(false);
  const [testingWoo, setTestingWoo] = useState(false);
  const [testShopifyMsg, setTestShopifyMsg] = useState<{ ok: boolean; msg: string } | null>(null);
  const [testWooMsg, setTestWooMsg] = useState<{ ok: boolean; msg: string } | null>(null);

  // Syncing states
  const [syncingShopify, setSyncingShopify] = useState(false);
  const [syncingWoo, setSyncingWoo] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [seedNotice, setSeedNotice] = useState<string | null>(null);

  // Error detail modal / accordion
  const [selectedRunDetail, setSelectedRunDetail] = useState<SyncRunDetail | null>(null);
  const [loadingRunId, setLoadingRunId] = useState<number | null>(null);

  const loadData = () => {
    setLoading(true);
    Promise.all([api.getConnections(), api.getSyncHistory(undefined, 25)])
      .then(([conns, hist]) => {
        setConnections(conns);
        setSyncHistory(hist);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleTestShopify = async () => {
    setTestingShopify(true);
    setTestShopifyMsg(null);
    try {
      const res = await api.testConnection('shopify');
      setTestShopifyMsg({ ok: res.success, msg: res.message });
      loadData();
    } catch (err: any) {
      setTestShopifyMsg({ ok: false, msg: err.message });
    } finally {
      setTestingShopify(false);
    }
  };

  const handleTestWoo = async () => {
    setTestingWoo(true);
    setTestWooMsg(null);
    try {
      const res = await api.testConnection('woocommerce');
      setTestWooMsg({ ok: res.success, msg: res.message });
      loadData();
    } catch (err: any) {
      setTestWooMsg({ ok: false, msg: err.message });
    } finally {
      setTestingWoo(false);
    }
  };

  const handleTriggerSync = async (sourceType: 'shopify' | 'woocommerce') => {
    if (sourceType === 'shopify') setSyncingShopify(true);
    if (sourceType === 'woocommerce') setSyncingWoo(true);

    try {
      await api.triggerSync(sourceType);
      // Wait 1.5s then reload history
      setTimeout(() => {
        loadData();
        if (sourceType === 'shopify') setSyncingShopify(false);
        if (sourceType === 'woocommerce') setSyncingWoo(false);
      }, 1500);
    } catch (err: any) {
      alert(`Sync trigger failed: ${err.message}`);
      if (sourceType === 'shopify') setSyncingShopify(false);
      if (sourceType === 'woocommerce') setSyncingWoo(false);
    }
  };

  const handleViewErrors = async (runId: number) => {
    if (selectedRunDetail?.id === runId) {
      setSelectedRunDetail(null);
      return;
    }
    setLoadingRunId(runId);
    try {
      const detail = await api.getSyncRunDetail(runId);
      setSelectedRunDetail(detail);
    } catch (err: any) {
      alert(`Failed to load sync run detail: ${err.message}`);
    } finally {
      setLoadingRunId(null);
    }
  };

  const handleSeedDemo = async () => {
    if (!window.confirm('Import 52 Shopify & 52 WooCommerce demo products for local development & evaluation?')) {
      return;
    }
    setSeedingDemo(true);
    setSeedNotice(null);
    try {
      const res = await api.seedDemoData();
      setSeedNotice(
        `Seeded ${res.total_demo_products} demo products for evaluation (${res.shopify_products_count} Shopify, ${res.woocommerce_products_count} WooCommerce).`
      );
      loadData();
    } catch (err: any) {
      setSeedNotice(`Seed failed: ${err.message}`);
    } finally {
      setSeedingDemo(false);
    }
  };

  const shopifyConn = connections.find((c) => c.source_type === 'shopify');
  const wooConn = connections.find((c) => c.source_type === 'woocommerce');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200">
        <div>
          <h2 className="text-xl font-bold text-stone-900 tracking-tight">Source Integrations & Sync</h2>
          <p className="text-xs text-stone-500">
            Real Shopify GraphQL Admin API and WooCommerce REST API synchronizations
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            className="p-2 text-stone-600 hover:text-stone-900 bg-white border border-stone-200 rounded-xl hover:bg-stone-50 transition"
            title="Refresh history"
          >
            <RefreshCw size={16} />
          </button>
          <button
            onClick={handleSeedDemo}
            disabled={seedingDemo}
            className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shadow-sm disabled:opacity-50"
          >
            <Sparkles size={14} className="text-amber-400" />
            {seedingDemo ? 'Seeding...' : 'Seed 50+ Demo Products (Dev/Test)'}
          </button>
        </div>
      </div>

      {seedNotice && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium flex items-center justify-between">
          <span>{seedNotice}</span>
          <button onClick={() => setSeedNotice(null)} className="text-amber-900 font-bold ml-2">
            ×
          </button>
        </div>
      )}

      {/* Integration Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* ── Shopify GraphQL Integration Card ──────────────────────────────── */}
        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
                  <ShoppingBag size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-stone-900">Shopify Admin API</h3>
                  <span className="text-[11px] text-stone-400 font-mono">GraphQL Admin (2024-10)</span>
                </div>
              </div>

              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 ${
                  shopifyConn?.is_connected
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-stone-100 text-stone-500'
                }`}
              >
                {shopifyConn?.is_connected ? (
                  <>
                    <CheckCircle2 size={12} /> Connected
                  </>
                ) : (
                  <>
                    <AlertCircle size={12} /> Offline / Not Configured
                  </>
                )}
              </span>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed mb-3">
              Imports products, cursor-based pagination, prices, collections as categories, and high-res
              images. Uses transactional non-destructive upserts.
            </p>

            {/* Test result message */}
            {testShopifyMsg && (
              <div
                className={`p-2.5 rounded-xl text-xs mb-3 ${
                  testShopifyMsg.ok
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                {testShopifyMsg.msg}
              </div>
            )}

            <div className="p-3 bg-stone-50 rounded-xl border border-stone-100 text-xs text-stone-500 space-y-1">
              <p>
                Stored products: <strong>{shopifyConn?.product_count || 0}</strong>
              </p>
              <p>
                Last sync:{' '}
                {shopifyConn?.last_sync_at
                  ? new Date(shopifyConn.last_sync_at).toLocaleString()
                  : 'Never'}
              </p>
              <p className="text-[10px] text-stone-400">
                Credentials in .env: <code>SHOPIFY_STORE_DOMAIN</code> &{' '}
                <code>SHOPIFY_ADMIN_ACCESS_TOKEN</code>
              </p>
            </div>
          </div>

          <div className="flex gap-2 mt-4 pt-3 border-t border-stone-100">
            <button
              onClick={handleTestShopify}
              disabled={testingShopify}
              className="flex-1 py-2 px-3 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-semibold transition disabled:opacity-50"
            >
              {testingShopify ? 'Testing...' : 'Test Connection'}
            </button>
            <button
              onClick={() => handleTriggerSync('shopify')}
              disabled={syncingShopify}
              className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition shadow-sm disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              <RefreshCw size={13} className={syncingShopify ? 'animate-spin' : ''} />
              {syncingShopify ? 'Syncing...' : 'Sync Shopify'}
            </button>
          </div>
        </div>

        {/* ── WooCommerce REST API Integration Card ─────────────────────────── */}
        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-purple-100 text-purple-800">
                  <Store size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-stone-900">WooCommerce REST API</h3>
                  <span className="text-[11px] text-stone-400 font-mono">WordPress REST v3</span>
                </div>
              </div>

              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 ${
                  wooConn?.is_connected
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-stone-100 text-stone-500'
                }`}
              >
                {wooConn?.is_connected ? (
                  <>
                    <CheckCircle2 size={12} /> Connected
                  </>
                ) : (
                  <>
                    <AlertCircle size={12} /> Offline / Not Configured
                  </>
                )}
              </span>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed mb-3">
              Imports products, page-based pagination, regular and sale prices, stock statuses, and
              multi-attribute variations safely into central catalog.
            </p>

            {/* Test result message */}
            {testWooMsg && (
              <div
                className={`p-2.5 rounded-xl text-xs mb-3 ${
                  testWooMsg.ok
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                {testWooMsg.msg}
              </div>
            )}

            <div className="p-3 bg-stone-50 rounded-xl border border-stone-100 text-xs text-stone-500 space-y-1">
              <p>
                Stored products: <strong>{wooConn?.product_count || 0}</strong>
              </p>
              <p>
                Last sync:{' '}
                {wooConn?.last_sync_at
                  ? new Date(wooConn.last_sync_at).toLocaleString()
                  : 'Never'}
              </p>
              <p className="text-[10px] text-stone-400">
                Credentials in .env: <code>WOOCOMMERCE_STORE_URL</code>, <code>CONSUMER_KEY</code> &{' '}
                <code>CONSUMER_SECRET</code>
              </p>
            </div>
          </div>

          <div className="flex gap-2 mt-4 pt-3 border-t border-stone-100">
            <button
              onClick={handleTestWoo}
              disabled={testingWoo}
              className="flex-1 py-2 px-3 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-semibold transition disabled:opacity-50"
            >
              {testingWoo ? 'Testing...' : 'Test Connection'}
            </button>
            <button
              onClick={() => handleTriggerSync('woocommerce')}
              disabled={syncingWoo}
              className="flex-1 py-2 px-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-semibold transition shadow-sm disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              <RefreshCw size={13} className={syncingWoo ? 'animate-spin' : ''} />
              {syncingWoo ? 'Syncing...' : 'Sync WooCommerce'}
            </button>
          </div>
        </div>
      </div>

      {/* ── Synchronization History & Error Logs ─────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-stone-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
            <Clock size={16} className="text-amber-700" /> Synchronization Run History & Audit Trail
          </h3>
          <span className="text-xs text-stone-400">{syncHistory.length} total runs recorded</span>
        </div>

        {loading ? (
          <div className="p-8 text-center">
            <div className="w-8 h-8 border-4 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs text-stone-500 font-medium">Loading sync audit trail...</p>
          </div>
        ) : syncHistory.length === 0 ? (
          <div className="p-8 text-center text-xs text-stone-500">
            No synchronization runs recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stone-50/80 border-b border-stone-200 text-stone-500 font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Run ID</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Started At</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Added / Updated</th>
                  <th className="py-3 px-4">Failed</th>
                  <th className="py-3 px-4">Summary</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 font-mono text-[11px]">
                {syncHistory.map((run) => (
                  <React.Fragment key={run.id}>
                    <tr className="hover:bg-stone-50/80 transition">
                      <td className="py-3 px-4 font-bold text-stone-800">#{run.id}</td>
                      <td className="py-3 px-4 uppercase text-stone-700 font-semibold">{run.source_type}</td>
                      <td className="py-3 px-4 text-stone-600 font-sans">
                        {new Date(run.started_at).toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            run.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : run.status === 'running'
                              ? 'bg-amber-50 text-amber-700 animate-pulse'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {run.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-stone-800">
                        +{run.products_added} / ~{run.products_updated}
                      </td>
                      <td className="py-3 px-4">
                        {run.products_failed > 0 ? (
                          <span className="text-rose-600 font-bold">{run.products_failed}</span>
                        ) : (
                          <span className="text-stone-400">0</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-stone-600 font-sans max-w-xs truncate">
                        {run.summary || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-sans">
                        <button
                          onClick={() => handleViewErrors(run.id)}
                          className="text-stone-600 hover:text-amber-800 underline transition inline-flex items-center gap-1"
                        >
                          {selectedRunDetail?.id === run.id ? (
                            <>
                              Hide <ChevronUp size={12} />
                            </>
                          ) : (
                            <>
                              Inspect <ChevronDown size={12} />
                            </>
                          )}
                        </button>
                      </td>
                    </tr>

                    {/* Expandable Error Details */}
                    {selectedRunDetail?.id === run.id && (
                      <tr className="bg-stone-50 border-b border-stone-200">
                        <td colSpan={8} className="p-4 text-stone-800 font-sans">
                          <div className="space-y-2">
                            <h4 className="text-xs font-bold text-stone-900">
                              Detailed Log for Run #{run.id}
                            </h4>
                            <p className="text-xs text-stone-600">{run.summary}</p>

                            {selectedRunDetail.errors.length === 0 ? (
                              <p className="text-xs text-emerald-700 font-medium">
                                ✓ No errors were encountered during this synchronization.
                              </p>
                            ) : (
                              <div className="mt-2 space-y-1">
                                <h5 className="text-[11px] font-bold text-rose-700 uppercase">
                                  Recorded Errors ({selectedRunDetail.errors.length}):
                                </h5>
                                <div className="max-h-40 overflow-y-auto space-y-1">
                                  {selectedRunDetail.errors.map((err) => (
                                    <div
                                      key={err.id}
                                      className="p-2 bg-rose-50/60 rounded border border-rose-200 text-xs font-mono"
                                    >
                                      <span className="font-bold text-rose-900">
                                        ID {err.external_product_id || 'N/A'}:
                                      </span>{' '}
                                      <span className="text-rose-700">{err.error_type}</span> —{' '}
                                      <span className="text-stone-600">{err.error_message}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

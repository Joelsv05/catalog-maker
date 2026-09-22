import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Image as ImageIcon,
  Check,
  X,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Star,
} from 'lucide-react';
import { api } from '../../api/client';
import type {
  Category,
  PaginatedProducts,
  ProductDetail,
  ProductListItem,
  ProductImage,
} from '../../types/catalog';
import { ImageWithFallback } from '../common/ImageWithFallback';

export const AdminProducts: React.FC = () => {
  const [productsData, setProductsData] = useState<PaginatedProducts | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [sourceType, setSourceType] = useState<string>('all');
  const [availability, setAvailability] = useState<string>('all');

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editProduct, setEditProduct] = useState<ProductDetail | null>(null);
  const [imageModalProduct, setImageModalProduct] = useState<ProductDetail | null>(null);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newImageAlt, setNewImageAlt] = useState('');

  // Form states for Create Product
  const [newProdName, setNewProdName] = useState('');
  const [newProdSku, setNewProdSku] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdComparePrice, setNewProdComparePrice] = useState('');
  const [newProdStock, setNewProdStock] = useState('10');
  const [newProdAvail, setNewProdAvail] = useState('in_stock');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdCatId, setNewProdCatId] = useState<number | null>(null);
  const [newProdImgUrl, setNewProdImgUrl] = useState('');
  const [saving, setSaving] = useState(false);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  // Load categories
  useEffect(() => {
    api.getAdminCategories().then(setCategories).catch(console.error);
  }, []);

  // Load products
  const loadProducts = () => {
    setLoading(true);
    api
      .getAdminProducts({
        page,
        page_size: 15,
        search: debouncedSearch || undefined,
        category_id: selectedCat !== 'all' ? Number(selectedCat) : undefined,
        source_type: sourceType !== 'all' ? sourceType : undefined,
        availability: availability !== 'all' ? availability : undefined,
      })
      .then(setProductsData)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProducts();
  }, [page, debouncedSearch, selectedCat, sourceType, availability]);

  // Delete product
  const handleDeleteProduct = async (id: number) => {
    if (!window.confirm(`Are you sure you want to delete product #${id}?`)) return;
    try {
      await api.deleteProduct(id);
      loadProducts();
    } catch (err: any) {
      alert(`Failed to delete product: ${err.message}`);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = async (id: number) => {
    try {
      const detail = await api.getAdminProduct(id);
      setEditProduct(detail);
    } catch (err: any) {
      alert(`Failed to load product details: ${err.message}`);
    }
  };

  // Save Edit
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editProduct) return;
    setSaving(true);
    try {
      await api.updateProduct(editProduct.id, {
        name: editProduct.name,
        sku: editProduct.sku,
        price: editProduct.price !== null ? Number(editProduct.price) : null,
        compare_at_price: editProduct.compare_at_price !== null ? Number(editProduct.compare_at_price) : null,
        stock: editProduct.stock !== null ? Number(editProduct.stock) : null,
        availability: editProduct.availability,
        description: editProduct.description,
      });
      setEditProduct(null);
      loadProducts();
    } catch (err: any) {
      alert(`Failed to update product: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  // Create Product Submit
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.createProduct({
        name: newProdName,
        sku: newProdSku || undefined,
        price: newProdPrice ? Number(newProdPrice) : null,
        compare_at_price: newProdComparePrice ? Number(newProdComparePrice) : null,
        stock: newProdStock ? Number(newProdStock) : 0,
        availability: newProdAvail,
        description: newProdDesc || undefined,
        category_ids: newProdCatId ? [newProdCatId] : [],
        image_urls: newProdImgUrl ? [newProdImgUrl] : [],
      });
      setCreateModalOpen(false);
      // Reset form
      setNewProdName('');
      setNewProdSku('');
      setNewProdPrice('');
      setNewProdComparePrice('');
      setNewProdDesc('');
      setNewProdImgUrl('');
      loadProducts();
    } catch (err: any) {
      alert(`Failed to create product: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  // Open Images Modal
  const handleOpenImages = async (id: number) => {
    try {
      const detail = await api.getAdminProduct(id);
      setImageModalProduct(detail);
    } catch (err: any) {
      alert(`Failed to load product images: ${err.message}`);
    }
  };

  // Add Image to Product
  const handleAddImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageModalProduct || !newImageUrl.trim()) return;
    try {
      await api.addProductImage(imageModalProduct.id, {
        url: newImageUrl.trim(),
        alt_text: newImageAlt.trim() || undefined,
        is_primary: imageModalProduct.images.length === 0,
      });
      const updated = await api.getAdminProduct(imageModalProduct.id);
      setImageModalProduct(updated);
      setNewImageUrl('');
      setNewImageAlt('');
      loadProducts();
    } catch (err: any) {
      alert(`Failed to add image: ${err.message}`);
    }
  };

  // Delete Image
  const handleDeleteImage = async (imgId: number) => {
    if (!imageModalProduct) return;
    try {
      await api.deleteProductImage(imageModalProduct.id, imgId);
      const updated = await api.getAdminProduct(imageModalProduct.id);
      setImageModalProduct(updated);
      loadProducts();
    } catch (err: any) {
      alert(`Failed to delete image: ${err.message}`);
    }
  };

  // Set Primary Image
  const handleSetPrimary = async (imgId: number) => {
    if (!imageModalProduct) return;
    try {
      await api.setPrimaryImage(imageModalProduct.id, imgId);
      const updated = await api.getAdminProduct(imageModalProduct.id);
      setImageModalProduct(updated);
      loadProducts();
    } catch (err: any) {
      alert(`Failed to set primary image: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200">
        <div>
          <h2 className="text-xl font-bold text-stone-900 tracking-tight">Products Catalog</h2>
          <p className="text-xs text-stone-500">
            Add, edit pricing, manage stock availability, and update gallery imagery
          </p>
        </div>
        <button
          onClick={() => setCreateModalOpen(true)}
          className="px-4 py-2.5 bg-amber-700 hover:bg-amber-800 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm transition active:scale-95"
        >
          <Plus size={16} /> Add Product
        </button>
      </div>

      {/* Search and Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-xs flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            placeholder="Search by product name, SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:border-amber-600 focus:bg-white transition"
          />
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          {/* Category Filter */}
          <select
            value={selectedCat}
            onChange={(e) => {
              setSelectedCat(e.target.value);
              setPage(1);
            }}
            className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-stone-700 focus:outline-hidden"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {/* Source Filter */}
          <select
            value={sourceType}
            onChange={(e) => {
              setSourceType(e.target.value);
              setPage(1);
            }}
            className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-stone-700 focus:outline-hidden"
          >
            <option value="all">All Sources</option>
            <option value="shopify">Shopify</option>
            <option value="woocommerce">WooCommerce</option>
            <option value="manual">Manual</option>
          </select>

          {/* Availability Filter */}
          <select
            value={availability}
            onChange={(e) => {
              setAvailability(e.target.value);
              setPage(1);
            }}
            className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-stone-700 focus:outline-hidden"
          >
            <option value="all">All Stock Status</option>
            <option value="in_stock">In Stock</option>
            <option value="out_of_stock">Out of Stock</option>
          </select>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-4 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs text-stone-500 font-medium">Loading products...</p>
          </div>
        ) : productsData?.items.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-stone-700">No products found</p>
            <p className="text-xs text-stone-400 mt-1">Try adjusting filters or search query.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stone-50/80 border-b border-stone-200 text-stone-500 font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">Availability</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {productsData?.items.map((p) => (
                  <tr key={p.id} className="hover:bg-stone-50/80 transition">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-lg bg-stone-100 overflow-hidden flex-shrink-0 border border-stone-200">
                          <ImageWithFallback
                            src={p.primary_image_url || p.thumbnail_url || ''}
                            alt={p.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 max-w-xs sm:max-w-sm">
                          <p className="font-semibold text-stone-900 truncate">{p.name}</p>
                          <p className="text-[11px] text-stone-400 font-mono">ID: #{p.id}</p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-stone-100 text-stone-700">
                        {p.source_type}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-bold text-stone-900">
                      {p.price !== undefined && p.price !== null ? (
                        <>
                          ₹{p.price.toLocaleString('en-IN')}
                          {p.compare_at_price && (
                            <span className="block text-[10px] text-stone-400 line-through font-normal">
                              ₹{p.compare_at_price.toLocaleString('en-IN')}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-stone-400">N/A</span>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          p.availability === 'in_stock'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {p.availability === 'in_stock' ? 'In Stock' : 'Out of Stock'}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-stone-600 font-medium">
                      {(p as any).stock !== undefined ? (p as any).stock ?? '—' : '—'}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenImages(p.id)}
                          className="p-1.5 text-stone-600 hover:text-amber-800 rounded-lg hover:bg-stone-100 transition"
                          title="Manage Images"
                        >
                          <ImageIcon size={15} />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(p.id)}
                          className="p-1.5 text-stone-600 hover:text-blue-700 rounded-lg hover:bg-stone-100 transition"
                          title="Edit Product"
                        >
                          <Edit size={15} />
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(p.id)}
                          className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                          title="Delete Product"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {productsData && productsData.total_pages > 1 && (
          <div className="p-4 border-t border-stone-200 flex items-center justify-between text-xs text-stone-500 bg-stone-50/50">
            <span>
              Total: <strong>{productsData.total}</strong> products
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-stone-300 disabled:opacity-40 hover:bg-stone-100"
              >
                <ChevronLeft size={16} />
              </button>
              <span>
                Page {page} of {productsData.total_pages}
              </span>
              <button
                disabled={page >= productsData.total_pages}
                onClick={() => setPage((p) => Math.min(productsData.total_pages, p + 1))}
                className="p-1.5 rounded-lg border border-stone-300 disabled:opacity-40 hover:bg-stone-100"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── CREATE PRODUCT MODAL ──────────────────────────────────────────────── */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-6 text-stone-900 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 mb-4">
              <h3 className="text-base font-bold text-stone-900">Add New Product</h3>
              <button onClick={() => setCreateModalOpen(false)} className="text-stone-400 hover:text-stone-600">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden focus:border-amber-600"
                  placeholder="e.g. Imperial Silk Medallion Carpet"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Price (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={newProdPrice}
                    onChange={(e) => setNewProdPrice(e.target.value)}
                    className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden focus:border-amber-600"
                    placeholder="999.00"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Compare-At Price (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newProdComparePrice}
                    onChange={(e) => setNewProdComparePrice(e.target.value)}
                    className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden focus:border-amber-600"
                    placeholder="1299.00"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">SKU</label>
                  <input
                    type="text"
                    value={newProdSku}
                    onChange={(e) => setNewProdSku(e.target.value)}
                    className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden focus:border-amber-600"
                    placeholder="SKU-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Stock</label>
                  <input
                    type="number"
                    value={newProdStock}
                    onChange={(e) => setNewProdStock(e.target.value)}
                    className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden focus:border-amber-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Availability</label>
                  <select
                    value={newProdAvail}
                    onChange={(e) => setNewProdAvail(e.target.value)}
                    className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden focus:border-amber-600"
                  >
                    <option value="in_stock">In Stock</option>
                    <option value="out_of_stock">Out of Stock</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">Category</label>
                <select
                  value={newProdCatId || ''}
                  onChange={(e) => setNewProdCatId(e.target.value ? Number(e.target.value) : null)}
                  className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden focus:border-amber-600"
                >
                  <option value="">-- Select Category --</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">Primary Image URL</label>
                <input
                  type="url"
                  value={newProdImgUrl}
                  onChange={(e) => setNewProdImgUrl(e.target.value)}
                  className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden focus:border-amber-600"
                  placeholder="https://images.unsplash.com/..."
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden focus:border-amber-600"
                  placeholder="Detailed product specifications and materials..."
                />
              </div>

              <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 border border-stone-300 rounded-xl text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-amber-700 hover:bg-amber-800 text-white font-semibold rounded-xl disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── EDIT PRODUCT MODAL ────────────────────────────────────────────────── */}
      {editProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-6 text-stone-900 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 mb-4">
              <div>
                <h3 className="text-base font-bold text-stone-900">Edit Product #{editProduct.id}</h3>
                <span className="text-[11px] text-stone-400 uppercase font-bold">{editProduct.source_type}</span>
              </div>
              <button onClick={() => setEditProduct(null)} className="text-stone-400 hover:text-stone-600">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Product Name</label>
                <input
                  type="text"
                  required
                  value={editProduct.name}
                  onChange={(e) => setEditProduct({ ...editProduct, name: e.target.value })}
                  className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Price (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editProduct.price ?? ''}
                    onChange={(e) =>
                      setEditProduct({
                        ...editProduct,
                        price: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Compare-At Price (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editProduct.compare_at_price ?? ''}
                    onChange={(e) =>
                      setEditProduct({
                        ...editProduct,
                        compare_at_price: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">SKU</label>
                  <input
                    type="text"
                    value={editProduct.sku || ''}
                    onChange={(e) => setEditProduct({ ...editProduct, sku: e.target.value })}
                    className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Stock</label>
                  <input
                    type="number"
                    value={editProduct.stock ?? ''}
                    onChange={(e) =>
                      setEditProduct({
                        ...editProduct,
                        stock: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Availability</label>
                  <select
                    value={editProduct.availability}
                    onChange={(e) =>
                      setEditProduct({
                        ...editProduct,
                        availability: e.target.value as any,
                      })
                    }
                    className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden"
                  >
                    <option value="in_stock">In Stock</option>
                    <option value="out_of_stock">Out of Stock</option>
                    <option value="discontinued">Discontinued</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={editProduct.description || ''}
                  onChange={(e) => setEditProduct({ ...editProduct, description: e.target.value })}
                  className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden"
                />
              </div>

              <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditProduct(null)}
                  className="px-4 py-2 border border-stone-300 rounded-xl text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-amber-700 hover:bg-amber-800 text-white font-semibold rounded-xl disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Update Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MANAGE IMAGES MODAL ───────────────────────────────────────────────── */}
      {imageModalProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-6 text-stone-900 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 mb-4">
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Images: {imageModalProduct.name}
                </h3>
                <p className="text-[11px] text-stone-500">
                  {imageModalProduct.images.length} images assigned
                </p>
              </div>
              <button
                onClick={() => setImageModalProduct(null)}
                className="text-stone-400 hover:text-stone-600"
              >
                <X size={18} />
              </button>
            </div>

            {/* Existing Images Gallery */}
            <div className="space-y-3 mb-6">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Current Product Images
              </h4>
              {imageModalProduct.images.length === 0 ? (
                <p className="text-xs text-stone-400 py-3">No images uploaded for this product yet.</p>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  {imageModalProduct.images.map((img) => (
                    <div
                      key={img.id}
                      className={`relative aspect-square rounded-xl overflow-hidden border-2 group ${
                        img.is_primary ? 'border-amber-600 ring-2 ring-amber-600/30' : 'border-stone-200'
                      }`}
                    >
                      <img src={img.url} alt="" className="w-full h-full object-cover" />

                      {img.is_primary && (
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-amber-600 text-white text-[9px] font-bold">
                          Primary
                        </span>
                      )}

                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-1.5 transition">
                        {!img.is_primary && (
                          <button
                            onClick={() => handleSetPrimary(img.id)}
                            className="p-1.5 bg-amber-500 text-black rounded-lg hover:bg-amber-400 transition"
                            title="Set Primary"
                          >
                            <Star size={13} />
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteImage(img.id)}
                          className="p-1.5 bg-rose-600 text-white rounded-lg hover:bg-rose-500 transition"
                          title="Delete Image"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add New Image Form */}
            <form onSubmit={handleAddImage} className="pt-4 border-t border-stone-200 space-y-2.5 text-xs">
              <h4 className="font-semibold text-stone-800">Add New Image URL</h4>
              <input
                type="url"
                required
                placeholder="https://images.unsplash.com/..."
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden focus:border-amber-600"
              />
              <input
                type="text"
                placeholder="Alt text / description (optional)"
                value={newImageAlt}
                onChange={(e) => setNewImageAlt(e.target.value)}
                className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden focus:border-amber-600"
              />
              <button
                type="submit"
                className="w-full py-2 bg-stone-900 hover:bg-stone-800 text-white font-semibold rounded-xl transition"
              >
                Add Image to Gallery
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

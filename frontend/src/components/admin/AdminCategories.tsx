import React, { useEffect, useState } from 'react';
import { Plus, Edit, Trash2, Eye, EyeOff, FolderTree, ArrowUp, ArrowDown, X } from 'lucide-react';
import { api } from '../../api/client';
import type { Category } from '../../types/catalog';

export const AdminCategories: React.FC = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editCategory, setEditCategory] = useState<Category | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [isVisible, setIsVisible] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadCategories = () => {
    setLoading(true);
    api
      .getAdminCategories()
      .then(setCategories)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const handleSlugAuto = (val: string) => {
    setName(val);
    setSlug(
      val
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
    );
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.createCategory({
        name,
        slug,
        description: description || undefined,
        is_visible: isVisible,
      });
      setCreateModalOpen(false);
      setName('');
      setSlug('');
      setDescription('');
      loadCategories();
    } catch (err: any) {
      alert(`Failed to create category: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCategory) return;
    setSaving(true);
    try {
      await api.updateCategory(editCategory.id, {
        name: editCategory.name,
        slug: editCategory.slug,
        description: editCategory.description,
        is_visible: editCategory.is_visible,
        display_order: editCategory.display_order,
      });
      setEditCategory(null);
      loadCategories();
    } catch (err: any) {
      alert(`Failed to update category: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisibility = async (cat: Category) => {
    try {
      await api.updateCategory(cat.id, { is_visible: !cat.is_visible });
      loadCategories();
    } catch (err: any) {
      alert(`Failed to toggle visibility: ${err.message}`);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this category?')) return;
    try {
      await api.deleteCategory(id);
      loadCategories();
    } catch (err: any) {
      alert(`Failed to delete category: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200">
        <div>
          <h2 className="text-xl font-bold text-stone-900 tracking-tight">Category Navigation</h2>
          <p className="text-xs text-stone-500">
            Control customer catalog category tabs, visibility, and sorting order
          </p>
        </div>
        <button
          onClick={() => setCreateModalOpen(true)}
          className="px-4 py-2.5 bg-amber-700 hover:bg-amber-800 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm transition active:scale-95"
        >
          <Plus size={16} /> New Category
        </button>
      </div>

      {/* Categories Table */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-4 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs text-stone-500 font-medium">Loading categories...</p>
          </div>
        ) : categories.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-stone-700">No categories found</p>
            <p className="text-xs text-stone-400 mt-1">Create your first category or seed demo products.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stone-50/80 border-b border-stone-200 text-stone-500 font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Category Name</th>
                  <th className="py-3 px-4">Slug</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Visibility</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {categories.map((cat, idx) => (
                  <tr key={cat.id} className="hover:bg-stone-50/80 transition">
                    <td className="py-3 px-4 font-mono text-stone-400 font-semibold">
                      {cat.display_order}
                    </td>

                    <td className="py-3 px-4 font-bold text-stone-900">
                      {cat.name}
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-stone-500">
                      {cat.slug}
                    </td>

                    <td className="py-3 px-4 text-stone-600 max-w-xs truncate">
                      {cat.description || '—'}
                    </td>

                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleToggleVisibility(cat)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                          cat.is_visible
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-stone-100 text-stone-400 hover:bg-stone-200'
                        }`}
                      >
                        {cat.is_visible ? (
                          <>
                            <Eye size={12} /> Visible
                          </>
                        ) : (
                          <>
                            <EyeOff size={12} /> Hidden
                          </>
                        )}
                      </button>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setEditCategory(cat)}
                          className="p-1.5 text-stone-600 hover:text-blue-700 rounded-lg hover:bg-stone-100 transition"
                          title="Edit Category"
                        >
                          <Edit size={15} />
                        </button>
                        <button
                          onClick={() => handleDelete(cat.id)}
                          className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                          title="Delete Category"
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
      </div>

      {/* ── CREATE CATEGORY MODAL ────────────────────────────────────────────── */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 text-stone-900">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 mb-4">
              <h3 className="text-base font-bold text-stone-900">Add New Category</h3>
              <button onClick={() => setCreateModalOpen(false)} className="text-stone-400 hover:text-stone-600">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Category Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => handleSlugAuto(e.target.value)}
                  className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden focus:border-amber-600"
                  placeholder="e.g. Silk Kilims"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">Slug *</label>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="w-full p-2.5 border border-stone-300 rounded-xl font-mono focus:outline-hidden focus:border-amber-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">Description (optional)</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden focus:border-amber-600"
                  placeholder="Short explanation of this collection..."
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="catVisible"
                  checked={isVisible}
                  onChange={(e) => setIsVisible(e.target.checked)}
                  className="rounded border-stone-300 text-amber-600 focus:ring-amber-600"
                />
                <label htmlFor="catVisible" className="font-medium text-stone-700 cursor-pointer">
                  Visible in public customer navigation
                </label>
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
                  {saving ? 'Creating...' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── EDIT CATEGORY MODAL ──────────────────────────────────────────────── */}
      {editCategory && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 text-stone-900">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 mb-4">
              <h3 className="text-base font-bold text-stone-900">Edit Category #{editCategory.id}</h3>
              <button onClick={() => setEditCategory(null)} className="text-stone-400 hover:text-stone-600">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Category Name</label>
                <input
                  type="text"
                  required
                  value={editCategory.name}
                  onChange={(e) => setEditCategory({ ...editCategory, name: e.target.value })}
                  className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">Slug</label>
                <input
                  type="text"
                  required
                  value={editCategory.slug}
                  onChange={(e) => setEditCategory({ ...editCategory, slug: e.target.value })}
                  className="w-full p-2.5 border border-stone-300 rounded-xl font-mono focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">Display Order</label>
                <input
                  type="number"
                  value={editCategory.display_order}
                  onChange={(e) =>
                    setEditCategory({ ...editCategory, display_order: Number(e.target.value) })
                  }
                  className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={editCategory.description || ''}
                  onChange={(e) =>
                    setEditCategory({ ...editCategory, description: e.target.value })
                  }
                  className="w-full p-2.5 border border-stone-300 rounded-xl focus:outline-hidden"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="catVisibleEdit"
                  checked={editCategory.is_visible}
                  onChange={(e) =>
                    setEditCategory({ ...editCategory, is_visible: e.target.checked })
                  }
                  className="rounded border-stone-300 text-amber-600 focus:ring-amber-600"
                />
                <label htmlFor="catVisibleEdit" className="font-medium text-stone-700 cursor-pointer">
                  Visible in public customer navigation
                </label>
              </div>

              <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditCategory(null)}
                  className="px-4 py-2 border border-stone-300 rounded-xl text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-amber-700 hover:bg-amber-800 text-white font-semibold rounded-xl disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Update Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

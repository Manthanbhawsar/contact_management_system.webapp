import { useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import Layout from '../components/Layout';
import ConfirmDialog from '../components/ConfirmDialog';
import { getFriendlyErrorMessage } from '../utils/formatError';

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);
  const [categoryToDelete, setCategoryToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/categories');
      setCategories(res.data.categories || []);
    } catch (err) {
      setBanner({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'Could not load categories.'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    setBanner(null);
    const trimmed = newName.trim();
    if (!trimmed) {
      setBanner({ type: 'error', text: 'Please enter a category name.' });
      return;
    }
    if (trimmed.length > 50) {
      setBanner({ type: 'error', text: 'Category name cannot exceed 50 characters.' });
      return;
    }

    setAdding(true);
    try {
      const res = await axiosClient.post('/categories', { category_name: trimmed });
      setNewName('');
      setBanner({
        type: 'success',
        text: res.data.message || `Category "${trimmed}" created.`,
      });
      loadCategories();
    } catch (err) {
      setBanner({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'Could not create category.'),
      });
    } finally {
      setAdding(false);
    }
  };

  const handleSaveEdit = async (categoryId) => {
    setBanner(null);
    const trimmed = editingName.trim();
    if (!trimmed) {
      setBanner({ type: 'error', text: 'Category name cannot be empty.' });
      return;
    }

    setSavingEdit(true);
    try {
      const res = await axiosClient.put(`/categories/${categoryId}`, {
        category_name: trimmed,
      });
      setEditingId(null);
      setBanner({
        type: 'success',
        text: res.data.message || 'Category renamed.',
      });
      loadCategories();
    } catch (err) {
      setBanner({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'Could not rename category.'),
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!categoryToDelete) return;
    setDeleting(true);
    setBanner(null);
    try {
      const res = await axiosClient.delete(`/categories/${categoryToDelete.category_id}`);
      setBanner({
        type: 'success',
        text: res.data.message || `Category "${categoryToDelete.category_name}" deleted.`,
      });
      setCategoryToDelete(null);
      loadCategories();
    } catch (err) {
      setBanner({
        type: 'error',
        text: getFriendlyErrorMessage(
          err,
          'This category cannot be deleted while contacts are assigned to it.'
        ),
      });
      setCategoryToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Layout
      title="Categories"
      subtitle="Organize contacts into groups. Categories in use are protected from accidental deletion."
    >
      <div className="max-w-3xl space-y-4">
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-950">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-indigo-600" aria-hidden="true" />
          <div>
            <strong>Safe Category Protection:</strong> Categories with assigned contacts cannot be
            deleted until those contacts are moved to another category.
          </div>
        </div>

        {banner && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm ${
              banner.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.type === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
              className="p-1 rounded hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <form
          onSubmit={handleAdd}
          className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-col sm:flex-row gap-2.5 shadow-sm"
        >
          <label htmlFor="new-category-name" className="sr-only">
            New category name
          </label>
          <input
            id="new-category-name"
            type="text"
            maxLength={50}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New category name (e.g. Clients, Relatives)..."
            className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={adding}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{adding ? 'Adding...' : 'Add Category'}</span>
          </button>
        </form>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading categories...</div>
          ) : categories.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No categories found. Add one above to get started.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-semibold">Category Name</th>
                    <th className="px-4 py-2.5 text-left font-semibold">Your Contacts</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {categories.map((cat) => (
                    <tr key={cat.category_id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {editingId === cat.category_id ? (
                          <input
                            type="text"
                            autoFocus
                            maxLength={50}
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit(cat.category_id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            aria-label="Edit category name"
                            className="px-2.5 py-1 text-sm border border-indigo-400 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        ) : (
                          <span>{cat.category_name}</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">
                          {cat.contact_count}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {editingId === cat.category_id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={savingEdit}
                              onClick={() => handleSaveEdit(cat.category_id)}
                              aria-label="Save category name"
                              title="Save"
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label="Cancel editing"
                              title="Cancel"
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(cat.category_id);
                                setEditingName(cat.category_name);
                              }}
                              aria-label={`Rename ${cat.category_name}`}
                              title="Rename category"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setCategoryToDelete(cat)}
                              aria-label={`Delete ${cat.category_name}`}
                              title="Delete category"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(categoryToDelete)}
        title="Delete Category"
        message={
          categoryToDelete
            ? `Are you sure you want to delete "${categoryToDelete.category_name}"? If any contacts are assigned to it, deletion will be blocked.`
            : ''
        }
        confirmLabel="Delete Category"
        variant="danger"
        loading={deleting}
        onCancel={() => setCategoryToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </Layout>
  );
}

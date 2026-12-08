import { useState } from 'react';
import {
  Pencil,
  Trash2,
  Phone,
  Mail,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Users,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { formatReadableDate, getInitials } from '../utils/formatError';

export default function ContactsTable({
  contacts,
  loading,
  hasActiveFilters,
  pagination,
  limit,
  onLimitChange,
  onPageChange,
  onEdit,
  onDelete,
  onResetFilters,
  onAddNew,
}) {
  const [copiedId, setCopiedId] = useState(null);

  const handleCopyPhone = async (contact) => {
    try {
      await navigator.clipboard.writeText(contact.phone);
      setCopiedId(contact.contact_id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === contact.contact_id ? null : prev));
      }, 1500);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  if (loading && contacts.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-10 text-center shadow-sm">
        <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent mb-2" />
        <p className="text-sm font-medium text-slate-600">Loading your contacts...</p>
      </div>
    );
  }

  if (!loading && contacts.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-10 text-center shadow-sm">
        <div className="mx-auto h-11 w-11 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
          <Users className="h-5 w-5" aria-hidden="true" />
        </div>
        {hasActiveFilters ? (
          <>
            <p className="text-sm font-semibold text-slate-800">
              No contacts match your current search or filters
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Try adjusting your search term, letter filter, or category.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear All Filters
            </button>
          </>
        ) : (
          <>
            <p className="text-sm font-semibold text-slate-800">No contacts yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Add your first contact or import a CSV file to get started.
            </p>
            <button
              type="button"
              onClick={onAddNew}
              className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Your First Contact
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Independently scrollable table viewport */}
      <div className="overflow-auto max-h-[calc(100vh-14.5rem)] min-h-[260px] thin-scrollbar relative">
        {loading && (
          <div className="sticky top-0 left-0 right-0 z-20 h-0.5 bg-indigo-100 overflow-hidden">
            <div className="h-full w-1/3 bg-indigo-600 animate-pulse" />
          </div>
        )}

        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 sticky top-0 z-10 shadow-[0_1px_0_0_rgb(226,232,240)]">
            <tr>
              <th className="px-3.5 py-2.5 text-left font-semibold">Name & Email</th>
              <th className="px-3.5 py-2.5 text-left font-semibold">Phone</th>
              <th className="px-3.5 py-2.5 text-left font-semibold">Category</th>
              <th className="px-3.5 py-2.5 text-left font-semibold">Location & Notes</th>
              <th className="px-3.5 py-2.5 text-left font-semibold">Added</th>
              <th className="px-3.5 py-2.5 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {contacts.map((c) => {
              const isCopied = copiedId === c.contact_id;
              return (
                <tr key={c.contact_id} className="hover:bg-indigo-50/30 transition-colors">
                  <td className="px-3.5 py-2.5 align-middle">
                    <div className="flex items-center gap-2.5 min-w-[180px]">
                      <div
                        className="h-8 w-8 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center shrink-0"
                        aria-hidden="true"
                      >
                        {getInitials(c.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">{c.name}</div>
                        {c.email ? (
                          <a
                            href={`mailto:${c.email}`}
                            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-indigo-600 truncate max-w-[220px]"
                            title={`Send email to ${c.email}`}
                          >
                            <Mail className="h-3 w-3 text-slate-400 shrink-0" aria-hidden="true" />
                            <span className="truncate">{c.email}</span>
                          </a>
                        ) : (
                          <span className="inline-block text-[11px] text-amber-700 bg-amber-50 border border-amber-200/70 px-1.5 py-0.2 rounded">
                            No email
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="px-3.5 py-2.5 align-middle whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <a
                        href={`tel:${c.phone}`}
                        className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded-md transition-colors"
                        title={`Call ${c.phone}`}
                      >
                        <Phone className="h-3 w-3 text-indigo-600" aria-hidden="true" />
                        {c.phone}
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopyPhone(c)}
                        aria-label={`Copy phone number ${c.phone}`}
                        title={isCopied ? 'Copied!' : 'Copy phone number'}
                        className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </td>

                  <td className="px-3.5 py-2.5 align-middle whitespace-nowrap">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                      {c.category_name}
                    </span>
                  </td>

                  <td className="px-3.5 py-2.5 align-middle max-w-[260px]">
                    {c.address && (
                      <div className="flex items-start gap-1 text-xs text-slate-700">
                        <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span className="truncate" title={c.address}>
                          {c.address}
                        </span>
                      </div>
                    )}
                    {c.notes && (
                      <p className="text-xs text-slate-500 truncate mt-0.5" title={c.notes}>
                        {c.notes}
                      </p>
                    )}
                    {!c.address && !c.notes && (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>

                  <td
                    className="px-3.5 py-2.5 align-middle whitespace-nowrap text-xs text-slate-500"
                    title={`Created: ${c.created_at}\nUpdated: ${c.updated_at}`}
                  >
                    {formatReadableDate(c.created_at)}
                  </td>

                  <td className="px-3.5 py-2.5 align-middle whitespace-nowrap text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(c)}
                        aria-label={`Edit ${c.name}`}
                        title={`Edit ${c.name}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(c)}
                        aria-label={`Delete ${c.name}`}
                        title={`Delete ${c.name}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Compact Pagination Footer */}
      <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex items-center gap-2.5">
          <span>
            Page <strong>{pagination.page}</strong> of{' '}
            <strong>{pagination.totalPages}</strong>{' '}
            <span className="text-slate-500">({pagination.total} contacts)</span>
          </span>
          <label htmlFor="rows-per-page" className="sr-only">
            Contacts per page
          </label>
          <select
            id="rows-per-page"
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            className="px-2 py-1 border border-slate-300 rounded-md bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={pagination.page <= 1}
            onClick={() => onPageChange(pagination.page - 1)}
            aria-label="Previous page"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => onPageChange(pagination.page + 1)}
            aria-label="Next page"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

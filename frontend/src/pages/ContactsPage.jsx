import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  GitMerge,
  Upload,
  Download,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import Layout from '../components/Layout';
import FilterBar from '../components/FilterBar';
import ContactsTable from '../components/ContactsTable';
import AlphabetRail from '../components/AlphabetRail';
import ContactModal from '../components/ContactModal';
import MergeDuplicatesModal from '../components/MergeDuplicatesModal';
import CsvImportModal from '../components/CsvImportModal';
import ConfirmDialog from '../components/ConfirmDialog';
import { getFriendlyErrorMessage } from '../utils/formatError';

const DEFAULT_FILTERS = {
  keyword: '',
  mode: 'like',
  categoryId: '',
  letter: '',
  emailDomain: '',
  missing: '',
  dateField: 'created',
  dateRange: '',
  from: '',
  to: '',
  sort: 'name_asc',
  page: 1,
};

export default function ContactsPage() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [limit, setLimit] = useState(10);
  const [contacts, setContacts] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [categories, setCategories] = useState([]);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [banner, setBanner] = useState(null);

  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [mergeModalOpen, setMergeModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const [contactToDelete, setContactToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCategoriesAndDuplicates = useCallback(async () => {
    try {
      const [catRes, dupRes] = await Promise.all([
        axiosClient.get('/categories'),
        axiosClient.get('/contacts/duplicates'),
      ]);
      setCategories(catRes.data.categories || []);
      setDuplicateCount((dupRes.data.duplicateGroups || []).length);
    } catch {
      // Non-blocking background refresh
    }
  }, []);

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: filters.page,
        limit,
        sort: filters.sort,
        mode: filters.mode,
        dateField: filters.dateField,
      };
      if (filters.keyword.trim()) params.keyword = filters.keyword.trim();
      if (filters.categoryId) params.categoryId = filters.categoryId;
      if (filters.letter) params.letter = filters.letter;
      if (filters.emailDomain.trim()) params.emailDomain = filters.emailDomain.trim();
      if (filters.missing) params.missing = filters.missing;
      if (filters.dateRange && filters.dateRange !== 'custom') {
        params.dateRange = filters.dateRange;
      }
      if (filters.dateRange === 'custom') {
        if (filters.from) params.from = filters.from;
        if (filters.to) params.to = filters.to;
      }

      const res = await axiosClient.get('/contacts', { params });
      setContacts(res.data.contacts || []);
      setPagination(
        res.data.pagination || { page: 1, limit, total: 0, totalPages: 1 }
      );
    } catch (err) {
      setBanner({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'Could not load contacts. Please try again.'),
      });
    } finally {
      setLoading(false);
    }
  }, [filters, limit]);

  useEffect(() => {
    fetchCategoriesAndDuplicates();
  }, [fetchCategoriesAndDuplicates]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchContacts();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchContacts]);

  const refreshAll = () => {
    fetchContacts();
    fetchCategoriesAndDuplicates();
  };

  const handleSaveContact = async (payload) => {
    if (editingContact) {
      await axiosClient.put(`/contacts/${editingContact.contact_id}`, payload);
      setBanner({ type: 'success', text: `"${payload.name}" has been updated.` });
    } else {
      await axiosClient.post('/contacts', payload);
      setBanner({ type: 'success', text: `"${payload.name}" has been added to your contacts.` });
    }
    refreshAll();
  };

  const handleConfirmDelete = async () => {
    if (!contactToDelete) return;
    setDeleting(true);
    try {
      await axiosClient.delete(`/contacts/${contactToDelete.contact_id}`);
      setBanner({
        type: 'success',
        text: `"${contactToDelete.name}" has been deleted.`,
      });
      setContactToDelete(null);
      refreshAll();
    } catch (err) {
      setBanner({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'Could not delete this contact.'),
      });
      setContactToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const res = await axiosClient.get('/contacts/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'contacts_export.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setBanner({ type: 'success', text: 'Contacts exported to contacts_export.csv.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'Could not export contacts right now.'),
      });
    } finally {
      setExporting(false);
    }
  };

  const hasActiveFilters = Boolean(
    filters.keyword.trim() ||
      filters.categoryId ||
      filters.letter ||
      filters.emailDomain.trim() ||
      filters.missing ||
      filters.dateRange ||
      filters.mode !== 'like'
  );

  return (
    <Layout
      title="Contacts"
      subtitle={`${pagination.total} ${pagination.total === 1 ? 'contact' : 'contacts'} available`}
      actions={
        <>
          <button
            type="button"
            onClick={() => setMergeModalOpen(true)}
            title="Find and merge contacts with the same email"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <GitMerge className="h-4 w-4" aria-hidden="true" />
            <span>Duplicates</span>
            {duplicateCount > 0 && (
              <span className="px-1.5 py-0.2 text-[11px] rounded-full bg-amber-600 text-white">
                {duplicateCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            title="Import contacts from a CSV file"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Import CSV</span>
            <span className="sm:hidden">Import</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExportCsv}
            title="Download all contacts as CSV"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{exporting ? 'Exporting...' : 'Export CSV'}</span>
            <span className="sm:hidden">Export</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingContact(null);
              setContactModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Contact</span>
          </button>
        </>
      }
    >
      {/* Main Contacts Area + Extreme Right Sticky Alphabet Rail */}
      <div className="flex items-start gap-2 sm:gap-3">
        <div className="flex-1 min-w-0 space-y-2.5">
          {banner && (
            <div
              role="status"
              className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm ${
                banner.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {banner.type === 'error' ? (
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate sm:whitespace-normal">{banner.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setBanner(null)}
                aria-label="Dismiss notification"
                className="p-1 rounded hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <FilterBar
            filters={filters}
            categories={categories}
            onChange={setFilters}
            onReset={() => setFilters(DEFAULT_FILTERS)}
          />

          <ContactsTable
            contacts={contacts}
            loading={loading}
            hasActiveFilters={hasActiveFilters}
            pagination={pagination}
            limit={limit}
            onLimitChange={(newLimit) => {
              setLimit(newLimit);
              setFilters((prev) => ({ ...prev, page: 1 }));
            }}
            onPageChange={(newPage) => setFilters((prev) => ({ ...prev, page: newPage }))}
            onEdit={(contact) => {
              setEditingContact(contact);
              setContactModalOpen(true);
            }}
            onDelete={(contact) => setContactToDelete(contact)}
            onResetFilters={() => setFilters(DEFAULT_FILTERS)}
            onAddNew={() => {
              setEditingContact(null);
              setContactModalOpen(true);
            }}
          />
        </div>

        <AlphabetRail
          selectedLetter={filters.letter}
          onSelect={(letter) =>
            setFilters((prev) => ({ ...prev, letter, page: 1 }))
          }
        />
      </div>

      <ContactModal
        isOpen={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        onSave={handleSaveContact}
        categories={categories}
        initialContact={editingContact}
      />

      <MergeDuplicatesModal
        isOpen={mergeModalOpen}
        onClose={() => setMergeModalOpen(false)}
        onMerged={refreshAll}
      />

      <CsvImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        categories={categories}
        onImported={refreshAll}
      />

      <ConfirmDialog
        isOpen={Boolean(contactToDelete)}
        title="Delete Contact"
        message={
          contactToDelete
            ? `Are you sure you want to delete "${contactToDelete.name}" (${contactToDelete.phone})? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Contact"
        variant="danger"
        loading={deleting}
        onCancel={() => setContactToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </Layout>
  );
}

import { useEffect, useState } from 'react';
import { X, Upload, AlertCircle, CheckCircle2 } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { getFriendlyErrorMessage } from '../utils/formatError';

const VALID_SAMPLE_CSV = `name,phone,email,address,notes,category_name
Karan Malhotra,+91 98111-22334,karan.m@gmail.com,Jaipur Rajasthan,College friend,College
Meera Iyer,9845055667,meera.iyer@infosys.com,Bengaluru Karnataka,Project contact,Work`;

const ROLLBACK_SAMPLE_CSV = `name,phone,email,address,notes,category_name
Temp Valid Contact,9111222333,temp.valid@gmail.com,Bhopal MP,First row succeeds before rollback,Others
Duplicate Phone Row,9111222333,dup.row@gmail.com,Indore MP,Second row duplicates phone -> full rollback,Others`;

export default function CsvImportModal({ isOpen, onClose, categories, onImported }) {
  const [csvText, setCsvText] = useState('');
  const [defaultCategoryId, setDefaultCategoryId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setError('');
    setSuccess('');
  };

  const handleImport = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!csvText.trim()) {
      setError('Please upload a CSV file or paste CSV data below.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await axiosClient.post('/contacts/import', {
        csvText,
        defaultCategoryId: defaultCategoryId ? Number(defaultCategoryId) : null,
      });
      setSuccess(res.data.message);
      onImported();
    } catch (err) {
      setError(
        getFriendlyErrorMessage(
          err,
          'Could not import this CSV file. No contacts were saved.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-modal-title"
    >
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 id="csv-modal-title" className="text-base sm:text-lg font-bold text-slate-900">
              Import Contacts from CSV
            </h2>
            <p className="text-xs text-slate-500">
              All rows are imported together — if any row has an error, nothing is saved.
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close CSV import dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleImport} className="p-5 space-y-4 overflow-y-auto thin-scrollbar">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm"
            >
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              role="status"
              className="flex items-start gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm"
            >
              <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{success}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="csv-file-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Choose .csv File
              </label>
              <input
                id="csv-file-input"
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
              />
            </div>

            <div>
              <label
                htmlFor="csv-default-category"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Default Category (if omitted in CSV)
              </label>
              <select
                id="csv-default-category"
                value={defaultCategoryId}
                onChange={(e) => setDefaultCategoryId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Default (Others)</option>
                {categories.map((cat) => (
                  <option key={cat.category_id} value={cat.category_id}>
                    {cat.category_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label htmlFor="csv-textarea" className="text-xs font-semibold text-slate-700">
                CSV Data (columns: name, phone, email, address, notes, category_name)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCsvText(VALID_SAMPLE_CSV);
                    setError('');
                    setSuccess('');
                  }}
                  className="text-[11px] font-semibold text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
                >
                  Load Valid Sample
                </button>
                <span className="text-slate-300" aria-hidden="true">|</span>
                <button
                  type="button"
                  onClick={() => {
                    setCsvText(ROLLBACK_SAMPLE_CSV);
                    setError('');
                    setSuccess('');
                  }}
                  className="text-[11px] font-semibold text-amber-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded"
                >
                  Load Rollback Demo
                </button>
              </div>
            </div>
            <textarea
              id="csv-textarea"
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="name,phone,email,address,notes,category_name"
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? 'Importing...' : 'Import Contacts'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

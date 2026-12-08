import { useEffect, useState } from 'react';
import { X, GitMerge, CheckCircle2, AlertCircle } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import ConfirmDialog from './ConfirmDialog';
import { getFriendlyErrorMessage } from '../utils/formatError';

export default function MergeDuplicatesModal({ isOpen, onClose, onMerged }) {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [merging, setMerging] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedKeep, setSelectedKeep] = useState({});
  const [pendingMergeGroup, setPendingMergeGroup] = useState(null);

  const loadDuplicates = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axiosClient.get('/contacts/duplicates');
      const list = res.data.duplicateGroups || [];
      setGroups(list);
      const defaults = {};
      list.forEach((g) => {
        if (g.contacts.length >= 2) {
          defaults[g.email] = g.contacts[0].contact_id;
        }
      });
      setSelectedKeep(defaults);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not scan for duplicate contacts.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setSuccess('');
      setPendingMergeGroup(null);
      loadDuplicates();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !merging && !pendingMergeGroup) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, merging, pendingMergeGroup, onClose]);

  if (!isOpen) return null;

  const getMergePair = (group) => {
    const keepId = Number(selectedKeep[group.email]);
    const keepContact = group.contacts.find((c) => c.contact_id === keepId);
    const removeContact = group.contacts.find((c) => c.contact_id !== keepId);
    return { keepContact, removeContact };
  };

  const handleConfirmMerge = async () => {
    if (!pendingMergeGroup) return;
    const { keepContact, removeContact } = getMergePair(pendingMergeGroup);
    if (!keepContact || !removeContact) return;

    setMerging(true);
    setError('');
    setSuccess('');
    try {
      const res = await axiosClient.post('/contacts/merge', {
        keepId: keepContact.contact_id,
        removeId: removeContact.contact_id,
      });
      setSuccess(
        res.data.message ||
          `Merged "${removeContact.name}" into "${keepContact.name}".`
      );
      setPendingMergeGroup(null);
      await loadDuplicates();
      onMerged();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not merge these contacts.'));
      setPendingMergeGroup(null);
    } finally {
      setMerging(false);
    }
  };

  const confirmPair = pendingMergeGroup ? getMergePair(pendingMergeGroup) : null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="merge-modal-title"
      >
        <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl border border-slate-200 overflow-hidden max-h-[85vh] flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between shrink-0">
            <div>
              <h2 id="merge-modal-title" className="text-base sm:text-lg font-bold text-slate-900">
                Duplicate Contacts
              </h2>
              <p className="text-xs text-slate-500">
                Choose the primary contact to keep. Missing details and notes are combined safely.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close duplicate contacts dialog"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="p-5 overflow-y-auto space-y-4 thin-scrollbar">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
              Duplicate phone numbers are already prevented automatically. Below are contacts that
              share the same email address.
            </div>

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

            {loading ? (
              <p className="text-sm text-slate-500 text-center py-6">
                Scanning for duplicate emails...
              </p>
            ) : groups.length === 0 ? (
              <div className="text-center py-8">
                <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-800">
                  No duplicate emails found
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  All of your contacts have unique email addresses.
                </p>
              </div>
            ) : (
              groups.map((group) => (
                <div
                  key={group.email}
                  className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] uppercase font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                        {group.duplicate_count} contacts share email
                      </span>
                      <div className="text-sm font-bold text-slate-900 mt-1">
                        {group.email}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={merging || group.contacts.length < 2}
                      onClick={() => setPendingMergeGroup(group)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Merge into Selected</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {group.contacts.map((c) => {
                      const isKeep = Number(selectedKeep[group.email]) === c.contact_id;
                      return (
                        <label
                          key={c.contact_id}
                          className={`block p-3 rounded-lg border cursor-pointer transition-colors ${
                            isKeep
                              ? 'border-indigo-500 bg-indigo-50/70'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm text-slate-900">
                              {c.name}
                            </span>
                            <input
                              type="radio"
                              name={`keep-${group.email}`}
                              checked={isKeep}
                              onChange={() =>
                                setSelectedKeep({
                                  ...selectedKeep,
                                  [group.email]: c.contact_id,
                                })
                              }
                            />
                          </div>
                          <div className="text-xs font-mono text-slate-600 mt-1">
                            {c.phone}
                          </div>
                          <div className="text-xs text-slate-500 mt-1">
                            Address: {c.address || '—'}
                          </div>
                          <div className="text-xs text-slate-500">
                            Notes: {c.notes || '—'}
                          </div>
                          <div className="mt-1.5 text-[11px] font-semibold text-indigo-700">
                            {isKeep
                              ? 'Keep this contact (fill missing details)'
                              : 'Combine into kept contact & remove'}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(pendingMergeGroup)}
        title="Merge Duplicate Contacts"
        message={
          confirmPair?.keepContact && confirmPair?.removeContact
            ? `Keep "${confirmPair.keepContact.name}" (${confirmPair.keepContact.phone}) and merge details from "${confirmPair.removeContact.name}" (${confirmPair.removeContact.phone})? The duplicate entry will be removed.`
            : ''
        }
        confirmLabel="Merge Contacts"
        variant="primary"
        loading={merging}
        onCancel={() => setPendingMergeGroup(null)}
        onConfirm={handleConfirmMerge}
      />
    </>
  );
}

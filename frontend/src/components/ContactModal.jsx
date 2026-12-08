import { useEffect, useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { getFriendlyErrorMessage } from '../utils/formatError';

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const INDIAN_MOBILE_REGEX = /^[6-9][0-9]{9}$/;

function normalizePreview(rawPhone) {
  let cleaned = (rawPhone || '').trim().replace(/[\s\-+]/g, '');
  if (cleaned.length === 12 && cleaned.startsWith('91')) cleaned = cleaned.slice(2);
  else if (cleaned.length === 11 && cleaned.startsWith('0')) cleaned = cleaned.slice(1);
  return cleaned;
}

export default function ContactModal({
  isOpen,
  onClose,
  onSave,
  categories,
  initialContact,
}) {
  const isEdit = Boolean(initialContact);

  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    notes: '',
    category_id: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFieldErrors({});
    setServerError('');
    if (initialContact) {
      setForm({
        name: initialContact.name || '',
        phone: initialContact.phone || '',
        email: initialContact.email || '',
        address: initialContact.address || '',
        notes: initialContact.notes || '',
        category_id: String(initialContact.category_id || ''),
      });
    } else {
      setForm({
        name: '',
        phone: '',
        email: '',
        address: '',
        notes: '',
        category_id: categories[0]?.category_id ? String(categories[0].category_id) : '',
      });
    }
  }, [isOpen, initialContact, categories]);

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

  const normalizedPhone = normalizePreview(form.phone);
  const showFormatPreview =
    form.phone.trim() &&
    normalizedPhone !== form.phone.trim() &&
    INDIAN_MOBILE_REGEX.test(normalizedPhone);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const validate = () => {
    const errors = {};
    const name = form.name.trim();
    const phone = form.phone.trim();
    const email = form.email.trim();

    if (!name) {
      errors.name = 'Please enter a contact name.';
    } else if (name.length > 100) {
      errors.name = 'Name cannot exceed 100 characters.';
    }

    if (!phone) {
      errors.phone = 'Please enter a mobile number.';
    } else if (phone.length > 15 || !INDIAN_MOBILE_REGEX.test(normalizePreview(phone))) {
      errors.phone =
        'Enter a valid 10-digit Indian mobile starting with 6–9 (e.g. 9876543210 or +91 98765-43210).';
    }

    if (email && (!EMAIL_REGEX.test(email) || email.length > 150)) {
      errors.email = 'Please enter a valid email address or leave this blank.';
    }

    if (form.address.trim().length > 255) {
      errors.address = 'Address cannot exceed 255 characters.';
    }

    if (!form.category_id) {
      errors.category_id = 'Please choose a category.';
    }

    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        notes: form.notes.trim(),
        category_id: Number(form.category_id),
      });
      onClose();
    } catch (err) {
      setServerError(getFriendlyErrorMessage(err, 'Could not save this contact.'));
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (hasError) =>
    `w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
      hasError
        ? 'border-rose-400 focus:ring-rose-500 bg-rose-50/30'
        : 'border-slate-300 focus:ring-indigo-500 focus:border-indigo-500'
    }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
    >
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 id="contact-modal-title" className="text-base sm:text-lg font-bold text-slate-900">
              {isEdit ? 'Edit Contact' : 'Add New Contact'}
            </h2>
            <p className="text-xs text-slate-500">
              Fields marked with <span className="text-rose-600 font-semibold">*</span> are required.
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close contact form"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-5 space-y-3.5 overflow-y-auto">
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm"
            >
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="contact-name"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Full Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="contact-name"
                type="text"
                autoFocus
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="e.g. Aarav Sharma"
                aria-invalid={Boolean(fieldErrors.name)}
                className={inputClass(fieldErrors.name)}
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="contact-category"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Category <span className="text-rose-600">*</span>
              </label>
              <select
                id="contact-category"
                value={form.category_id}
                onChange={(e) => updateField('category_id', e.target.value)}
                aria-invalid={Boolean(fieldErrors.category_id)}
                className={`${inputClass(fieldErrors.category_id)} bg-white`}
              >
                <option value="">Choose a category</option>
                {categories.map((cat) => (
                  <option key={cat.category_id} value={cat.category_id}>
                    {cat.category_name}
                  </option>
                ))}
              </select>
              {fieldErrors.category_id && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.category_id}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="contact-phone"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Mobile Number <span className="text-rose-600">*</span>
              </label>
              <input
                id="contact-phone"
                type="tel"
                maxLength={15}
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="+91 98765-43210"
                aria-invalid={Boolean(fieldErrors.phone)}
                className={inputClass(fieldErrors.phone)}
              />
              {fieldErrors.phone ? (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.phone}</p>
              ) : showFormatPreview ? (
                <p className="mt-1 text-[11px] text-emerald-700">
                  Will be saved cleanly as{' '}
                  <span className="font-mono font-semibold">{normalizedPhone}</span>
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-slate-500">
                  10-digit Indian mobile (+91 or 0 prefix allowed)
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="contact-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Email Address
              </label>
              <input
                id="contact-email"
                type="email"
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder="name@example.com"
                aria-invalid={Boolean(fieldErrors.email)}
                className={inputClass(fieldErrors.email)}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.email}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="contact-address"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Address
            </label>
            <input
              id="contact-address"
              type="text"
              maxLength={255}
              value={form.address}
              onChange={(e) => updateField('address', e.target.value)}
              placeholder="Area, City, State"
              aria-invalid={Boolean(fieldErrors.address)}
              className={inputClass(fieldErrors.address)}
            />
            {fieldErrors.address && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.address}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="contact-notes"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Notes
            </label>
            <textarea
              id="contact-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              placeholder="Relationship, company, or quick reminder..."
              className={inputClass(false)}
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Contact'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

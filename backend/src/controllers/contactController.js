const contactModel = require('../models/contactModel');
const categoryModel = require('../models/categoryModel');
const { parseCsvText, toCsv } = require('../utils/csvHelper');
const {
  EMAIL_REGEX,
  INDIAN_MOBILE_REGEX,
  normalizePhoneForCheck,
  createHttpError,
  validateContactPayload,
} = require('../middleware/validateRequest');

const ALLOWED_SORTS = new Set(['name_asc', 'name_desc', 'newest', 'oldest', 'updated']);
const ALLOWED_MISSING = new Set(['email', 'address', 'notes']);
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function resolveDateRange(rangePreset, customFrom, customTo) {
  if (customFrom || customTo) {
    return {
      from: DATE_REGEX.test(customFrom || '') ? customFrom : null,
      to: DATE_REGEX.test(customTo || '') ? customTo : null,
    };
  }
  if (!rangePreset) return { from: null, to: null };

  const now = new Date();
  const toStr = now.toISOString().slice(0, 10);
  const start = new Date(now);

  if (rangePreset === 'today') {
    return { from: toStr, to: toStr };
  }
  if (rangePreset === 'week') {
    start.setDate(start.getDate() - 6);
    return { from: start.toISOString().slice(0, 10), to: toStr };
  }
  if (rangePreset === 'month') {
    start.setDate(start.getDate() - 29);
    return { from: start.toISOString().slice(0, 10), to: toStr };
  }
  return { from: null, to: null };
}

async function listContacts(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const offset = (page - 1) * limit;

    const keyword = typeof req.query.keyword === 'string' ? req.query.keyword.trim() : null;
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : null;
    if (req.query.categoryId && (!Number.isInteger(categoryId) || categoryId <= 0)) {
      throw createHttpError(400, 'Invalid categoryId filter.');
    }

    const rawLetter = typeof req.query.letter === 'string' ? req.query.letter.trim() : '';
    const letter = /^[A-Za-z]$/.test(rawLetter) ? rawLetter.toUpperCase() : null;

    const emailDomain =
      typeof req.query.emailDomain === 'string'
        ? req.query.emailDomain.trim().replace(/^@/, '')
        : null;

    const missing = ALLOWED_MISSING.has(req.query.missing) ? req.query.missing : null;
    const sort = ALLOWED_SORTS.has(req.query.sort) ? req.query.sort : 'name_asc';
    const mode = req.query.mode === 'fulltext' ? 'fulltext' : 'like';
    const dateField = req.query.dateField === 'updated' ? 'updated' : 'created';

    const { from, to } = resolveDateRange(req.query.dateRange, req.query.from, req.query.to);

    const { rows, total } = await contactModel.searchContacts({
      userId: req.user.user_id,
      keyword,
      categoryId,
      letter,
      emailDomain,
      missing,
      from,
      to,
      dateField,
      sort,
      mode,
      limit,
      offset,
    });

    return res.json({
      contacts: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      meta: {
        engine: mode === 'fulltext' && keyword ? 'FULLTEXT_INDEX' : dateField === 'updated' && (from || to) ? 'PARAMETERIZED_SQL' : 'sp_search_contacts',
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getContact(req, res, next) {
  try {
    const contactId = Number(req.params.id);
    if (!Number.isInteger(contactId) || contactId <= 0) {
      throw createHttpError(400, 'Invalid contact ID.');
    }
    const contact = await contactModel.getContactById(req.user.user_id, contactId);
    if (!contact) {
      throw createHttpError(404, 'Contact not found.');
    }
    return res.json({ contact });
  } catch (err) {
    return next(err);
  }
}

async function createContact(req, res, next) {
  try {
    const payload = validateContactPayload(req.body);
    const contact = await contactModel.addContact(req.user.user_id, payload);
    return res.status(201).json({
      message: 'Contact added successfully (normalized via trigger).',
      contact,
    });
  } catch (err) {
    return next(err);
  }
}

async function editContact(req, res, next) {
  try {
    const contactId = Number(req.params.id);
    if (!Number.isInteger(contactId) || contactId <= 0) {
      throw createHttpError(400, 'Invalid contact ID.');
    }
    const payload = validateContactPayload(req.body);
    const updated = await contactModel.updateContact(req.user.user_id, contactId, payload);
    if (!updated) {
      throw createHttpError(404, 'Contact not found.');
    }
    return res.json({
      message: 'Contact updated successfully.',
      contact: updated,
    });
  } catch (err) {
    return next(err);
  }
}

async function removeContact(req, res, next) {
  try {
    const contactId = Number(req.params.id);
    if (!Number.isInteger(contactId) || contactId <= 0) {
      throw createHttpError(400, 'Invalid contact ID.');
    }
    const deleted = await contactModel.deleteContact(req.user.user_id, contactId);
    if (!deleted) {
      throw createHttpError(404, 'Contact not found.');
    }
    return res.json({ message: 'Contact deleted successfully.' });
  } catch (err) {
    return next(err);
  }
}

async function listDuplicates(req, res, next) {
  try {
    const duplicateGroups = await contactModel.getDuplicateGroups(req.user.user_id);
    return res.json({ duplicateGroups });
  } catch (err) {
    return next(err);
  }
}

async function mergeDuplicates(req, res, next) {
  try {
    const keepId = Number(req.body.keepId);
    const removeId = Number(req.body.removeId);

    if (!Number.isInteger(keepId) || keepId <= 0 || !Number.isInteger(removeId) || removeId <= 0) {
      throw createHttpError(400, 'Both keepId and removeId must be valid contact IDs.');
    }
    if (keepId === removeId) {
      throw createHttpError(400, 'Choose two different contacts to merge.');
    }

    const result = await contactModel.mergeContacts(req.user.user_id, keepId, removeId);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
}

async function exportCsv(req, res, next) {
  try {
    const contacts = await contactModel.getAllContactsForExport(req.user.user_id);
    const headers = [
      'contact_id',
      'name',
      'phone',
      'email',
      'address',
      'notes',
      'category_name',
      'created_at',
      'updated_at',
    ];
    const csvContent = toCsv(headers, contacts);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="contacts_export.csv"');
    return res.send(csvContent);
  } catch (err) {
    return next(err);
  }
}

function formatImportRollbackReason(err) {
  if (err.errno === 1062) return 'Duplicate phone number (violates uq_user_phone).';
  if (err.errno === 3819) return 'Failed CHECK constraint (invalid Indian phone or email).';
  if (err.errno === 1452) return 'Invalid category_id (foreign key constraint).';
  return err.sqlMessage || err.message || 'Database rejected row.';
}

async function importCsv(req, res, next) {
  try {
    const csvText = typeof req.body.csvText === 'string' ? req.body.csvText : '';
    const fallbackCategoryId = req.body.defaultCategoryId ? Number(req.body.defaultCategoryId) : null;

    const { headers, rows } = parseCsvText(csvText);
    if (rows.length === 0) {
      throw createHttpError(400, 'CSV file is empty or missing data rows.');
    }
    if (!headers.includes('name') || !headers.includes('phone')) {
      throw createHttpError(400, 'CSV must include at least "name" and "phone" columns.');
    }

    const categories = await categoryModel.getAllCategoriesForUser(req.user.user_id);
    const byName = new Map(categories.map((c) => [c.category_name.toLowerCase(), c.category_id]));
    const byId = new Set(categories.map((c) => c.category_id));
    const othersId = byName.get('others') || categories[0]?.category_id || null;

    const preparedRows = rows.map(({ lineNumber, data }) => {
      const name = (data.name || '').trim();
      const rawPhone = (data.phone || '').trim();
      const email = (data.email || '').trim();
      const address = (data.address || '').trim();
      const notes = (data.notes || '').trim();
      const rawCategory = (data.category_name || data.category || '').trim();
      const rawCategoryId = data.category_id ? Number(data.category_id) : null;

      if (!name || name.length > 100) {
        throw createHttpError(
          400,
          `Import cancelled (0 contacts saved). Line ${lineNumber}: name is required (max 100 chars).`
        );
      }
      if (!rawPhone || rawPhone.length > 15 || !INDIAN_MOBILE_REGEX.test(normalizePhoneForCheck(rawPhone))) {
        throw createHttpError(
          400,
          `Import cancelled (0 contacts saved). Line ${lineNumber} (${name}): invalid Indian mobile "${rawPhone}".`
        );
      }
      if (email && (!EMAIL_REGEX.test(email) || email.length > 150)) {
        throw createHttpError(
          400,
          `Import cancelled (0 contacts saved). Line ${lineNumber} (${name}): invalid email "${email}".`
        );
      }

      let resolvedCategoryId = null;
      if (rawCategoryId && byId.has(rawCategoryId)) {
        resolvedCategoryId = rawCategoryId;
      } else if (rawCategory) {
        resolvedCategoryId = byName.get(rawCategory.toLowerCase()) || null;
        if (!resolvedCategoryId) {
          throw createHttpError(
            400,
            `Import cancelled (0 contacts saved). Line ${lineNumber} (${name}): unknown category "${rawCategory}".`
          );
        }
      } else if (fallbackCategoryId && byId.has(fallbackCategoryId)) {
        resolvedCategoryId = fallbackCategoryId;
      } else {
        resolvedCategoryId = othersId;
      }

      if (!resolvedCategoryId) {
        throw createHttpError(400, `Line ${lineNumber}: no valid category available.`);
      }

      return {
        lineNumber,
        name,
        phone: rawPhone,
        email: email || null,
        address: address || null,
        notes: notes || null,
        category_id: resolvedCategoryId,
      };
    });

    try {
      const result = await contactModel.bulkImportContacts(req.user.user_id, preparedRows);
      return res.status(201).json({
        message: `Transaction committed: ${result.insertedCount} contacts imported successfully.`,
        insertedCount: result.insertedCount,
      });
    } catch (txErr) {
      const lineInfo = txErr.csvLine ? `Line ${txErr.csvLine} (${txErr.csvName}): ` : '';
      return res.status(409).json({
        message: `Transaction ROLLED BACK (0 contacts saved). ${lineInfo}${formatImportRollbackReason(txErr)}`,
      });
    }
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listContacts,
  getContact,
  createContact,
  editContact,
  removeContact,
  listDuplicates,
  mergeDuplicates,
  exportCsv,
  importCsv,
};

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const INDIAN_MOBILE_REGEX = /^[6-9][0-9]{9}$/;

function normalizePhoneForCheck(rawPhone) {
  if (typeof rawPhone !== 'string') return '';
  let cleaned = rawPhone.trim().replace(/[\s\-+]/g, '');
  if (cleaned.length === 12 && cleaned.startsWith('91')) {
    cleaned = cleaned.slice(2);
  } else if (cleaned.length === 11 && cleaned.startsWith('0')) {
    cleaned = cleaned.slice(1);
  }
  return cleaned;
}

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function validateRegisterPayload(body) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!name || name.length < 2 || name.length > 100) {
    throw createHttpError(400, 'Name must be between 2 and 100 characters.');
  }
  if (!EMAIL_REGEX.test(email) || email.length > 150) {
    throw createHttpError(400, 'Please enter a valid email address.');
  }
  if (password.length < 6 || password.length > 72) {
    throw createHttpError(400, 'Password must be between 6 and 72 characters.');
  }
  return { name, email, password };
}

function validateLoginPayload(body) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!EMAIL_REGEX.test(email)) {
    throw createHttpError(400, 'Please enter a valid email address.');
  }
  if (!password) {
    throw createHttpError(400, 'Password is required.');
  }
  return { email, password };
}

function validateContactPayload(body) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const address = typeof body.address === 'string' ? body.address.trim() : '';
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
  const categoryId = Number(body.category_id);

  if (!name || name.length > 100) {
    throw createHttpError(400, 'Contact name is required (max 100 characters).');
  }
  if (!rawPhone || rawPhone.length > 15) {
    throw createHttpError(
      400,
      'Phone number is required (up to 15 chars, e.g. 9876543210 or +91 98765-43210).'
    );
  }
  const normalizedPhone = normalizePhoneForCheck(rawPhone);
  if (!INDIAN_MOBILE_REGEX.test(normalizedPhone)) {
    throw createHttpError(
      400,
      'Phone must normalize to a 10-digit Indian mobile number starting with 6, 7, 8, or 9.'
    );
  }
  if (email && (!EMAIL_REGEX.test(email) || email.length > 150)) {
    throw createHttpError(400, 'Please enter a valid email address.');
  }
  if (address.length > 255) {
    throw createHttpError(400, 'Address cannot exceed 255 characters.');
  }
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    throw createHttpError(400, 'Please select a valid category.');
  }

  return {
    name,
    // Preserve rawPhone (<= 15 chars) so MySQL BEFORE INSERT/UPDATE trigger performs normalization
    phone: rawPhone,
    email: email || null,
    address: address || null,
    notes: notes || null,
    category_id: categoryId,
  };
}

function validateCategoryPayload(body) {
  const categoryName =
    typeof body.category_name === 'string' ? body.category_name.trim() : '';
  if (!categoryName || categoryName.length > 50) {
    throw createHttpError(400, 'Category name is required (max 50 characters).');
  }
  return { category_name: categoryName };
}

module.exports = {
  EMAIL_REGEX,
  INDIAN_MOBILE_REGEX,
  normalizePhoneForCheck,
  createHttpError,
  validateRegisterPayload,
  validateLoginPayload,
  validateContactPayload,
  validateCategoryPayload,
};

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const statusFromErr = err.statusCode || err.status;
  if (statusFromErr) {
    return res.status(statusFromErr).json({ message: err.message });
  }

  // MySQL error mapping for clear user-facing and viva-ready feedback
  if (err.errno === 1062) {
    const msg = err.sqlMessage || '';
    if (msg.includes('uq_user_email')) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    if (msg.includes('uq_user_phone')) {
      return res.status(409).json({ message: 'You already have a contact with this phone number.' });
    }
    if (msg.includes('uq_category_name')) {
      return res.status(409).json({ message: 'A category with this name already exists.' });
    }
    return res.status(409).json({ message: 'Duplicate value violates a unique constraint.' });
  }

  if (err.errno === 3819) {
    const msg = err.sqlMessage || '';
    if (msg.includes('chk_contact_phone')) {
      return res.status(400).json({
        message: 'Phone number must be a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
      });
    }
    if (msg.includes('chk_contact_email') || msg.includes('chk_user_email')) {
      return res.status(400).json({ message: 'Please provide a valid email address.' });
    }
    return res.status(400).json({ message: 'Input failed a database CHECK constraint.' });
  }

  if (err.errno === 1451) {
    return res.status(409).json({
      message: 'Cannot delete category: contacts are still assigned to it.',
    });
  }

  if (err.errno === 1452) {
    return res.status(400).json({
      message: 'Referenced category or user does not exist.',
    });
  }

  if (err.sqlState === '45000') {
    return res.status(409).json({
      message: err.sqlMessage || 'Database trigger/procedure rejected the operation.',
    });
  }

  console.error('Unhandled error:', err);
  return res.status(500).json({ message: 'Internal server error.' });
}

module.exports = errorHandler;

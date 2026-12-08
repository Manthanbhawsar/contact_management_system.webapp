const { pool } = require('../config/db');

async function getDashboard(req, res, next) {
  try {
    const [resultSets] = await pool.query('CALL sp_dashboard(?)', [req.user.user_id]);

    const rawSummary = resultSets[0]?.[0] || {
      total_contacts: 0,
      added_last_7_days: 0,
      without_email: 0,
      categories_used: 0,
    };

    const summary = {
      total_contacts: Number(rawSummary.total_contacts) || 0,
      added_last_7_days: Number(rawSummary.added_last_7_days) || 0,
      without_email: Number(rawSummary.without_email) || 0,
      categories_used: Number(rawSummary.categories_used) || 0,
    };

    const byCategory = (resultSets[1] || []).map((row) => ({
      category_name: row.category_name,
      total_contacts: Number(row.total_contacts) || 0,
    }));

    const byMonth = (resultSets[2] || []).map((row) => ({
      month_year: row.month_year,
      contacts_added: Number(row.contacts_added) || 0,
    }));

    const rawTop = resultSets[3]?.[0] || null;
    const topCategory = rawTop
      ? {
          category_name: rawTop.category_name,
          top_category_count: Number(rawTop.top_category_count) || 0,
        }
      : null;

    return res.json({
      summary,
      byCategory,
      byMonth,
      topCategory,
    });
  } catch (err) {
    return next(err);
  }
}

async function getExplainComparison(req, res, next) {
  try {
    const rawLetter = typeof req.query.letter === 'string' ? req.query.letter.trim() : 'S';
    const letter = /^[A-Za-z]$/.test(rawLetter) ? rawLetter.toUpperCase() : 'S';
    const prefix = `${letter}%`;

    const [withoutIndexExplain] = await pool.query(
      `EXPLAIN SELECT contact_id, name, phone
       FROM Contact IGNORE INDEX (idx_contact_user_name, idx_contact_user_created, idx_contact_email, uq_user_phone)
       WHERE user_id = ? AND name LIKE ?`,
      [req.user.user_id, prefix]
    );

    const [withIndexExplain] = await pool.query(
      `EXPLAIN SELECT contact_id, name, phone
       FROM Contact
       WHERE user_id = ? AND name LIKE ?`,
      [req.user.user_id, prefix]
    );

    const [matchedContacts] = await pool.query(
      `SELECT contact_id, name, phone, email
       FROM Contact
       WHERE user_id = ? AND name LIKE ?
       ORDER BY name ASC`,
      [req.user.user_id, prefix]
    );

    return res.json({
      letter,
      withoutIndex: withoutIndexExplain,
      withIndex: withIndexExplain,
      matchedCount: matchedContacts.length,
    });
  } catch (err) {
    return next(err);
  }
}

async function getViewsPreview(req, res, next) {
  try {
    const userId = req.user.user_id;

    const [contactDetails] = await pool.query(
      `SELECT contact_id, name, phone, email, category_name, owner_name, created_at
       FROM v_contact_details
       WHERE user_id = ?
       ORDER BY contact_id DESC
       LIMIT 10`,
      [userId]
    );

    const [categoryStats] = await pool.query(
      `SELECT category_id, category_name, total_contacts, last_added
       FROM v_category_stats
       WHERE user_id = ?
       ORDER BY total_contacts DESC`,
      [userId]
    );

    const [monthlyAdditions] = await pool.query(
      `SELECT month_year, contacts_added
       FROM v_monthly_additions
       WHERE user_id = ?
       ORDER BY month_year ASC`,
      [userId]
    );

    const [duplicateEmails] = await pool.query(
      `SELECT email, duplicate_count, contact_ids, names
       FROM v_duplicate_emails
       WHERE user_id = ?`,
      [userId]
    );

    return res.json({
      v_contact_details: contactDetails,
      v_category_stats: categoryStats,
      v_monthly_additions: monthlyAdditions,
      v_duplicate_emails: duplicateEmails,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDashboard,
  getExplainComparison,
  getViewsPreview,
};

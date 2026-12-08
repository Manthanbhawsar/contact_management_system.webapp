const { pool } = require('../config/db');

const SORT_SQL = {
  name_asc: 'c.name ASC',
  name_desc: 'c.name DESC, c.name ASC',
  newest: 'c.created_at DESC, c.name ASC',
  oldest: 'c.created_at ASC, c.name ASC',
  updated: 'c.updated_at DESC, c.name ASC',
};

async function searchContacts({
  userId,
  keyword = null,
  categoryId = null,
  letter = null,
  emailDomain = null,
  missing = null,
  from = null,
  to = null,
  dateField = 'created',
  sort = 'name_asc',
  mode = 'like',
  limit = 10,
  offset = 0,
}) {
  const useFulltext = mode === 'fulltext' && keyword && keyword.trim().length > 0;
  const useUpdatedDate = dateField === 'updated' && (from || to);

  // Primary DBMS path: call the stored procedure sp_search_contacts
  if (!useFulltext && !useUpdatedDate) {
    const [resultSets] = await pool.query(
      'CALL sp_search_contacts(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        userId,
        keyword || null,
        categoryId || null,
        letter || null,
        emailDomain || null,
        missing || null,
        from || null,
        to || null,
        sort || 'name_asc',
        limit,
        offset,
      ]
    );
    const rows = resultSets[0] || [];
    const total = rows.length > 0 ? Number(rows[0].total_rows) : 0;
    return { rows, total };
  }

  // Secondary path: FULLTEXT index search or updated_at date filtering (still parameterized)
  const whereClauses = ['c.user_id = ?'];
  const params = [userId];

  let selectScore = '';
  if (useFulltext) {
    selectScore = ', MATCH(c.name, c.address, c.notes) AGAINST (? IN NATURAL LANGUAGE MODE) AS relevance_score';
    params.unshift(keyword.trim()); // belongs to SELECT expression before WHERE
    whereClauses.push('MATCH(c.name, c.address, c.notes) AGAINST (? IN NATURAL LANGUAGE MODE)');
    params.push(keyword.trim());
  } else if (keyword) {
    whereClauses.push(
      '(c.name LIKE CONCAT("%", ?, "%") OR c.phone LIKE CONCAT("%", ?, "%") OR c.email LIKE CONCAT("%", ?, "%") OR c.address LIKE CONCAT("%", ?, "%"))'
    );
    params.push(keyword, keyword, keyword, keyword);
  }

  if (categoryId) {
    whereClauses.push('c.category_id = ?');
    params.push(categoryId);
  }
  if (letter) {
    whereClauses.push('c.name LIKE CONCAT(?, "%")');
    params.push(letter);
  }
  if (emailDomain) {
    whereClauses.push('c.email LIKE CONCAT("%@", ?)');
    params.push(emailDomain);
  }
  if (missing === 'email') {
    whereClauses.push('c.email IS NULL');
  } else if (missing === 'address') {
    whereClauses.push('c.address IS NULL');
  } else if (missing === 'notes') {
    whereClauses.push('c.notes IS NULL');
  }

  const targetDateColumn = dateField === 'updated' ? 'c.updated_at' : 'c.created_at';
  if (from) {
    whereClauses.push(`${targetDateColumn} >= ?`);
    params.push(from);
  }
  if (to) {
    whereClauses.push(`${targetDateColumn} < DATE_ADD(?, INTERVAL 1 DAY)`);
    params.push(to);
  }

  const orderBy = useFulltext
    ? 'relevance_score DESC, c.name ASC'
    : SORT_SQL[sort] || SORT_SQL.name_asc;

  const sql = `
    SELECT c.contact_id, c.name, c.phone, c.email, c.address, c.notes,
           c.created_at, c.updated_at, cat.category_id, cat.category_name,
           COUNT(*) OVER () AS total_rows
           ${selectScore}
    FROM Contact c
    JOIN Category cat ON cat.category_id = c.category_id
    WHERE ${whereClauses.join(' AND ')}
    ORDER BY ${orderBy}
    LIMIT ? OFFSET ?
  `;
  params.push(limit, offset);

  const [rows] = await pool.query(sql, params);
  const total = rows.length > 0 ? Number(rows[0].total_rows) : 0;
  return { rows, total };
}

async function getContactById(userId, contactId) {
  const [rows] = await pool.query(
    `SELECT contact_id, name, phone, email, address, notes,
            created_at, updated_at, category_id, category_name,
            user_id, owner_name
     FROM v_contact_details
     WHERE user_id = ? AND contact_id = ?
     LIMIT 1`,
    [userId, contactId]
  );
  return rows[0] || null;
}

async function addContact(userId, contactData) {
  const [resultSets] = await pool.query(
    'CALL sp_add_contact(?, ?, ?, ?, ?, ?, ?)',
    [
      userId,
      contactData.name,
      contactData.phone,
      contactData.email,
      contactData.address,
      contactData.notes,
      contactData.category_id,
    ]
  );
  const newId = resultSets[0][0].new_contact_id;
  return getContactById(userId, newId);
}

async function updateContact(userId, contactId, contactData) {
  const [result] = await pool.query(
    `UPDATE Contact
     SET name = ?,
         phone = ?,
         email = NULLIF(?, ''),
         address = NULLIF(?, ''),
         notes = NULLIF(?, ''),
         category_id = ?
     WHERE contact_id = ? AND user_id = ?`,
    [
      contactData.name,
      contactData.phone,
      contactData.email || '',
      contactData.address || '',
      contactData.notes || '',
      contactData.category_id,
      contactId,
      userId,
    ]
  );
  if (result.affectedRows === 0) return null;
  return getContactById(userId, contactId);
}

async function deleteContact(userId, contactId) {
  const [result] = await pool.query(
    'DELETE FROM Contact WHERE contact_id = ? AND user_id = ?',
    [contactId, userId]
  );
  return result.affectedRows > 0;
}

async function getDuplicateGroups(userId) {
  const [groups] = await pool.query(
    `SELECT user_id, email, duplicate_count, contact_ids, names
     FROM v_duplicate_emails
     WHERE user_id = ?
     ORDER BY duplicate_count DESC, email ASC`,
    [userId]
  );

  if (groups.length === 0) return [];

  const allIds = [];
  groups.forEach((g) => {
    String(g.contact_ids)
      .split(',')
      .map((id) => Number(id.trim()))
      .filter((id) => Number.isInteger(id) && id > 0)
      .forEach((id) => allIds.push(id));
  });

  if (allIds.length === 0) return [];

  const placeholders = allIds.map(() => '?').join(', ');
  const [contacts] = await pool.query(
    `SELECT contact_id, name, phone, email, address, notes,
            created_at, updated_at, category_id, category_name
     FROM v_contact_details
     WHERE user_id = ? AND contact_id IN (${placeholders})
     ORDER BY contact_id ASC`,
    [userId, ...allIds]
  );

  const byId = new Map(contacts.map((c) => [c.contact_id, c]));

  return groups.map((g) => ({
    email: g.email,
    duplicate_count: g.duplicate_count,
    contacts: String(g.contact_ids)
      .split(',')
      .map((id) => byId.get(Number(id.trim())))
      .filter(Boolean),
  }));
}

async function mergeContacts(userId, keepId, removeId) {
  const [resultSets] = await pool.query('CALL sp_merge_contacts(?, ?, ?)', [
    userId,
    keepId,
    removeId,
  ]);
  const keptContact = await getContactById(userId, keepId);
  return {
    message: resultSets[0]?.[0]?.message || 'Contacts merged successfully',
    contact: keptContact,
  };
}

async function getAllContactsForExport(userId) {
  const [rows] = await pool.query(
    `SELECT contact_id, name, phone, email, address, notes, category_name, created_at, updated_at
     FROM v_contact_details
     WHERE user_id = ?
     ORDER BY name ASC`,
    [userId]
  );
  return rows;
}

async function bulkImportContacts(userId, preparedRows) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let insertedCount = 0;
    for (const row of preparedRows) {
      try {
        await conn.query(
          `INSERT INTO Contact (name, phone, email, address, notes, user_id, category_id)
           VALUES (?, ?, NULLIF(?, ''), NULLIF(?, ''), NULLIF(?, ''), ?, ?)`,
          [
            row.name,
            row.phone,
            row.email || '',
            row.address || '',
            row.notes || '',
            userId,
            row.category_id,
          ]
        );
        insertedCount += 1;
      } catch (rowErr) {
        // Attach the exact CSV line number before rolling back the entire transaction
        rowErr.csvLine = row.lineNumber;
        rowErr.csvName = row.name;
        throw rowErr;
      }
    }

    await conn.commit();
    return { insertedCount };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  searchContacts,
  getContactById,
  addContact,
  updateContact,
  deleteContact,
  getDuplicateGroups,
  mergeContacts,
  getAllContactsForExport,
  bulkImportContacts,
};

const { pool } = require('../config/db');

async function getAllCategoriesForUser(userId) {
  const [rows] = await pool.query(
    `SELECT cat.category_id,
            cat.category_name,
            COUNT(c.contact_id) AS contact_count
     FROM Category cat
     LEFT JOIN Contact c
       ON c.category_id = cat.category_id
      AND c.user_id = ?
     GROUP BY cat.category_id, cat.category_name
     ORDER BY cat.category_id ASC`,
    [userId]
  );
  return rows;
}

async function findById(categoryId) {
  const [rows] = await pool.query(
    'SELECT category_id, category_name FROM Category WHERE category_id = ? LIMIT 1',
    [categoryId]
  );
  return rows[0] || null;
}

async function createCategory(categoryName) {
  const [result] = await pool.query(
    'INSERT INTO Category (category_name) VALUES (?)',
    [categoryName]
  );
  return findById(result.insertId);
}

async function updateCategory(categoryId, categoryName) {
  const [result] = await pool.query(
    'UPDATE Category SET category_name = ? WHERE category_id = ?',
    [categoryName, categoryId]
  );
  if (result.affectedRows === 0) return null;
  return findById(categoryId);
}

async function deleteCategory(categoryId) {
  // Triggers trg_category_before_delete & FK ON DELETE RESTRICT if contacts exist
  const [result] = await pool.query(
    'DELETE FROM Category WHERE category_id = ?',
    [categoryId]
  );
  return result.affectedRows > 0;
}

module.exports = {
  getAllCategoriesForUser,
  findById,
  createCategory,
  updateCategory,
  deleteCategory,
};

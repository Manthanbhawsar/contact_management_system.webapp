const { pool } = require('../config/db');

async function findByEmail(email) {
  const [rows] = await pool.query(
    'SELECT user_id, name, email, password, created_at FROM `User` WHERE email = ? LIMIT 1',
    [email]
  );
  return rows[0] || null;
}

async function findById(userId) {
  const [rows] = await pool.query(
    'SELECT user_id, name, email, created_at FROM `User` WHERE user_id = ? LIMIT 1',
    [userId]
  );
  return rows[0] || null;
}

async function createUser({ name, email, passwordHash }) {
  const [result] = await pool.query(
    'INSERT INTO `User` (name, email, password) VALUES (?, ?, ?)',
    [name, email, passwordHash]
  );
  return findById(result.insertId);
}

module.exports = {
  findByEmail,
  findById,
  createUser,
};

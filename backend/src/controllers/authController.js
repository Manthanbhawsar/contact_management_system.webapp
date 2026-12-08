const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const userModel = require('../models/userModel');
const {
  createHttpError,
  validateRegisterPayload,
  validateLoginPayload,
} = require('../middleware/validateRequest');

const BCRYPT_ROUNDS = 10;

function signToken(user) {
  return jwt.sign(
    { user_id: user.user_id, name: user.name, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

async function register(req, res, next) {
  try {
    const { name, email, password } = validateRegisterPayload(req.body);
    const existing = await userModel.findByEmail(email);
    if (existing) {
      throw createHttpError(409, 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await userModel.createUser({ name, email, passwordHash });
    const token = signToken(user);

    return res.status(201).json({
      message: 'Registration successful.',
      token,
      user,
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = validateLoginPayload(req.body);
    const userRecord = await userModel.findByEmail(email);
    if (!userRecord) {
      throw createHttpError(401, 'Invalid email or password.');
    }

    const isMatch = await bcrypt.compare(password, userRecord.password);
    if (!isMatch) {
      throw createHttpError(401, 'Invalid email or password.');
    }

    const user = {
      user_id: userRecord.user_id,
      name: userRecord.name,
      email: userRecord.email,
      created_at: userRecord.created_at,
    };
    const token = signToken(user);

    return res.json({
      message: 'Login successful.',
      token,
      user,
    });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res, next) {
  try {
    const user = await userModel.findById(req.user.user_id);
    if (!user) {
      throw createHttpError(404, 'User not found.');
    }
    return res.json({ user });
  } catch (err) {
    return next(err);
  }
}

module.exports = { register, login, me };

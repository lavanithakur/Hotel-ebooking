import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { getSql } from '../config/db.js';

function createValidationError(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

function serializeRow(row, includePassword = false) {
  if (!row) return null;
  const user = {
    _id: row.id,
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
  if (includePassword) {
    user.passwordHash = row.password_hash;
  }
  return user;
}

function validateUserInput({ name, email, password, role }) {
  const trimmedName = String(name || '').trim();
  if (trimmedName.length < 2 || trimmedName.length > 80) {
    throw createValidationError('Name must be between 2 and 80 characters');
  }

  const normalizedEmail = String(email || '').toLowerCase().trim();
  if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
    throw createValidationError('Please enter a valid email address');
  }

  const rawPassword = String(password || '');
  if (rawPassword.length < 6) {
    throw createValidationError('Password must be at least 6 characters');
  }

  const normalizedRole = String(role || 'customer').toLowerCase().trim();
  if (!['customer', 'admin'].includes(normalizedRole)) {
    throw createValidationError('Account role must be customer or admin');
  }

  return {
    name: trimmedName,
    email: normalizedEmail,
    password: rawPassword,
    role: normalizedRole
  };
}

export async function comparePassword(candidatePassword, passwordHash) {
  return bcrypt.compare(String(candidatePassword || ''), String(passwordHash || ''));
}

const User = {
  async findById(id) {
    if (!id) return null;
    const sql = getSql();
    const rows = await sql`
      SELECT id, name, email, role, created_at, updated_at
      FROM users
      WHERE id = ${String(id)}
      LIMIT 1
    `;
    return serializeRow(rows[0]);
  },

  async findByEmail(email, { includePassword = false } = {}) {
    if (!email) return null;
    const normalized = String(email).toLowerCase().trim();
    const sql = getSql();
    const rows = await sql`
      SELECT id, name, email, password_hash, role, created_at, updated_at
      FROM users
      WHERE email = ${normalized}
      LIMIT 1
    `;
    return serializeRow(rows[0], includePassword);
  },

  async create(input) {
    const data = validateUserInput(input);
    const id = crypto.randomUUID();
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(data.password, salt);

    const sql = getSql();
    const rows = await sql`
      INSERT INTO users (id, name, email, password_hash, role)
      VALUES (${id}, ${data.name}, ${data.email}, ${passwordHash}, ${data.role})
      RETURNING id, name, email, role, created_at, updated_at
    `;
    return serializeRow(rows[0]);
  },

  async insertMany(items) {
    const created = [];
    for (const item of items) {
      created.push(await User.create(item));
    }
    return created;
  },

  async deleteAll() {
    const sql = getSql();
    await sql`DELETE FROM users`;
  }
};

export default User;

import jwt from 'jsonwebtoken';
import User, { comparePassword } from '../models/User.js';

function signToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
}

function serializeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt
  };
}

export async function register(req, res, next) {
  try {
    const { name, email, password, role = 'customer' } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    const normalizedRole = String(role).toLowerCase().trim();
    if (!['customer', 'admin'].includes(normalizedRole)) {
      return res.status(400).json({ message: 'Account role must be customer or admin' });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const existing = await User.findByEmail(normalizedEmail);
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password,
      role: normalizedRole
    });

    const token = signToken(user._id);
    return res.status(201).json({
      token,
      user: serializeUser(user)
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findByEmail(normalizedEmail, { includePassword: true });

    if (!user || !(await comparePassword(password, user.passwordHash))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = signToken(user._id);
    return res.json({
      token,
      user: serializeUser(user)
    });
  } catch (error) {
    next(error);
  }
}

export async function getMe(req, res) {
  return res.json({ user: serializeUser(req.user) });
}

const express = require('express');
const bcrypt = require('bcrypt');
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', 'uploads'));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `avatar-${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    const extOk = allowed.test(path.extname(file.originalname).toLowerCase());
    const mimeOk = allowed.test(file.mimetype);
    if (extOk && mimeOk) {
      cb(null, true);
    } else {
      cb(new Error('Дозволені лише зображення (jpeg, jpg, png, gif, webp)'));
    }
  },
});

// POST /api/auth/register
router.post('/register', upload.single('avatar'), async (req, res) => {
  try {
    const { login, email, password, displayName } = req.body;

    if (!login || !email || !password || !displayName) {
      return res.status(400).json({ error: 'Всі поля обов\'язкові для заповнення.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Пароль повинен містити щонайменше 6 символів.' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Невірний формат електронної пошти.' });
    }

    const [existingUsers] = await pool.query(
      'SELECT id FROM users WHERE login = ? OR email = ?',
      [login, email]
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({ error: 'Користувач з таким логіном або email вже існує.' });
    }

    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    const avatarPath = req.file ? `/uploads/${req.file.filename}` : null;

    const [result] = await pool.query(
      'INSERT INTO users (login, email, password_hash, display_name, avatar_path) VALUES (?, ?, ?, ?, ?)',
      [login, email, passwordHash, displayName, avatarPath]
    );

    req.session.userId = result.insertId;
    req.session.login = login;

    res.status(201).json({
      message: 'Реєстрація успішна!',
      user: {
        id: result.insertId,
        login,
        email,
        displayName,
        avatarPath,
      },
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Помилка сервера при реєстрації.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { login, password } = req.body;

    if (!login || !password) {
      return res.status(400).json({ error: 'Логін та пароль обов\'язкові.' });
    }

    const [users] = await pool.query(
      'SELECT * FROM users WHERE login = ? OR email = ?',
      [login, login]
    );

    if (users.length === 0) {
      return res.status(401).json({ error: 'Невірний логін або пароль.' });
    }

    const user = users[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      return res.status(401).json({ error: 'Невірний логін або пароль.' });
    }

    req.session.userId = user.id;
    req.session.login = user.login;

    res.json({
      message: 'Вхід успішний!',
      user: {
        id: user.id,
        login: user.login,
        email: user.email,
        displayName: user.display_name,
        avatarPath: user.avatar_path,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Помилка сервера при вході.' });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Помилка при виході.' });
    }
    res.clearCookie('connect.sid');
    res.json({ message: 'Ви успішно вийшли.' });
  });
});

// GET /api/auth/me
router.get('/me', async (req, res) => {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: 'Не авторизовано.' });
  }

  try {
    const [users] = await pool.query(
      'SELECT id, login, email, display_name, avatar_path, created_at FROM users WHERE id = ?',
      [req.session.userId]
    );

    if (users.length === 0) {
      return res.status(404).json({ error: 'Користувача не знайдено.' });
    }

    const user = users[0];
    res.json({
      user: {
        id: user.id,
        login: user.login,
        email: user.email,
        displayName: user.display_name,
        avatarPath: user.avatar_path,
        createdAt: user.created_at,
      },
    });
  } catch (err) {
    console.error('Get user error:', err);
    res.status(500).json({ error: 'Помилка сервера.' });
  }
});

module.exports = router;

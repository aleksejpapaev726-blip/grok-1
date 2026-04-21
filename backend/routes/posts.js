const express = require('express');
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', 'uploads'));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `post-${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    const extOk = allowed.test(path.extname(file.originalname).toLowerCase());
    const mimeOk = allowed.test(file.mimetype);
    if (extOk && mimeOk) {
      cb(null, true);
    } else {
      cb(new Error('Дозволені лише зображення'));
    }
  },
});

// GET /api/posts — feed
router.get('/', authMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const [posts] = await pool.query(
      `SELECT p.id, p.content, p.image_path, p.created_at,
              u.id AS user_id, u.login, u.display_name, u.avatar_path,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS likes_count,
              (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments_count,
              (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) AS is_liked
       FROM posts p
       JOIN users u ON p.user_id = u.id
       ORDER BY p.created_at DESC
       LIMIT ? OFFSET ?`,
      [req.session.userId, limit, offset]
    );

    const [countResult] = await pool.query('SELECT COUNT(*) AS total FROM posts');
    const total = countResult[0].total;

    res.json({
      posts: posts.map((p) => ({
        id: p.id,
        content: p.content,
        imagePath: p.image_path,
        createdAt: p.created_at,
        author: {
          id: p.user_id,
          login: p.login,
          displayName: p.display_name,
          avatarPath: p.avatar_path,
        },
        likesCount: p.likes_count,
        commentsCount: p.comments_count,
        isLiked: p.is_liked > 0,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error('Get posts error:', err);
    res.status(500).json({ error: 'Помилка при завантаженні стрічки.' });
  }
});

// POST /api/posts — create post
router.post('/', authMiddleware, upload.single('image'), async (req, res) => {
  try {
    const { content } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ error: 'Текст публікації не може бути порожнім.' });
    }

    const imagePath = req.file ? `/uploads/${req.file.filename}` : null;

    const [result] = await pool.query(
      'INSERT INTO posts (user_id, content, image_path) VALUES (?, ?, ?)',
      [req.session.userId, content.trim(), imagePath]
    );

    const [newPost] = await pool.query(
      `SELECT p.id, p.content, p.image_path, p.created_at,
              u.id AS user_id, u.login, u.display_name, u.avatar_path
       FROM posts p JOIN users u ON p.user_id = u.id
       WHERE p.id = ?`,
      [result.insertId]
    );

    const p = newPost[0];
    res.status(201).json({
      message: 'Публікацію створено!',
      post: {
        id: p.id,
        content: p.content,
        imagePath: p.image_path,
        createdAt: p.created_at,
        author: {
          id: p.user_id,
          login: p.login,
          displayName: p.display_name,
          avatarPath: p.avatar_path,
        },
        likesCount: 0,
        commentsCount: 0,
        isLiked: false,
      },
    });
  } catch (err) {
    console.error('Create post error:', err);
    res.status(500).json({ error: 'Помилка при створенні публікації.' });
  }
});

// POST /api/posts/:id/like — toggle like
router.post('/:id/like', authMiddleware, async (req, res) => {
  try {
    const postId = req.params.id;
    const userId = req.session.userId;

    const [existing] = await pool.query(
      'SELECT id FROM likes WHERE user_id = ? AND post_id = ?',
      [userId, postId]
    );

    if (existing.length > 0) {
      await pool.query('DELETE FROM likes WHERE user_id = ? AND post_id = ?', [userId, postId]);
      const [countResult] = await pool.query('SELECT COUNT(*) AS cnt FROM likes WHERE post_id = ?', [postId]);
      res.json({ liked: false, likesCount: countResult[0].cnt });
    } else {
      await pool.query('INSERT INTO likes (user_id, post_id) VALUES (?, ?)', [userId, postId]);
      const [countResult] = await pool.query('SELECT COUNT(*) AS cnt FROM likes WHERE post_id = ?', [postId]);
      res.json({ liked: true, likesCount: countResult[0].cnt });
    }
  } catch (err) {
    console.error('Like error:', err);
    res.status(500).json({ error: 'Помилка при обробці вподобання.' });
  }
});

// GET /api/posts/:id/comments — get comments
router.get('/:id/comments', authMiddleware, async (req, res) => {
  try {
    const postId = req.params.id;
    const [comments] = await pool.query(
      `SELECT c.id, c.content, c.created_at,
              u.id AS user_id, u.login, u.display_name, u.avatar_path
       FROM comments c JOIN users u ON c.user_id = u.id
       WHERE c.post_id = ?
       ORDER BY c.created_at ASC`,
      [postId]
    );

    res.json({
      comments: comments.map((c) => ({
        id: c.id,
        content: c.content,
        createdAt: c.created_at,
        author: {
          id: c.user_id,
          login: c.login,
          displayName: c.display_name,
          avatarPath: c.avatar_path,
        },
      })),
    });
  } catch (err) {
    console.error('Get comments error:', err);
    res.status(500).json({ error: 'Помилка при завантаженні коментарів.' });
  }
});

// POST /api/posts/:id/comments — add comment
router.post('/:id/comments', authMiddleware, async (req, res) => {
  try {
    const postId = req.params.id;
    const { content } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ error: 'Коментар не може бути порожнім.' });
    }

    const [result] = await pool.query(
      'INSERT INTO comments (user_id, post_id, content) VALUES (?, ?, ?)',
      [req.session.userId, postId, content.trim()]
    );

    const [newComment] = await pool.query(
      `SELECT c.id, c.content, c.created_at,
              u.id AS user_id, u.login, u.display_name, u.avatar_path
       FROM comments c JOIN users u ON c.user_id = u.id
       WHERE c.id = ?`,
      [result.insertId]
    );

    const c = newComment[0];
    res.status(201).json({
      comment: {
        id: c.id,
        content: c.content,
        createdAt: c.created_at,
        author: {
          id: c.user_id,
          login: c.login,
          displayName: c.display_name,
          avatarPath: c.avatar_path,
        },
      },
    });
  } catch (err) {
    console.error('Add comment error:', err);
    res.status(500).json({ error: 'Помилка при додаванні коментаря.' });
  }
});

// DELETE /api/posts/:id — delete post
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const postId = req.params.id;
    const userId = req.session.userId;

    const [post] = await pool.query('SELECT user_id FROM posts WHERE id = ?', [postId]);
    if (post.length === 0) {
      return res.status(404).json({ error: 'Публікацію не знайдено.' });
    }
    if (post[0].user_id !== userId) {
      return res.status(403).json({ error: 'Ви можете видаляти лише свої публікації.' });
    }

    await pool.query('DELETE FROM posts WHERE id = ?', [postId]);
    res.json({ message: 'Публікацію видалено.' });
  } catch (err) {
    console.error('Delete post error:', err);
    res.status(500).json({ error: 'Помилка при видаленні публікації.' });
  }
});

module.exports = router;

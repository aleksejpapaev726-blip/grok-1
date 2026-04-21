const redisClient = require('../config/redis');

const authMiddleware = async (req, res, next) => {
  const sessionId = req.sessionID;

  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: 'Не авторизовано. Будь ласка, увійдіть.' });
  }

  try {
    const sessionKey = `sess:${sessionId}`;
    const sessionData = await redisClient.get(sessionKey);

    if (!sessionData) {
      return res.status(401).json({ error: 'Сесія закінчилася. Будь ласка, увійдіть знову.' });
    }

    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    return res.status(500).json({ error: 'Помилка сервера при перевірці авторизації.' });
  }
};

module.exports = authMiddleware;

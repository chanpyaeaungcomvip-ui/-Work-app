const express = require('express');
const { register, login, me, updateProfile, guestLogin, heartbeat } = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');

const router = express.Router();

const authWindow = rateLimit({ windowMs: 15 * 60 * 1000, max: 25, prefix: 'auth' });
const guestWindow = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, prefix: 'guest' });

router.post('/register', authWindow, register);
router.post('/login', authWindow, login);
router.post('/guest', guestWindow, guestLogin);
router.get('/me', authenticate, me);
router.post('/heartbeat', authenticate, heartbeat);
router.put('/profile', authenticate, updateProfile);

module.exports = router;

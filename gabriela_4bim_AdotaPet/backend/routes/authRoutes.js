const express = require('express');
const authController = require('../database/controller/authController');
const { requireAdmin } = require('../auth');

const router = express.Router();

router.post('/login', authController.login);
router.get('/me', requireAdmin, authController.currentUser);
router.post('/logout', authController.logout);

module.exports = router;

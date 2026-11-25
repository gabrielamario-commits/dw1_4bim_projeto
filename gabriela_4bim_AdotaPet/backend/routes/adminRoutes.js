const express = require('express');
const adminController = require('../database/controller/adminController');
const { requireAdmin } = require('../auth');

const router = express.Router();

router.get('/dashboard', requireAdmin, adminController.dashboard);
router.patch('/solicitacoes/:id', requireAdmin, require('../database/controller/adoptionController').atualizarStatus);

module.exports = router;

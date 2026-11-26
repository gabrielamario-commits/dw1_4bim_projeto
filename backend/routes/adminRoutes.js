const express = require('express');
const adminController = require('../database/controller/adminController');
const adminAnimalController = require('../database/controller/adminAnimalController');
const { requireAdmin } = require('../auth');

const router = express.Router();

router.get('/dashboard', requireAdmin, adminController.dashboard);
router.post('/animais', requireAdmin, adminAnimalController.criar);
router.delete('/animais/:id', requireAdmin, adminAnimalController.excluir);
router.patch('/solicitacoes/:id', requireAdmin, require('../database/controller/adoptionController').atualizarStatus);

module.exports = router;


const express = require('express');
const router = express.Router();

const animalController = require('../database/controller/animalController');

router.get('/categoria/:id', animalController.listarPorCategoria);
router.get('/', animalController.listar);

module.exports = router;

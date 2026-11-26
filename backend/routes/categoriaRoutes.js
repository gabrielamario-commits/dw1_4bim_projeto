
const express = require('express');
const router = express.Router();

const categoriaController = require('../database/controller/categoriaController');

router.get('/', categoriaController.listar);

module.exports = router;


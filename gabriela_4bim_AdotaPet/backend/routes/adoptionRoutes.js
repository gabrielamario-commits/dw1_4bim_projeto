const express = require('express');
const adoptionController = require('../database/controller/adoptionController');

const router = express.Router();

router.post('/', adoptionController.criar);

module.exports = router;

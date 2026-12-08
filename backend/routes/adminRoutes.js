const express = require('express');
const adminController = require('../database/controller/adminController');
const adminAnimalController = require('../database/controller/adminAnimalController');
const { requireAdmin } = require('../auth');

const router = express.Router();
const parseAnimalImage = express.raw({
    type: ['image/jpeg', 'image/png', 'image/webp'],
    limit: '5mb'
});

function parseImagemDoAnimal(request, response, next) {
    parseAnimalImage(request, response, (error) => {
        if (error?.status === 413) {
            response.status(413).json({ erro: 'A imagem deve ter no máximo 5 MB.' });
            return;
        }
        if (error?.status === 400) {
            response.status(400).json({ erro: 'Não foi possível ler a imagem enviada.' });
            return;
        }
        if (error) {
            next(error);
            return;
        }
        next();
    });
}

router.get('/dashboard', requireAdmin, adminController.dashboard);
router.post('/animais', requireAdmin, parseImagemDoAnimal, adminAnimalController.criar);
router.delete('/animais/:id', requireAdmin, adminAnimalController.excluir);
router.patch('/solicitacoes/:id', requireAdmin, require('../database/controller/adoptionController').atualizarStatus);

module.exports = router;

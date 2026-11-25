
const pool = require('../config/database');

async function listar(req, res) {
    try {
        const resultado = await pool.query(`
            SELECT *
            FROM categorias
            ORDER BY id
        `);

        res.json(resultado.rows);
    } catch (erro) {
        console.error('Erro ao buscar categorias:', erro);

        res.status(500).json({
            erro: 'Erro ao buscar categorias.'
        });
    }
}

module.exports = { listar };

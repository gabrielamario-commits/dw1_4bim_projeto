
const pool = require('../config/database');

async function listar(req, res) {
    try {
        const resultado = await pool.query(`
            SELECT
                a.id,
                a.nome,
                a.idade,
                a.imagem_url,
                c.nome AS categoria
            FROM animais a
            INNER JOIN categorias c
                ON a.categoria_id = c.id
            ORDER BY a.id
        `);

        res.json(resultado.rows);
    } catch (erro) {
        console.error('Erro ao buscar animais:', erro);

        res.status(500).json({
            erro: 'Erro ao buscar animais.'
        });
    }
}

async function listarPorCategoria(req, res) {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            erro: 'ID de categoria inválido.'
        });
    }

    try {
        const resultado = await pool.query(`
            SELECT
                a.id,
                a.nome,
                a.idade,
                a.imagem_url,
                c.nome AS categoria
            FROM animais a
            INNER JOIN categorias c
                ON a.categoria_id = c.id
            WHERE a.categoria_id = $1
            ORDER BY a.nome
        `, [id]);

        res.json(resultado.rows);
    } catch (erro) {
        console.error('Erro ao buscar animais por categoria:', erro);

        res.status(500).json({
            erro: 'Erro ao buscar animais.'
        });
    }
}

module.exports = {
    listar,
    listarPorCategoria
};

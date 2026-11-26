const pool = require('../../database');

async function criar(request, response) {
    const body = request.body || {};
    const nome = typeof body.nome === 'string' ? body.nome.trim() : '';
    const idade = typeof body.idade === 'string' ? body.idade.trim() : '';
    const imagemUrl = typeof body.imagem_url === 'string' ? body.imagem_url.trim() : '';
    const categoriaId = Number(body.categoria_id);

    if (nome.length < 1 || nome.length > 100) {
        response.status(400).json({ erro: 'Informe o nome do animal (até 100 caracteres).' });
        return;
    }
    if (idade.length < 1 || idade.length > 50) {
        response.status(400).json({ erro: 'Informe a idade do animal (até 50 caracteres).' });
        return;
    }
    if (imagemUrl.length < 1 || imagemUrl.length > 2048) {
        response.status(400).json({ erro: 'Informe o caminho ou URL da imagem (até 2048 caracteres).' });
        return;
    }
    if (!Number.isSafeInteger(categoriaId) || categoriaId <= 0) {
        response.status(400).json({ erro: 'Selecione uma categoria válida.' });
        return;
    }

    try {
        const result = await pool.query(`
            INSERT INTO animais (nome, idade, imagem_url, categoria_id)
            SELECT $1, $2, $3, c.id
            FROM categorias c
            WHERE c.id = $4
            RETURNING id, nome, idade, imagem_url, categoria_id
        `, [nome, idade, imagemUrl, categoriaId]);

        if (!result.rowCount) {
            response.status(400).json({ erro: 'A categoria selecionada não foi encontrada.' });
            return;
        }

        response.status(201).json({ animal: result.rows[0] });
    } catch (error) {
        console.error('Erro ao cadastrar animal:', error);
        response.status(500).json({ erro: 'Não foi possível cadastrar o animal.' });
    }
}

async function excluir(request, response) {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        response.status(400).json({ erro: 'ID de animal inválido.' });
        return;
    }

    try {
        const result = await pool.query(
            'DELETE FROM animais WHERE id = $1 RETURNING id',
            [id]
        );

        if (!result.rowCount) {
            response.status(404).json({ erro: 'Animal não encontrado.' });
            return;
        }

        response.json({ animal: result.rows[0] });
    } catch (error) {
        if (error.code === '23503') {
            response.status(409).json({
                erro: 'Este animal possui solicitações de adoção e não pode ser excluído.'
            });
            return;
        }

        console.error('Erro ao excluir animal:', error);
        response.status(500).json({ erro: 'Não foi possível excluir o animal.' });
    }
}

module.exports = { criar, excluir };

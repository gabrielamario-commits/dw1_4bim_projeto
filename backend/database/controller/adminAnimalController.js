const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const pool = require('../../database');

const uploadDirectory = path.resolve(__dirname, '../../../frontend/imagens/animais');
const supportedImages = {
    'image/jpeg': {
        extension: 'jpg',
        matches: (image) => image.length >= 3
            && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff
    },
    'image/png': {
        extension: 'png',
        matches: (image) => image.length >= 8
            && image.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    },
    'image/webp': {
        extension: 'webp',
        matches: (image) => image.length >= 12
            && image.toString('ascii', 0, 4) === 'RIFF'
            && image.toString('ascii', 8, 12) === 'WEBP'
    }
};

async function removerImagem(caminhoImagem) {
    if (!caminhoImagem) return;
    try {
        await fs.unlink(caminhoImagem);
    } catch (error) {
        if (error.code !== 'ENOENT') {
            console.error('Erro ao remover imagem de animal não cadastrada:', error);
        }
    }
}

async function criar(request, response) {
    const isImageUpload = Buffer.isBuffer(request.body);
    const body = isImageUpload ? request.query : (request.body || {});
    const nome = typeof body.nome === 'string' ? body.nome.trim() : '';
    const idade = typeof body.idade === 'string' ? body.idade.trim() : '';
    let imagemUrl = typeof body.imagem_url === 'string' ? body.imagem_url.trim() : '';
    const categoriaId = Number(body.categoria_id);
    let caminhoImagem;

    if (nome.length < 1 || nome.length > 100) {
        response.status(400).json({ erro: 'Informe o nome do animal (até 100 caracteres).' });
        return;
    }
    if (idade.length < 1 || idade.length > 50) {
        response.status(400).json({ erro: 'Informe a idade do animal (até 50 caracteres).' });
        return;
    }
    if (isImageUpload) {
        const contentType = request.get('content-type')?.split(';')[0].trim().toLowerCase();
        const imageType = supportedImages[contentType];
        if (!imageType || !imageType.matches(request.body)) {
            response.status(400).json({ erro: 'Envie uma imagem JPG, PNG ou WEBP válida.' });
            return;
        }

        const filename = `${randomUUID()}.${imageType.extension}`;
        imagemUrl = `imagens/animais/${filename}`;
        caminhoImagem = path.join(uploadDirectory, filename);
    } else if (request.is('application/json') !== 'application/json') {
        response.status(415).json({ erro: 'Envie uma imagem JPG, PNG ou WEBP.' });
        return;
    }

    if (!isImageUpload && (imagemUrl.length < 1 || imagemUrl.length > 2048)) {
        response.status(400).json({ erro: 'Informe o caminho ou URL da imagem (até 2048 caracteres).' });
        return;
    }
    if (!Number.isSafeInteger(categoriaId) || categoriaId <= 0) {
        response.status(400).json({ erro: 'Selecione uma categoria válida.' });
        return;
    }

    try {
        if (caminhoImagem) {
            await fs.mkdir(uploadDirectory, { recursive: true });
            await fs.writeFile(caminhoImagem, request.body, { flag: 'wx' });
        }

        const result = await pool.query(`
            INSERT INTO animais (nome, idade, imagem_url, categoria_id)
            SELECT $1, $2, $3, c.id
            FROM categorias c
            WHERE c.id = $4
            RETURNING id, nome, idade, imagem_url, categoria_id
        `, [nome, idade, imagemUrl, categoriaId]);

        if (!result.rowCount) {
            await removerImagem(caminhoImagem);
            response.status(400).json({ erro: 'A categoria selecionada não foi encontrada.' });
            return;
        }

        response.status(201).json({ animal: result.rows[0] });
    } catch (error) {
        await removerImagem(caminhoImagem);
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

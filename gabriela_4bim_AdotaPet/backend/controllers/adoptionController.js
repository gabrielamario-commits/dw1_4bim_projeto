const pool = require('../config/database');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const allowedStatuses = new Set(['pendente', 'aprovada', 'recusada']);

function isValidVisitDate(value) {
    if (typeof value !== 'string' || !datePattern.test(value)) return false;

    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year
        || date.getUTCMonth() !== month - 1
        || date.getUTCDate() !== day) {
        return false;
    }

    const today = new Date();
    const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return date.getTime() >= todayUtc;
}

async function criar(request, response) {
    const body = request.body || {};
    const nome = typeof body.nome === 'string' ? body.nome.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const animalId = Number(body.animal_id);

    if (!Number.isInteger(animalId) || animalId <= 0) {
        response.status(400).json({ erro: 'Selecione um animal válido.' });
        return;
    }
    if (nome.length < 2 || nome.length > 120) {
        response.status(400).json({ erro: 'Informe seu nome (de 2 a 120 caracteres).' });
        return;
    }
    if (email.length > 254 || !emailPattern.test(email)) {
        response.status(400).json({ erro: 'Informe um e-mail válido.' });
        return;
    }
    if (!isValidVisitDate(body.data_visita)) {
        response.status(400).json({ erro: 'Escolha uma data válida para a visita.' });
        return;
    }
    if (body.termo_aceito !== true) {
        response.status(400).json({ erro: 'É necessário aceitar os termos de adoção responsável.' });
        return;
    }

    try {
        const result = await pool.query(`
            INSERT INTO solicitacoes_adocao
                (animal_id, nome_candidato, email_candidato, data_visita, termo_aceito)
            SELECT a.id, $2, $3, $4, TRUE
            FROM animais a
            WHERE a.id = $1
            RETURNING id, status, criado_em
        `, [animalId, nome, email, body.data_visita]);

        if (!result.rowCount) {
            response.status(404).json({ erro: 'O animal selecionado não foi encontrado.' });
            return;
        }

        response.status(201).json({
            mensagem: 'Solicitação de adoção enviada com sucesso.',
            solicitacao: result.rows[0]
        });
    } catch (error) {
        console.error('Erro ao salvar solicitação de adoção:', error);
        response.status(500).json({
            erro: 'Não foi possível salvar a solicitação. Tente novamente mais tarde.'
        });
    }
}

async function atualizarStatus(request, response) {
    const id = Number(request.params.id);
    const status = request.body?.status;

    if (!Number.isSafeInteger(id) || id <= 0) {
        response.status(400).json({ erro: 'ID de solicitação inválido.' });
        return;
    }
    if (!allowedStatuses.has(status)) {
        response.status(400).json({ erro: 'Status de solicitação inválido.' });
        return;
    }

    try {
        const result = await pool.query(`
            UPDATE solicitacoes_adocao
            SET status = $2
            WHERE id = $1
            RETURNING id, status
        `, [id, status]);

        if (!result.rowCount) {
            response.status(404).json({ erro: 'Solicitação não encontrada.' });
            return;
        }

        response.json({ solicitacao: result.rows[0] });
    } catch (error) {
        console.error('Erro ao atualizar solicitação de adoção:', error);
        response.status(500).json({
            erro: 'Não foi possível atualizar a solicitação.'
        });
    }
}

module.exports = { atualizarStatus, criar };

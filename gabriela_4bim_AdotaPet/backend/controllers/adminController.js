const pool = require('../config/database');

async function dashboard(request, response) {
    try {
        const [animals, categories, requests] = await Promise.all([
            pool.query(`
                SELECT a.id, a.nome, a.idade, a.imagem_url, c.nome AS categoria
                FROM animais a
                INNER JOIN categorias c ON c.id = a.categoria_id
                ORDER BY a.id
            `),
            pool.query('SELECT id, nome FROM categorias ORDER BY id'),
            pool.query(`
                SELECT
                    s.id,
                    s.nome_candidato,
                    s.email_candidato,
                    s.data_visita,
                    s.status,
                    s.criado_em,
                    a.nome AS animal
                FROM solicitacoes_adocao s
                INNER JOIN animais a ON a.id = s.animal_id
                ORDER BY s.criado_em DESC
            `)
        ]);

        response.setHeader('Cache-Control', 'no-store');
        response.json({
            admin: { email: request.admin.email },
            animais: animals.rows,
            categorias: categories.rows,
            solicitacoes: requests.rows
        });
    } catch (error) {
        console.error('Erro ao carregar painel administrativo:', error);
        response.status(500).json({
            erro: 'Não foi possível carregar os dados administrativos.'
        });
    }
}

module.exports = { dashboard };

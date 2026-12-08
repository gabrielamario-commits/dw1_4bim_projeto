const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const pool = require('../database');

process.env.ADMIN_EMAIL = 'admin@adotapet.local';
process.env.ADMIN_PASSWORD = 'senha-segura-de-teste';
process.env.SESSION_SECRET = 'chave-de-teste-com-mais-de-32-caracteres';

const app = require('../app');

let server;
let baseUrl;

before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    server.closeAllConnections();
    await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    });
});

test('admin session requires valid credentials and protects the dashboard', async () => {
    const deniedDashboard = await fetch(`${baseUrl}/api/admin/dashboard`);
    assert.equal(deniedDashboard.status, 401);

    const invalidLogin = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: process.env.ADMIN_EMAIL,
            password: 'senha-incorreta'
        })
    });
    assert.equal(invalidLogin.status, 401);

    const login = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: process.env.ADMIN_EMAIL,
            password: process.env.ADMIN_PASSWORD
        })
    });
    assert.equal(login.status, 200);
    assert.match(login.headers.get('set-cookie'), /HttpOnly/);
    assert.match(login.headers.get('set-cookie'), /SameSite=Strict/);
    const cookie = login.headers.get('set-cookie').split(';', 1)[0];

    const currentUser = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: cookie }
    });
    assert.equal(currentUser.status, 200);
    assert.deepEqual(await currentUser.json(), {
        email: process.env.ADMIN_EMAIL,
        role: 'admin'
    });

    const logout = await fetch(`${baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: { Cookie: cookie }
    });
    assert.equal(logout.status, 204);
    assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);

    const revokedSession = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: cookie }
    });
    assert.equal(revokedSession.status, 401);

    const deniedRequestUpdate = await fetch(`${baseUrl}/api/admin/solicitacoes/1`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'aprovada' })
    });
    assert.equal(deniedRequestUpdate.status, 401);

    const deniedAnimalCreation = await fetch(`${baseUrl}/api/admin/animais`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
    });
    assert.equal(deniedAnimalCreation.status, 401);

    const deniedAnimalDeletion = await fetch(`${baseUrl}/api/admin/animais/1`, {
        method: 'DELETE'
    });
    assert.equal(deniedAnimalDeletion.status, 401);

    const validLogin = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: process.env.ADMIN_EMAIL,
            password: process.env.ADMIN_PASSWORD
        })
    });
    const adminCookie = validLogin.headers.get('set-cookie').split(';', 1)[0];
    const invalidAnimalCreation = await fetch(`${baseUrl}/api/admin/animais`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Cookie: adminCookie
        },
        body: JSON.stringify({ nome: '', idade: '', imagem_url: '', categoria_id: 0 })
    });
    assert.equal(invalidAnimalCreation.status, 400);

    const originalQuery = pool.query;

    try {
        pool.query = async (query, parameters) => {
            if (query.includes('INSERT INTO animais')) {
                if (parameters[2].startsWith('imagens/animais/')) {
                    return {
                        rowCount: 1,
                        rows: [{
                            id: 92,
                            nome: parameters[0],
                            idade: parameters[1],
                            imagem_url: parameters[2],
                            categoria_id: parameters[3]
                        }]
                    };
                }
                assert.deepEqual(parameters, ['Bidu', '3 anos', 'imagens/bidu.jpg', 2]);
                return {
                    rowCount: 1,
                    rows: [{
                        id: 90,
                        nome: 'Bidu',
                        idade: '3 anos',
                        imagem_url: 'imagens/bidu.jpg',
                        categoria_id: 2
                    }]
                };
            }
            if (query.includes('DELETE FROM animais')) {
                if (parameters[0] === 91) {
                    throw Object.assign(new Error('Animal has adoption requests'), { code: '23503' });
                }
                assert.deepEqual(parameters, [90]);
                return { rowCount: 1, rows: [{ id: 90 }] };
            }
            if (query.includes('INSERT INTO solicitacoes_adocao')) {
                assert.deepEqual(parameters.slice(0, 3), [2, 'Maria Silva', 'maria@example.com']);
                return {
                    rowCount: 1,
                    rows: [{ id: 42, status: 'pendente', criado_em: '2026-10-17T12:00:00.000Z' }]
                };
            }
            if (query.includes('UPDATE solicitacoes_adocao')) {
                return { rowCount: 1, rows: [{ id: 42, status: parameters[1] }] };
            }
            if (query.includes('FROM solicitacoes_adocao s')) {
                return {
                    rowCount: 1,
                    rows: [{
                        id: 42,
                        nome_candidato: 'Maria Silva',
                        email_candidato: 'maria@example.com',
                        data_visita: '2026-10-18',
                        status: 'pendente',
                        criado_em: '2026-10-17T12:00:00.000Z',
                        animal: 'Pipoca'
                    }]
                };
            }
            if (query.includes('FROM animais a')) {
                return { rowCount: 1, rows: [{ id: 2, nome: 'Pipoca', idade: '1 ano', imagem_url: 'imagens/pipoca.jpg' }] };
            }
            if (query.includes('FROM categorias')) {
                return { rowCount: 1, rows: [{ id: 2, nome: 'Cachorro' }] };
            }
            throw new Error(`Unexpected database query: ${query}`);
        };

        const invalidAdoption = await fetch(`${baseUrl}/api/solicitacoes-adocao`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ animal_id: 2, nome: 'M', email: 'invalid', termo_aceito: false })
        });
        assert.equal(invalidAdoption.status, 400);

        const visitDate = new Date();
        visitDate.setDate(visitDate.getDate() + 1);
        const adoption = await fetch(`${baseUrl}/api/solicitacoes-adocao`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                animal_id: 2,
                nome: 'Maria Silva',
                email: 'Maria@example.com',
                data_visita: visitDate.toISOString().slice(0, 10),
                termo_aceito: true
            })
        });
        assert.equal(adoption.status, 201);
        assert.equal((await adoption.json()).solicitacao.id, 42);

        const dashboard = await fetch(`${baseUrl}/api/admin/dashboard`, {
            headers: { Cookie: adminCookie }
        });
        assert.equal(dashboard.status, 200);
        const dashboardData = await dashboard.json();
        assert.equal(dashboardData.solicitacoes.length, 1);
        assert.equal(dashboardData.solicitacoes[0].animal, 'Pipoca');

        const createdAnimal = await fetch(`${baseUrl}/api/admin/animais`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Cookie: adminCookie
            },
            body: JSON.stringify({
                nome: 'Bidu',
                idade: '3 anos',
                imagem_url: 'imagens/bidu.jpg',
                categoria_id: 2
            })
        });
        assert.equal(createdAnimal.status, 201);
        assert.equal((await createdAnimal.json()).animal.id, 90);

        const pngImage = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
        const uploadedAnimal = await fetch(`${baseUrl}/api/admin/animais?${new URLSearchParams({
            nome: 'Lili',
            idade: '2 anos',
            categoria_id: '2'
        })}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'image/png',
                Cookie: adminCookie
            },
            body: pngImage
        });
        assert.equal(uploadedAnimal.status, 201);
        const uploadedAnimalData = (await uploadedAnimal.json()).animal;
        assert.match(uploadedAnimalData.imagem_url, /^imagens\/animais\/[a-f0-9-]+\.png$/);
        const uploadedImagePath = path.resolve(__dirname, '../../frontend', uploadedAnimalData.imagem_url);
        try {
            assert.deepEqual(await fs.readFile(uploadedImagePath), pngImage);
        } finally {
            await fs.unlink(uploadedImagePath);
        }

        const deletedAnimal = await fetch(`${baseUrl}/api/admin/animais/90`, {
            method: 'DELETE',
            headers: { Cookie: adminCookie }
        });
        assert.equal(deletedAnimal.status, 200);
        assert.equal((await deletedAnimal.json()).animal.id, 90);

        const animalWithRequests = await fetch(`${baseUrl}/api/admin/animais/91`, {
            method: 'DELETE',
            headers: { Cookie: adminCookie }
        });
        assert.equal(animalWithRequests.status, 409);
        assert.match((await animalWithRequests.json()).erro, /solicitações de adoção/);

        const updatedRequest = await fetch(`${baseUrl}/api/admin/solicitacoes/42`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                Cookie: adminCookie
            },
            body: JSON.stringify({ status: 'aprovada' })
        });
        assert.equal(updatedRequest.status, 200);
        assert.deepEqual((await updatedRequest.json()).solicitacao, { id: 42, status: 'aprovada' });
    } finally {
        pool.query = originalQuery;
    }

    for (let attempt = 0; attempt < 5; attempt += 1) {
        const failedLogin = await fetch(`${baseUrl}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: process.env.ADMIN_EMAIL,
                password: 'senha-incorreta'
            })
        });
        assert.equal(failedLogin.status, 401);
    }

    const rateLimitedLogin = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: process.env.ADMIN_EMAIL,
            password: 'senha-incorreta'
        })
    });
    assert.equal(rateLimitedLogin.status, 429);
    assert.ok(Number(rateLimitedLogin.headers.get('retry-after')) > 0);
});

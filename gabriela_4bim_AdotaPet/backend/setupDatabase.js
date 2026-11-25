const fs = require('fs');
const path = require('path');
const pool = require('./database');

async function setupDatabase() {
    try {
        pool.assertConfigured();
        const schema = fs.readFileSync(
            path.join(__dirname, 'database', 'schema.sql'),
            'utf8'
        );
        await pool.query(schema);
        console.log('Estrutura e dados iniciais do PostgreSQL configurados.');
    } catch (error) {
        console.error('Não foi possível configurar o banco PostgreSQL.');
        console.error(error.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

setupDatabase();

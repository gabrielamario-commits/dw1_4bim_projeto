
const path = require('path');
require('dotenv').config({
    path: path.join(__dirname, '.env')
});

const app = require('./app');
const port = process.env.PORT || 3001;

if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD
    || process.env.ADMIN_PASSWORD.length < 12
    || !process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    console.warn('Autenticação administrativa desativada: configure ADMIN_EMAIL, ADMIN_PASSWORD (mínimo de 12 caracteres) e SESSION_SECRET (mínimo de 32 caracteres) no backend/.env.');
}

app.listen(port, '0.0.0.0', () => {
    console.log(`Servidor rodando na porta ${port}`);
    console.log(`GET http://localhost:${port}/api/categorias`);
    console.log(`GET http://localhost:${port}/api/animais`);
    console.log(`GET http://localhost:${port}/api/animais/categoria/1`);
});

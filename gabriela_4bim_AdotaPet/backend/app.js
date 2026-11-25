const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const frontendOrigin = process.env.FRONTEND_ORIGIN?.replace(/\/$/, '');

app.use(cors({
    origin(origin, callback) {
        if (!origin || origin === frontendOrigin) {
            callback(null, true);
            return;
        }

        const isLocalDevelopmentOrigin = process.env.NODE_ENV !== 'production'
            && /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(origin);
        callback(null, isLocalDevelopmentOrigin);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type']
}));

app.use(express.json({ limit: '10kb' }));

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/solicitacoes-adocao', require('./routes/adoptionRoutes'));
app.use('/api/categorias', require('./routes/categoriaRoutes'));
app.use('/api/animais', require('./routes/animalRoutes'));

const frontendPath = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendPath));

app.get('/', (request, response) => {
    response.sendFile(path.join(frontendPath, 'index.html'));
});

module.exports = app;

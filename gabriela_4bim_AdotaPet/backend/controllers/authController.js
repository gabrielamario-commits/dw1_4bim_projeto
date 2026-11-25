const {
    checkCredentials,
    createSession,
    destroySession,
    getAuthConfiguration,
    serializeSessionCookie
} = require('../middlewares/auth');

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_FAILURES = 5;
const MAX_TRACKED_IPS = 1000;
const loginFailures = new Map();

function secureCookie() {
    return process.env.NODE_ENV === 'production';
}

function getLoginWaitSeconds(ip, now = Date.now()) {
    const attempt = loginFailures.get(ip);
    if (!attempt) return 0;
    if (attempt.blockedUntil > now) {
        return Math.ceil((attempt.blockedUntil - now) / 1000);
    }
    if (now - attempt.windowStartedAt >= LOGIN_WINDOW_MS || attempt.blockedUntil) {
        loginFailures.delete(ip);
        return 0;
    }
    return 0;
}

function recordLoginFailure(ip, now = Date.now()) {
    let attempt = loginFailures.get(ip);
    if (!attempt || now - attempt.windowStartedAt >= LOGIN_WINDOW_MS) {
        if (!attempt && loginFailures.size >= MAX_TRACKED_IPS) {
            const oldestIp = loginFailures.keys().next().value;
            if (oldestIp) loginFailures.delete(oldestIp);
        }
        attempt = { count: 0, windowStartedAt: now, blockedUntil: 0 };
    }

    attempt.count += 1;
    if (attempt.count >= MAX_LOGIN_FAILURES) {
        attempt.blockedUntil = now + LOGIN_WINDOW_MS;
    }
    loginFailures.set(ip, attempt);
}

function login(request, response) {
    response.setHeader('Cache-Control', 'no-store');

    if (!getAuthConfiguration()) {
        response.status(503).json({
            erro: 'O acesso administrativo ainda não foi configurado no servidor.'
        });
        return;
    }

    const clientIp = request.ip || request.socket.remoteAddress || 'unknown';
    const waitSeconds = getLoginWaitSeconds(clientIp);
    if (waitSeconds) {
        response.setHeader('Retry-After', String(waitSeconds));
        response.status(429).json({
            erro: 'Muitas tentativas de acesso. Aguarde alguns minutos e tente novamente.'
        });
        return;
    }

    const { email, password } = request.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') {
        response.status(400).json({ erro: 'Informe e-mail e senha.' });
        return;
    }

    const user = checkCredentials(email, password);
    if (!user) {
        recordLoginFailure(clientIp);
        response.status(401).json({ erro: 'E-mail ou senha incorretos.' });
        return;
    }

    loginFailures.delete(clientIp);
    response.setHeader('Set-Cookie', serializeSessionCookie(createSession(user), {
        secure: secureCookie()
    }));
    response.status(200).json({ email: user.email });
}

function currentUser(request, response) {
    response.setHeader('Cache-Control', 'no-store');
    response.json({ email: request.admin.email, role: request.admin.role });
}

function logout(request, response) {
    destroySession(request);
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Set-Cookie', serializeSessionCookie('', {
        secure: secureCookie(),
        clear: true
    }));
    response.status(204).end();
}

module.exports = { currentUser, login, logout };

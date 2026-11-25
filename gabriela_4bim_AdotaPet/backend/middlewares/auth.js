const crypto = require('crypto');

const SESSION_COOKIE = 'adotapet_admin';
const SESSION_DURATION_SECONDS = 8 * 60 * 60;
const activeSessions = new Map();

function getAuthConfiguration() {
    const { ADMIN_EMAIL, ADMIN_PASSWORD, SESSION_SECRET } = process.env;
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12
        || !SESSION_SECRET || SESSION_SECRET.length < 32) {
        return null;
    }

    return {
        email: ADMIN_EMAIL.trim().toLowerCase(),
        password: ADMIN_PASSWORD,
        secret: SESSION_SECRET
    };
}

function safeEqual(first, second) {
    const firstBuffer = Buffer.from(first);
    const secondBuffer = Buffer.from(second);
    return firstBuffer.length === secondBuffer.length
        && crypto.timingSafeEqual(firstBuffer, secondBuffer);
}

function checkCredentials(email, password) {
    const configuration = getAuthConfiguration();
    if (!configuration) return null;

    const emailMatches = safeEqual(
        String(email || '').trim().toLowerCase(),
        configuration.email
    );
    const passwordMatches = safeEqual(
        String(password || ''),
        configuration.password
    );

    return emailMatches && passwordMatches
        ? { email: configuration.email, role: 'admin' }
        : null;
}

function createSession(user) {
    const configuration = getAuthConfiguration();
    if (!configuration) throw new Error('Autenticação administrativa não configurada.');

    const payload = Buffer.from(JSON.stringify({
        id: crypto.randomBytes(32).toString('base64url'),
        email: user.email,
        role: user.role,
        expiresAt: Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS
    })).toString('base64url');
    const signature = crypto
        .createHmac('sha256', configuration.secret)
        .update(payload)
        .digest('base64url');

    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    for (const [id, activeSession] of activeSessions) {
        if (activeSession.expiresAt <= now) activeSessions.delete(id);
    }
    activeSessions.set(session.id, {
        email: session.email,
        role: session.role,
        expiresAt: session.expiresAt
    });

    return `${payload}.${signature}`;
}

function readCookie(request, name) {
    const cookieHeader = request.headers.cookie || '';
    for (const cookie of cookieHeader.split(';')) {
        const separator = cookie.indexOf('=');
        if (separator < 0 || cookie.slice(0, separator).trim() !== name) continue;
        return cookie.slice(separator + 1).trim();
    }
    return '';
}

function verifySession(request) {
    const configuration = getAuthConfiguration();
    const token = readCookie(request, SESSION_COOKIE);
    if (!configuration || !token) return null;

    const [payload, signature, extraPart] = token.split('.');
    if (!payload || !signature || extraPart) return null;

    const expectedSignature = crypto
        .createHmac('sha256', configuration.secret)
        .update(payload)
        .digest('base64url');
    if (!safeEqual(signature, expectedSignature)) return null;

    try {
        const user = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        if (user.role !== 'admin'
            || user.email !== configuration.email
            || typeof user.id !== 'string'
            || !Number.isInteger(user.expiresAt)
            || user.expiresAt <= Math.floor(Date.now() / 1000)) {
            return null;
        }
        const session = activeSessions.get(user.id);
        if (!session
            || session.email !== user.email
            || session.expiresAt !== user.expiresAt) {
            return null;
        }
        return { email: user.email, role: user.role };
    } catch (error) {
        if (error instanceof SyntaxError) return null;
        throw error;
    }
}

function destroySession(request) {
    const configuration = getAuthConfiguration();
    const token = readCookie(request, SESSION_COOKIE);
    if (!configuration || !token) return;

    const [payload, signature, extraPart] = token.split('.');
    if (!payload || !signature || extraPart) return;

    const expectedSignature = crypto
        .createHmac('sha256', configuration.secret)
        .update(payload)
        .digest('base64url');
    if (!safeEqual(signature, expectedSignature)) return;

    try {
        const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        if (typeof session.id === 'string') activeSessions.delete(session.id);
    } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
    }
}

function serializeSessionCookie(value, { secure = false, clear = false } = {}) {
    const attributes = [
        `${SESSION_COOKIE}=${value}`,
        'Path=/api',
        'HttpOnly',
        'SameSite=Strict',
        `Max-Age=${clear ? 0 : SESSION_DURATION_SECONDS}`
    ];
    if (secure) attributes.push('Secure');
    return attributes.join('; ');
}

function requireAdmin(request, response, next) {
    const user = verifySession(request);
    if (!user) {
        response.status(401).json({ erro: 'Acesso restrito à administração.' });
        return;
    }

    request.admin = user;
    next();
}

module.exports = {
    SESSION_COOKIE,
    checkCredentials,
    createSession,
    destroySession,
    getAuthConfiguration,
    requireAdmin,
    serializeSessionCookie,
    verifySession
};

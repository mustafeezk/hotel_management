const jwt = require('jsonwebtoken');

const requireManager = (req, res, next) => {
    const authorization = req.get('authorization') || '';
    const [scheme, token] = authorization.split(' ');

    if (scheme !== 'Bearer' || !token) {
        return res.status(401).json({ message: 'Authentication required' });
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
        if (!payload || typeof payload !== 'object' || !Number.isSafeInteger(payload.manager_id)) {
            return res.status(401).json({ message: 'Invalid or expired session' });
        }
        req.manager = { manager_id: payload.manager_id };
        return next();
    } catch {
        return res.status(401).json({ message: 'Invalid or expired session' });
    }
};

module.exports = { requireManager };

const crypto = require('node:crypto');
const { AppError } = require('./errorMiddleware');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Generates a cryptographically random CSRF token.
 */
function generateCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Synchronizer-token CSRF protection for cookie-authenticated state-changing requests.
 * Checks x-csrf-token header against the token stored in the server-side session.
 */
function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  // Only enforce CSRF when an authenticated session is active
  if (!req.session || !req.session.userId) {
    return next();
  }

  const expectedToken = req.session.csrfToken;
  const providedToken = req.get('x-csrf-token');

  if (!expectedToken || !providedToken || typeof providedToken !== 'string') {
    return next(new AppError('Invalid or missing CSRF token', 403));
  }

  const expectedBuf = Buffer.from(expectedToken, 'utf8');
  const providedBuf = Buffer.from(providedToken, 'utf8');

  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return next(new AppError('Invalid or missing CSRF token', 403));
  }

  return next();
}

module.exports = {
  generateCsrfToken,
  csrfProtection,
};

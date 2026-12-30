const authService = require('../services/authService');
const { AppError } = require('./errorMiddleware');

/**
 * Protects routes that require an authenticated user.
 * Verifies the server-side session and loads the latest safe user record from PostgreSQL.
 */
async function requireAuth(req, res, next) {
  try {
    if (!req.session || !req.session.userId) {
      return next(new AppError('Authentication required', 401));
    }

    const user = await authService.getUserById(req.session.userId);
    if (!user) {
      // User no longer exists; destroy stale session
      req.session.destroy(() => {});
      return next(new AppError('Authentication required', 401));
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Restricts route access to users with the 'admin' role.
 * Must be used after requireAuth.
 */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return next(new AppError('Forbidden: Admin access required', 403));
  }
  return next();
}

module.exports = {
  requireAuth,
  requireAdmin,
};

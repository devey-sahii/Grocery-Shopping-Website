const authService = require('../services/authService');
const { generateCsrfToken } = require('../middleware/csrfMiddleware');

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      return resolve();
    });
  });
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((err) => {
      if (err) return reject(err);
      return resolve();
    });
  });
}

function destroySession(req) {
  return new Promise((resolve, reject) => {
    req.session.destroy((err) => {
      if (err) return reject(err);
      return resolve();
    });
  });
}

function getCookieClearOptions() {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
  };
}

/**
 * POST /api/auth/register
 */
async function register(req, res, next) {
  try {
    const user = await authService.registerUser(req.body);

    // Regenerate session ID to prevent session fixation
    await regenerateSession(req);
    req.session.userId = user.id;
    req.session.csrfToken = generateCsrfToken();
    await saveSession(req);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully',
      user,
      csrfToken: req.session.csrfToken,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/login
 */
async function login(req, res, next) {
  try {
    const user = await authService.loginUser(req.body);

    // Regenerate session ID after authentication to prevent session fixation
    await regenerateSession(req);
    req.session.userId = user.id;
    req.session.csrfToken = generateCsrfToken();
    await saveSession(req);

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully',
      user,
      csrfToken: req.session.csrfToken,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/logout
 */
async function logout(req, res, next) {
  try {
    if (req.session) {
      await destroySession(req);
    }

    res.clearCookie('elora.sid', getCookieClearOptions());

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/auth/me
 */
async function getCurrentUser(req, res, next) {
  try {
    if (!req.session.csrfToken) {
      req.session.csrfToken = generateCsrfToken();
      await saveSession(req);
    }

    return res.status(200).json({
      success: true,
      user: req.user,
      csrfToken: req.session.csrfToken,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/auth/csrf-token
 */
async function getCsrfToken(req, res, next) {
  try {
    if (!req.session.csrfToken) {
      req.session.csrfToken = generateCsrfToken();
      await saveSession(req);
    }

    return res.status(200).json({
      success: true,
      csrfToken: req.session.csrfToken,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
  logout,
  getCurrentUser,
  getCsrfToken,
};

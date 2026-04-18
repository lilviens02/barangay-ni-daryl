const rateLimit = require("express-rate-limit");

const createLimiter = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    message: { message },
    standardHeaders: true,
    legacyHeaders: false
  });

module.exports = {
  loginLimiter: createLimiter(60 * 1000, 30, "Too many login attempts. Try again later."),
  registerLimiter: createLimiter(60 * 60 * 1000, 10, "Too many registrations. Try again later."),
  changePasswordLimiter: createLimiter(15 * 60 * 1000, 5, "Too many password change attempts. Try again later.")
};

const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { ACCOUNT_STATUSES } = require('../config/constants');
const userRepo = require('../repositories/user.repo');
const { AppError } = require('../utils/errors');

async function authenticateJwt(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      throw new AppError(
        401,
        'የመግቢያ ማረጋገጫ ቶከን አልቀረበም። እባክዎ ይግቡ።',
        'Authentication token missing. Please sign in.',
        'UNAUTHORIZED'
      );
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwt.accessSecret);
    } catch {
      throw new AppError(
        401,
        'የመግቢያ ቶከኑ ልክ አይደለም ወይም ጊዜው አልፏል።',
        'Invalid or expired authentication token.',
        'INVALID_TOKEN'
      );
    }

    const user = await userRepo.findById(decoded.sub);
    if (!user) {
      throw new AppError(401, 'ተጠቃሚው አልተገኘም።', 'User account not found.', 'USER_NOT_FOUND');
    }
    if (user.account_status === ACCOUNT_STATUSES.SUSPENDED || user.account_status === ACCOUNT_STATUSES.CLOSED) {
      throw new AppError(
        403,
        'መለያዎ ታግዷል። እባክዎ አስተዳዳሪውን ያግኙ።',
        'Your account is suspended or closed.',
        'ACCOUNT_INACTIVE'
      );
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { authenticateJwt };

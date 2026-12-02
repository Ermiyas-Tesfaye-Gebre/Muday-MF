const { ADMIN_ROLES, ROLES } = require('../config/constants');
const { AppError } = require('../utils/errors');

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(
        new AppError(401, 'እባክዎ መጀመሪያ ይግቡ።', 'Authentication required.', 'UNAUTHORIZED')
      );
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          403,
          'ይህንን ተግባር ለማከናወን የአስተዳዳሪነት ፈቃድ የለዎትም።',
          'You do not have permission to perform this action.',
          'FORBIDDEN_ROLE'
        )
      );
    }
    return next();
  };
}

const requireAdmin = requireRole(...ADMIN_ROLES);
const requireSuperAdmin = requireRole(ROLES.SUPER_ADMIN);

module.exports = {
  requireRole,
  requireAdmin,
  requireSuperAdmin,
};

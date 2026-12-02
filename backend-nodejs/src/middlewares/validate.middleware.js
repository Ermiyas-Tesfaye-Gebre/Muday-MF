const { AppError } = require('../utils/errors');

function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      }));
      return next(
        new AppError(
          422,
          `የቀረበው መረጃ ትክክል አይደለም: ${issues.map((x) => `${x.field}: ${x.message}`).join('; ')}`,
          `Validation failed: ${issues.map((x) => `${x.field}: ${x.message}`).join('; ')}`,
          'VALIDATION_ERROR',
          issues
        )
      );
    }
    req.body = parsed.data;
    return next();
  };
}

module.exports = { validateBody };

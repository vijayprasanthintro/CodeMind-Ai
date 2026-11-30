const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const details = result.array().map((item) => ({
    field: item.path,
    message: item.msg
  }));
  return next(ApiError.unprocessable('Please correct the highlighted fields', details));
}

module.exports = validate;

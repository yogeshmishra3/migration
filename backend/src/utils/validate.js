import { ValidationError } from './errors.js';

// Validates req.body / req.query / req.params against a zod schema.
// Replaces the source object with the parsed result so downstream handlers
// see coerced types (e.g. "5" -> 5).
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    return next(new ValidationError(result.error.flatten()));
  }
  req[source] = result.data;
  next();
};

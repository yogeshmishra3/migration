// Wraps an async route handler so any thrown error or rejected promise is
// forwarded to Express's error middleware. Avoids try/catch in every handler.
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

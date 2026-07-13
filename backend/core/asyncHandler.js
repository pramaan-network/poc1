// Wraps an async Express handler so any rejection is forwarded to the global
// error middleware instead of becoming an unhandled promise rejection (which,
// in Express 4, silently hangs the request). Use for every route handler.
module.exports = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const service = require("../services/authService");

// Shared authentication controller. Thin HTTP layer over authService — all
// validation, signing and recovery logic lives in the service. Protected
// handlers receive an authenticated `req.session` from the auth middleware.

exports.register = async (req, res) => {
  res.json(await service.createAccount(req.body));
};

exports.login = async (req, res) => {
  res.json(await service.login(req.body));
};

exports.logout = async (req, res) => {
  // Idempotent: destroy whatever token was presented.
  const token = req.session ? req.session.token : req.body?.token;
  res.json(await service.logout({ token }));
};

exports.verifyRecovery = async (req, res) => {
  res.json(await service.verifyRecovery(req.body));
};

exports.resetPassword = async (req, res) => {
  res.json(await service.resetPassword(req.body));
};

// ---- Protected (require valid session) ----
exports.me = async (req, res) => {
  res.json(service.me(req.session));
};

exports.lookupByPramaanId = async (req, res) => {
  res.json(service.lookupByPramaanId({ pramaanId: req.params.pramaanId }));
};

exports.updateProfile = async (req, res) => {
  res.json(service.updateProfile(req.session, req.body.profile));
};

exports.changePassword = async (req, res) => {
  res.json(await service.changePassword(req.session, req.body));
};

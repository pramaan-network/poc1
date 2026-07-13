const service = require("../services/universityService");

// University Node (VALIDATOR) business controller. Authentication is served by
// the shared /auth/* API; these endpoints cover the validator workflow only.

exports.apply = async (req, res) => {
  res.json(await service.apply(req.body));
};

exports.activate = async (req, res) => {
  res.json(await service.activate(req.body));
};

exports.addIssuer = async (req, res) => {
  res.json(await service.addIssuer(req.body));
};

exports.lookupIssuer = async (req, res) => {
  res.json(await service.lookupIssuer({ pramaanId: req.params.pramaanId }));
};

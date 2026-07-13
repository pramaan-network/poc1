const yaml = require("js-yaml");
const { execPromise, cli } = require("../core/executor");

exports.getStats = async () => {
  const [docs, issuers, validators] = await Promise.all([
    execPromise(cli("query docreg query-documents")),
    execPromise(cli("query issuer issuers")),
    execPromise(cli("query validatorreg validators")),
  ]);

  return {
    documents: yaml.load(docs)?.documents?.length || 0,
    issuers: yaml.load(issuers)?.issuers?.length || 0,
    validators: yaml.load(validators)?.validators?.length || 0,
  };
};
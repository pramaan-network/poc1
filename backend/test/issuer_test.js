import fetch from "node-fetch";

const BASE = "process.env.NEXT_PUBLIC_API";

// UTIL
const sleep = (ms) => new Promise(res => setTimeout(res, ms));
const now = () => Date.now();

function log(data) {
console.log(JSON.stringify(data));
}

// 🟢 STEP 1 — CREATE ISSUER (OPTIONAL)
async function createIssuer() {
try {
const res = await fetch(`${BASE}/issuer/create`, {
method: "POST"
});
const data = await res.json();


if (data.success) {
  log({ type: "ISSUER_CREATED", address: data.address });
  return data;
}


} catch (err) {
log({ type: "ISSUER_CREATE_ERROR", error: err.message });
}
}

// 🔐 STEP 2 — LOGIN
async function login(walletId, passphrase) {
const start = now();

try {
const res = await fetch(`${BASE}/issuer/login`, {
method: "POST",
headers: {
"Content-Type": "application/json"
},
body: JSON.stringify({ walletId, passphrase })
});


const data = await res.json();

log({
  type: "LOGIN",
  latency: now() - start,
  status: res.status,
  success: data.success
});

if (data.success) return data;


} catch (err) {
log({ type: "LOGIN_ERROR", error: err.message });
}

return null;
}

// 📦 FETCH ISSUER INFO
async function fetchIssuerDetails(session) {
try {
const r1 = await fetch(`${BASE}/issuers`);
const d1 = await r1.json();


const issuer = d1.issuers.find(i => i.address === session.address);
if (!issuer) return null;

const validatorAddress = issuer.validator;

const r2 = await fetch(`${BASE}/issuers/${validatorAddress}`);
const d2 = await r2.json();

const dept = d2.issuers.find(i => i.address === session.address);

const r3 = await fetch(`${BASE}/proposals`);
const d3 = await r3.json();

return {
  issuer: dept,
  validator: validatorAddress
};


} catch (err) {
log({ type: "FETCH_ISSUER_ERROR", error: err.message });
return null;
}
}

// 📜 FETCH DOCUMENTS
async function fetchDocuments(issuerAddress) {
const start = now();

try {
const res = await fetch(`${BASE}/documents?issuer=${issuerAddress}`);
const data = await res.json();


log({
  type: "FETCH_DOCS",
  latency: now() - start,
  count: data.documents?.length || 0
});


} catch (err) {
log({ type: "FETCH_DOCS_ERROR", error: err.message });
}
}

// 🎓 ISSUE CERTIFICATE (CORE)
async function issueCertificate(session, issuerInfo) {
const start = now();

const docId = `CERT-${Math.floor(10000000 + Math.random() * 90000000)}`;

const payload = {
id: docId,
owner: `user_${Math.floor(Math.random() * 10000)}`,
metadata: {
name: `Student ${Math.floor(Math.random() * 1000)}`,
course: "B.Tech",
institute: "Test University",
year: 2026,
grade: "A"
},
type: "education",
walletId: session.walletId,
issuerAddress: session.address
};

try {
const res = await fetch(`${BASE}/issuer/docreg`, {
method: "POST",
headers: {
"Content-Type": "application/json"
},
body: JSON.stringify(payload)
});


const data = await res.json();

log({
  type: "ISSUE_DOC",
  docId,
  latency: now() - start,
  status: res.status,
  success: data.success
});


} catch (err) {
log({ type: "ISSUE_ERROR", error: err.message });
}
}

// 🔄 MAIN LOOP
async function run() {
console.log("🔥 ISSUER TEST STARTED");

// Create issuer once (optional)
const created = await createIssuer();
if (!created) return;

// Login
const session = await login(created.walletId, created.passphrase);
if (!session) return;

// Fetch issuer context
const info = await fetchIssuerDetails(session);
if (!info) return;

while (true) {


// RANDOM DELAY (0.5s → 3s)
await sleep(Math.random() * 2500 + 500);

// FETCH DOCUMENTS (occasionally)
if (Math.random() < 0.3) {
  await fetchDocuments(session.address);
}

// RANDOM BURST ISSUANCE (1 → 5 docs)
const batch = Math.floor(Math.random() * 5) + 1;

for (let i = 0; i < batch; i++) {
  await issueCertificate(session, info);
}


}
}

run();

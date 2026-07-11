import fetch from "node-fetch";

const BASE = "process.env.NEXT_PUBLIC_API";

// AUTHORITY DATA
const AUTHORITIES = [
  {
    name: "MOE",
    keyName: "authority1",
    address: "pramaan12hmg4am3n2z54x47dy30nafky4x0vkg64engx6"
  },
  {
    name: "UGC",
    keyName: "authority2",
    address: "pramaan1u94h7aklyydzwndkq5fshal3wm7qqa8je9avex"
  },
  {
    name: "NAAC",
    keyName: "authority3",
    address: "pramaan1sf5hjylufz3r4mkkxk0cgypnc6a82xu58f8g8q"
  }
];

// UTIL
const sleep = (ms) => new Promise(res => setTimeout(res, ms));
const now = () => Date.now();

function log(data) {
console.log(JSON.stringify(data));
}

// 🔍 VERIFY AUTHORITY (randomly triggered)
async function verifyAuthority(auth) {
const start = now();
try {
const res = await fetch(`${BASE}/authority/details?address=${auth.address}`);
const data = await res.json();


log({
  type: "AUTH_VERIFY",
  authority: auth.name,
  latency: now() - start,
  status: res.status,
  success: data.success
});


} catch (err) {
log({
type: "AUTH_VERIFY_ERROR",
authority: auth.name,
error: err.message
});
}
}

// 📜 FETCH PROPOSALS
async function fetchProposals() {
const start = now();
try {
const res = await fetch(`${BASE}/proposals`);
const data = await res.json();


log({
  type: "FETCH_PROPOSALS",
  latency: now() - start,
  status: res.status,
  count: data.proposals?.length || 0
});

return data.proposals || [];


} catch (err) {
log({ type: "FETCH_PROPOSALS_ERROR", error: err.message });
return [];
}
}

// 🧱 FETCH VALIDATORS
async function fetchValidators() {
const start = now();
try {
const res = await fetch(`${BASE}/validators`);
const data = await res.json();


log({
  type: "FETCH_VALIDATORS",
  latency: now() - start,
  status: res.status,
  count: data.validators?.length || 0
});


} catch (err) {
log({ type: "FETCH_VALIDATORS_ERROR", error: err.message });
}
}

// 🏛️ APPROVE RANDOM PROPOSALS (BURST MODE)
async function approveRandom(proposals) {
if (proposals.length === 0) return;

// RANDOM BATCH SIZE (1 → 5 proposals)
const batchSize = Math.floor(Math.random() * 5) + 1;

for (let i = 0; i < batchSize; i++) {
const proposal = proposals[Math.floor(Math.random() * proposals.length)];
const auth = AUTHORITIES[Math.floor(Math.random() * AUTHORITIES.length)];


const start = now();

try {
  const res = await fetch(`${BASE}/authority/approve`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      name: auth.keyName,
      proposalId: proposal.id
    })
  });

  const data = await res.json();

  log({
    type: "APPROVE",
    authority: auth.name,
    proposalId: proposal.id,
    latency: now() - start,
    status: res.status,
    success: data.success
  });

} catch (err) {
  log({
    type: "APPROVE_ERROR",
    authority: auth.name,
    proposalId: proposal.id,
    error: err.message
  });
}


}
}

// 🔄 MAIN LOOP (CONTINUOUS SIMULATION)
async function run() {
console.log("🔥 AUTHORITY TEST V2 STARTED");

while (true) {


// RANDOM DELAY (0.5s → 3s)
const delay = Math.random() * 2500 + 500;
await sleep(delay);

// RANDOMLY VERIFY AUTHORITY (low probability)
if (Math.random() < 0.2) {
  const auth = AUTHORITIES[Math.floor(Math.random() * AUTHORITIES.length)];
  await verifyAuthority(auth);
}

// FETCH DATA
await fetchValidators();
const proposals = await fetchProposals();

// APPROVE RANDOMLY
await approveRandom(proposals);


}
}

run();

const { exec, spawn, execSync } = require("child_process");
const CONFIG = require("../config");

// ---------------------------------------------------------------------------
// Single execution layer for the `pramaand` CLI. This is the ONLY module in
// the backend that may invoke `pramaand` (or `docker exec` into the node
// container) — every blockchain service (authority, validator, issuer,
// document, governance, block/tx/system queries, the shared-auth signer
// layer, ...) goes through the functions exported here.
//
// The chain only exists inside the running node container (`docker-compose`
// mounts host `./.pramaand` to `/app/.pramaand` inside it) — the backend
// process itself normally runs on the host, where no local `pramaand` state
// or binary invocation is meaningful. Every command below therefore runs via
// `docker exec` into CONFIG.NODE_CONTAINER, exactly like the existing
// fund.sh flow in core/provisioner.js — never as a host-local process.
//
//   - execPromise / querySync: non-interactive commands (queries).
//   - runCLI:                 interactive commands (keys / tx) that need a
//                              passphrase written to stdin (file keyring
//                              backend).
// All configuration (binary, chain-id, home, keyring, fees, passphrase) is
// sourced from ../config — never hardcode these values in a service.
// ---------------------------------------------------------------------------

const BINARY = CONFIG.BINARY;

// The container-side home directory — the `docker-compose.yml` bind mount
// target for CONFIG.HOME (host `./.pramaand` -> container `/app/.pramaand`).
// Overridable for deployments that mount the chain state elsewhere.
const CONTAINER_HOME = process.env.PRAMAAN_CONTAINER_HOME || "/app/.pramaand";

// Translate a host-side path under CONFIG.HOME (e.g. a keyring directory
// built from CONFIG.HOME on the host) to its equivalent path inside the node
// container. Paths already given in container form (or anything outside
// CONFIG.HOME, e.g. a scratch tmpdir that doesn't apply inside the
// container) are left untouched.
function toContainerPath(hostPath) {
  if (!hostPath) return hostPath;
  if (hostPath.startsWith(CONTAINER_HOME)) return hostPath;
  if (CONFIG.HOME && hostPath.startsWith(CONFIG.HOME)) {
    return CONTAINER_HOME + hostPath.slice(CONFIG.HOME.length);
  }
  return hostPath;
}

// Prefix a CLI sub-command with `docker exec <container> <binary>` and the
// shared query flags (--home/--node), e.g. cli("query issuer issuers") ->
// "docker exec <container> pramaand query issuer issuers --home <CONTAINER_HOME> --node <NODE>".
function cli(subcommand) {
  return `docker exec ${CONFIG.NODE_CONTAINER} ${BINARY} ${subcommand} --home ${CONTAINER_HOME} --node ${CONFIG.NODE}`;
}

// Non-interactive command runner. Rejects with stderr on non-zero exit.
function execPromise(cmd) {
  return new Promise((resolve, reject) => {
    exec(cmd, { maxBuffer: 1024 * 1024 * 32 }, (err, stdout, stderr) => {
      if (err) {
        return reject(stderr || err.message);
      }
      resolve(stdout);
    });
  });
}

// Synchronous JSON query helper. Runs `docker exec <container> <BINARY> <subcommand>`
// and parses the stdout as JSON. Returns `fallback` (default null) on any
// error so callers never crash on a transient CLI/parse failure.
function querySync(subcommand, fallback = null) {
  try {
    const out = execSync(cli(subcommand), {
      encoding: "utf-8",
      maxBuffer: 1024 * 1024 * 32,
    });
    return JSON.parse(out);
  } catch (err) {
    console.error(`❌ querySync failed: ${subcommand} — ${err.message}`);
    return fallback;
  }
}

// -------- Flag builders: the single source of truth for CLI flags --------

function homeFlags() {
  return ["--home", CONTAINER_HOME];
}

// `keyringDir` optionally isolates the client keyring to a per-account
// directory (Cosmos `--keyring-dir`). When omitted, the keyring lives under
// the shared `--home` exactly as before — so every existing caller keeps its
// current behavior. The University Node uses a per-account keyring dir so each
// institution's key is protected by that institution's own chosen password.
// Any host-side path is translated to its container equivalent before being
// handed to the CLI, since the CLI itself now always runs inside the node
// container.
function keyringFlags(keyringDir) {
  return [
    "--keyring-backend", CONFIG.KEYRING_BACKEND,
    ...homeFlags(),
    ...(keyringDir ? ["--keyring-dir", toContainerPath(keyringDir)] : []),
  ];
}

// Standard flags for a broadcastable transaction.
function txFlags({ from, fees = CONFIG.FEES, keyringDir } = {}) {
  return [
    ...(from ? ["--from", from] : []),
    "--chain-id", CONFIG.CHAIN_ID,
    "--node", CONFIG.NODE,
    "--fees", fees,
    "--gas", CONFIG.GAS,
    "--gas-adjustment", CONFIG.GAS_ADJUSTMENT,
    ...keyringFlags(keyringDir),
    "-y",
  ];
}

// Interactive CLI runner. Spawns `docker exec -i <container> <binary> <args>`
// (the `-i` keeps stdin attached to the container process so the file
// keyring's passphrase prompt can be answered exactly as before), then
// writes the passphrase to stdin (twice if `repeat`, e.g. first-time key
// creation). Resolves with { success, code, output, error }.
function runCLI(args, options = {}) {
  const {
    passphrase = CONFIG.KEYRING_PASSPHRASE,
    repeat = false,
    delayMs = CONFIG.STDIN_INJECT_DELAY_MS,
    // Optional text written to stdin BEFORE the passphrase — used by
    // `keys add --recover`, which prompts for the mnemonic first. Empty by
    // default, so every existing caller is unaffected.
    stdinPrefix = "",
    // DEBUG ONLY: when set, dumps the exact spawn invocation and raw
    // stdout/stderr/exit code around this call. Opt-in per caller so it
    // never fires for unrelated flows.
    debugLabel = null,
  } = options;

  const dockerArgs = ["exec", "-i", CONFIG.NODE_CONTAINER, BINARY, ...args];

  if (debugLabel) {
    console.log(`\n[DEBUG:${debugLabel}] ---- pramaand invocation (docker exec) ----`);
    console.log(`[DEBUG:${debugLabel}] cwd:`, process.cwd());
    console.log(`[DEBUG:${debugLabel}] executable:`, "docker");
    console.log(`[DEBUG:${debugLabel}] argv:`, JSON.stringify(dockerArgs));
    console.log(`[DEBUG:${debugLabel}] container:`, CONFIG.NODE_CONTAINER);
    console.log(`[DEBUG:${debugLabel}] CONTAINER_HOME:`, CONTAINER_HOME);
    console.log(`[DEBUG:${debugLabel}] process.env.HOME:`, process.env.HOME);
  }

  return new Promise((resolve) => {
    const child = spawn("docker", dockerArgs);

    let output = "";
    let error = "";

    child.stdout.on("data", (d) => (output += d.toString()));
    child.stderr.on("data", (d) => (error += d.toString()));

    child.on("error", (err) => {
      if (debugLabel) {
        console.log(`[DEBUG:${debugLabel}] spawn error:`, err.message);
      }
      resolve({ success: false, code: -1, output, error: err.message });
    });

    // Delay the write so the CLI's password prompt is ready to read stdin.
    setTimeout(() => {
      try {
        if (stdinPrefix) child.stdin.write(stdinPrefix);
        child.stdin.write(passphrase + "\n");
        if (repeat) child.stdin.write(passphrase + "\n");
        child.stdin.end();
      } catch {
        // stdin may already be closed if the process exited early.
      }
    }, delayMs);

    child.on("close", (code) => {
      if (debugLabel) {
        console.log(`[DEBUG:${debugLabel}] exit code:`, code);
        console.log(`[DEBUG:${debugLabel}] stdout:`, output);
        console.log(`[DEBUG:${debugLabel}] stderr:`, error);
        console.log(`[DEBUG:${debugLabel}] ---- end ----\n`);
      }
      resolve({
        success: code === 0,
        code,
        output,
        error: error || (code !== 0 ? output : ""),
      });
    });
  });
}

module.exports = {
  BINARY,
  CONTAINER_HOME,
  toContainerPath,
  cli,
  execPromise,
  querySync,
  runCLI,
  homeFlags,
  keyringFlags,
  txFlags,
};

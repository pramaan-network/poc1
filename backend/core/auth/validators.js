// ---------------------------------------------------------------------------
// Shared authentication validators — the SINGLE source of truth for username
// and password rules across every portal (University / Registrar / Student).
// The frontend mirrors these rules for live UX, but the backend enforces them.
// ---------------------------------------------------------------------------

const USERNAME_RE = /^[a-z0-9_-]+$/;

// Password composition rules, in the order the UI displays them. Exported so a
// strength meter / checklist can be derived from one definition.
const PASSWORD_RULES = [
  { key: "len", label: "At least 8 characters", test: (p) => p.length >= 8 },
  { key: "upper", label: "An uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { key: "lower", label: "A lowercase letter", test: (p) => /[a-z]/.test(p) },
  { key: "num", label: "A number", test: (p) => /[0-9]/.test(p) },
  { key: "special", label: "A special character", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

function validateUsername(username) {
  if (!username || typeof username !== "string") return "Username is required.";
  if (username !== username.toLowerCase()) return "Username must be lowercase.";
  if (/\s/.test(username)) return "Username cannot contain spaces.";
  if (username.length < 3 || username.length > 32)
    return "Username must be between 3 and 32 characters.";
  if (!USERNAME_RE.test(username))
    return "Username may only contain lowercase letters, numbers, hyphens and underscores.";
  return null;
}

function validatePassword(password) {
  if (!password || typeof password !== "string") return "Password is required.";
  for (const rule of PASSWORD_RULES) {
    if (!rule.test(password)) {
      // Return the first unmet rule as a human-readable message.
      switch (rule.key) {
        case "len": return "Password must be at least 8 characters.";
        case "upper": return "Password must contain an uppercase letter.";
        case "lower": return "Password must contain a lowercase letter.";
        case "num": return "Password must contain a number.";
        case "special": return "Password must contain a special character.";
      }
    }
  }
  return null;
}

function validateEmail(email) {
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return "A valid email address is required.";
  return null;
}

module.exports = {
  USERNAME_RE,
  PASSWORD_RULES,
  validateUsername,
  validatePassword,
  validateEmail,
};

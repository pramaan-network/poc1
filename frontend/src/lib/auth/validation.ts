// Shared client-side auth validation — mirrors backend/core/auth/validators.js.
// The backend is authoritative; these power live UX (strength meter, inline errors).

export const PASSWORD_RULES: { key: string; label: string; test: (p: string) => boolean }[] = [
  { key: "len", label: "At least 8 characters", test: (p) => p.length >= 8 },
  { key: "upper", label: "An uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { key: "lower", label: "A lowercase letter", test: (p) => /[a-z]/.test(p) },
  { key: "num", label: "A number", test: (p) => /[0-9]/.test(p) },
  { key: "special", label: "A special character", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export function passwordScore(p: string): number {
  return PASSWORD_RULES.reduce((n, r) => n + (r.test(p) ? 1 : 0), 0);
}

export function passwordValid(p: string): boolean {
  return passwordScore(p) === PASSWORD_RULES.length;
}

export function usernameError(u: string): string | null {
  if (!u) return null;
  if (u !== u.toLowerCase()) return "Must be lowercase.";
  if (/\s/.test(u)) return "No spaces allowed.";
  if (!/^[a-z0-9_-]+$/.test(u)) return "Only letters, numbers, - and _.";
  if (u.length < 3) return "Too short (min 3 characters).";
  if (u.length > 32) return "Too long (max 32 characters).";
  return null;
}

export function emailValid(e: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}

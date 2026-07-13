// Centralized frontend configuration.
// All values come from environment variables (.env.local / .env.production).
export const API_URL = process.env.NEXT_PUBLIC_API || "http://localhost:4000";
export const RPC_URL = process.env.NEXT_PUBLIC_RPC || "http://localhost:26657";

// Education-domain authority registry. Override with a JSON value in
// NEXT_PUBLIC_EDU_AUTHORITIES; the default below is the demo-chain registry.
export interface EduAuthority {
  address: string;
  walletId: string;
  label: string;
  short: string;
  accent: string;
}

const DEFAULT_EDU_AUTHORITIES: Record<string, EduAuthority> = {
  MOE: {
    address: "pramaan12hmg4am3n2z54x47dy30nafky4x0vkg64engx6",
    walletId: "auth_f57a0788",
    label: "Ministry of Education",
    short: "MOE",
    accent: "#B45309",
  },
  UGC: {
    address: "pramaan1u94h7aklyydzwndkq5fshal3wm7qqa8je9avex",
    walletId: "auth_9df50fb2",
    label: "University Grants Commission",
    short: "UGC",
    accent: "#1D4ED8",
  },
  NAAC: {
    address: "pramaan1sf5hjylufz3r4mkkxk0cgypnc6a82xu58f8g8q",
    walletId: "auth_cd1c2ced",
    label: "National Assessment & Accreditation",
    short: "NAAC",
    accent: "#065F46",
  },
};

export const EDU_AUTHORITIES: Record<string, EduAuthority> = (() => {
  try {
    const raw = process.env.NEXT_PUBLIC_EDU_AUTHORITIES;
    return raw ? JSON.parse(raw) : DEFAULT_EDU_AUTHORITIES;
  } catch {
    return DEFAULT_EDU_AUTHORITIES;
  }
})();

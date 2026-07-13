"use client";

import { useMemo, useState } from "react";
import { API_URL } from "@/src/lib/config";
import type { AuthRole, AuthSession } from "./useAuthSession";
import {
  PASSWORD_RULES,
  passwordScore,
  passwordValid,
  usernameError,
  emailValid,
} from "./validation";

/* ==========================================================================
   Shared authentication experience for every PRAMAAN portal.
   Login, registration (role + portal-specific profile fields), password
   recovery, and the one-time recovery-phrase screen — one implementation,
   one design language. Portals supply only branding + their profile fields.
   ========================================================================== */

export interface AuthFieldConfig {
  name: string;
  label: string;
  type?: "text" | "email" | "select";
  placeholder?: string;
  options?: string[];
  section?: string;
  colSpan?: boolean;
  hint?: string;
}

export interface AuthConfig {
  role: AuthRole;
  brand: {
    productName: string;
    portalName: string;
    headline: { login: string; register: string };
    text: string;
    bullets: string[];
  };
  registerTitle: string;
  registerLede: string;
  fields: AuthFieldConfig[];
}

export function AuthShell({
  config,
  onAuthenticated,
}: {
  config: AuthConfig;
  onAuthenticated: (s: AuthSession, remember: boolean) => void;
}) {
  const [mode, setMode] = useState<"login" | "register" | "recover">("login");

  return (
    <div className="un-root">
      <AuthStyles />
      <div className="un-auth">
        <BrandPanel brand={config.brand} mode={mode} />
        <div className="un-auth__form">
          <div className="un-auth__inner">
            {mode !== "recover" && (
              <div className="un-tabs" role="tablist" aria-label="Authentication">
                <button role="tab" aria-selected={mode === "login"}
                  className={`un-tab ${mode === "login" ? "is-active" : ""}`} onClick={() => setMode("login")}>
                  Sign in
                </button>
                <button role="tab" aria-selected={mode === "register"}
                  className={`un-tab ${mode === "register" ? "is-active" : ""}`} onClick={() => setMode("register")}>
                  Create account
                </button>
              </div>
            )}

            {mode === "login" && (
              <LoginForm
                onAuthenticated={onAuthenticated}
                onForgot={() => setMode("recover")}
                switchToRegister={() => setMode("register")}
              />
            )}
            {mode === "register" && (
              <RegisterForm config={config} switchToLogin={() => setMode("login")} />
            )}
            {mode === "recover" && <RecoverFlow onDone={() => setMode("login")} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function BrandPanel({
  brand,
  mode,
}: {
  brand: AuthConfig["brand"];
  mode: "login" | "register" | "recover";
}) {
  return (
    <aside className="un-brand" aria-hidden="true">
      <div className="un-brand__top">
        <div className="un-brand__mark">
          <Logo size={26} />
        </div>
        <div>
          <p className="un-brand__name">{brand.productName}</p>
          <p className="un-brand__sub">{brand.portalName}</p>
        </div>
      </div>
      <div className="un-brand__body">
        <h2 className="un-brand__headline">
          {mode === "register" ? brand.headline.register : brand.headline.login}
        </h2>
        <p className="un-brand__text">{brand.text}</p>
        <ul className="un-brand__list">
          {brand.bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      </div>
      <p className="un-brand__foot">Government of India — PRAMAAN Network</p>
    </aside>
  );
}

/* ---------------------------- LOGIN ---------------------------- */
function LoginForm({
  onAuthenticated,
  onForgot,
  switchToRegister,
}: {
  onAuthenticated: (s: AuthSession, remember: boolean) => void;
  onForgot: () => void;
  switchToRegister: () => void;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = username.trim() && password && !submitting;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim().toLowerCase(), password, remember }),
      });
      const data = await res.json();
      if (data.success) {
        onAuthenticated(
          {
            token: data.token,
            username: data.username,
            role: data.role,
            profile: data.profile || {},
            pramaanId: data.pramaanId,
            address: data.address,
          },
          remember
        );
      } else {
        setError(data.error || "Sign in failed. Please try again.");
      }
    } catch {
      setError("We couldn't reach the network. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="un-form" onSubmit={submit} noValidate>
      <header className="un-form__head">
        <h1 className="un-form__title">Sign in to your account</h1>
        <p className="un-form__lede">Use the credentials created during registration.</p>
      </header>
      {error && <Alert tone="error">{error}</Alert>}

      <Field label="Username" htmlFor="login-username">
        <input id="login-username" className="un-input" autoComplete="username" autoCapitalize="none"
          spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="your-username" />
      </Field>

      <Field label="Password" htmlFor="login-password"
        action={<button type="button" className="un-link" onClick={() => setShowPw((v) => !v)}>{showPw ? "Hide" : "Show"}</button>}>
        <input id="login-password" className="un-input" type={showPw ? "text" : "password"}
          autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
      </Field>

      <div className="un-row un-row--between">
        <label className="un-check">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <span>Remember me</span>
        </label>
        <button type="button" className="un-link" onClick={onForgot}>Forgot password?</button>
      </div>

      <Button type="submit" loading={submitting} disabled={!canSubmit} full>
        {submitting ? "Signing in…" : "Sign in"}
      </Button>

      <p className="un-form__switch">
        New here?{" "}
        <button type="button" className="un-link un-link--strong" onClick={switchToRegister}>Create an account</button>
      </p>
    </form>
  );
}

/* ---------------------------- REGISTER ---------------------------- */
function RegisterForm({ config, switchToLogin }: { config: AuthConfig; switchToLogin: () => void }) {
  const [profile, setProfile] = useState<Record<string, string>>({});
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ pramaanId: string; recoveryPhrase: string } | null>(null);

  const blur = (k: string) => () => setTouched((t) => ({ ...t, [k]: true }));

  const sections = useMemo(() => {
    const out: { section: string | undefined; fields: AuthFieldConfig[] }[] = [];
    for (const f of config.fields) {
      const last = out[out.length - 1];
      if (last && last.section === f.section) last.fields.push(f);
      else out.push({ section: f.section, fields: [f] });
    }
    return out;
  }, [config.fields]);

  const fieldError = (f: AuthFieldConfig): string | undefined => {
    const v = profile[f.name] || "";
    if (!touched[f.name]) return undefined;
    if (!v.trim()) return "Required.";
    if (f.type === "email" && !emailValid(v)) return "Enter a valid email address.";
    return undefined;
  };

  const uErr = usernameError(username);
  const uValid = username.length > 0 && !uErr;
  const pwScore = passwordScore(password);
  const pwOk = passwordValid(password);
  const confirmOk = confirm.length > 0 && confirm === password;

  const profileValid = config.fields.every((f) => {
    const v = (profile[f.name] || "").trim();
    if (!v) return false;
    if (f.type === "email" && !emailValid(v)) return false;
    return true;
  });
  const formValid = profileValid && uValid && pwOk && confirmOk;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const t: Record<string, boolean> = { username: true, password: true, confirm: true };
    config.fields.forEach((f) => (t[f.name] = true));
    setTouched(t);
    if (!formValid || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: config.role,
          username: username.toLowerCase(),
          password,
          confirmPassword: confirm,
          profile,
        }),
      });
      const data = await res.json();
      if (data.success) setResult({ pramaanId: data.pramaanId, recoveryPhrase: data.recoveryPhrase });
      else setError(data.error || "Registration failed. Please review your details.");
    } catch {
      setError("We couldn't reach the network. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return <RecoveryPhraseScreen pramaanId={result.pramaanId} recoveryPhrase={result.recoveryPhrase} onContinue={switchToLogin} />;
  }

  return (
    <form className="un-form" onSubmit={submit} noValidate>
      <header className="un-form__head">
        <h1 className="un-form__title">{config.registerTitle}</h1>
        <p className="un-form__lede">{config.registerLede}</p>
      </header>
      {error && <Alert tone="error">{error}</Alert>}

      {sections.map((grp, gi) => (
        <div key={gi} className="un-stack">
          {grp.section && <SectionLabel>{grp.section}</SectionLabel>}
          <div className="un-grid2">
            {grp.fields.map((f) => (
              <div key={f.name} className={f.colSpan ? "un-col-span" : undefined}>
                <Field label={f.label} htmlFor={`f-${f.name}`} hint={f.hint} error={fieldError(f)}>
                  {f.type === "select" ? (
                    <div className="un-select">
                      <select id={`f-${f.name}`} className="un-input" value={profile[f.name] || ""}
                        onChange={(e) => setProfile((p) => ({ ...p, [f.name]: e.target.value }))} onBlur={blur(f.name)}>
                        <option value="" disabled>Select…</option>
                        {f.options?.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                      <Chevron />
                    </div>
                  ) : (
                    <input id={`f-${f.name}`} className="un-input" type={f.type === "email" ? "email" : "text"}
                      placeholder={f.placeholder} value={profile[f.name] || ""}
                      onChange={(e) => setProfile((p) => ({ ...p, [f.name]: e.target.value }))} onBlur={blur(f.name)} />
                  )}
                </Field>
              </div>
            ))}
          </div>
        </div>
      ))}

      <SectionLabel>Credentials</SectionLabel>
      <Field label="Username" htmlFor="reg-username" hint="Lowercase letters, numbers, - and _."
        error={touched.username && uErr ? uErr : undefined} valid={uValid}>
        <input id="reg-username" className="un-input" autoCapitalize="none" spellCheck={false}
          value={username} onChange={(e) => setUsername(e.target.value.replace(/\s/g, ""))} onBlur={blur("username")}
          placeholder="your-username" />
      </Field>

      <Field label="Password" htmlFor="reg-password">
        <PasswordInput id="reg-password" value={password} onChange={setPassword} onBlur={blur("password")} />
      </Field>
      <PasswordStrength score={pwScore} password={password} />

      <Field label="Confirm password" htmlFor="reg-confirm" valid={confirmOk}
        error={touched.confirm && !confirmOk ? "Passwords don't match." : undefined}>
        <PasswordInput id="reg-confirm" value={confirm} onChange={setConfirm} onBlur={blur("confirm")} />
      </Field>

      <Button type="submit" loading={submitting} disabled={submitting} full>
        {submitting ? "Creating account…" : "Create account"}
      </Button>

      <p className="un-form__switch">
        Already registered?{" "}
        <button type="button" className="un-link un-link--strong" onClick={switchToLogin}>Sign in</button>
      </p>
    </form>
  );
}

/* ---------------------------- RECOVERY ---------------------------- */
function RecoverFlow({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [username, setUsername] = useState("");
  const [phrase, setPhrase] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pwScore = passwordScore(password);
  const pwOk = passwordValid(password);
  const confirmOk = confirm.length > 0 && confirm === password;

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || phrase.trim().split(/\s+/).length < 12 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/auth/recover/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim().toLowerCase(), recoveryPhrase: phrase.trim() }),
      });
      const data = await res.json();
      if (data.success) setStep(2);
      else setError(data.error || "We couldn't verify that recovery phrase.");
    } catch {
      setError("We couldn't reach the network. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwOk || !confirmOk || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim().toLowerCase(),
          recoveryPhrase: phrase.trim(),
          newPassword: password,
          confirmPassword: confirm,
        }),
      });
      const data = await res.json();
      if (data.success) setStep(3);
      else setError(data.error || "Password reset failed. Please try again.");
    } catch {
      setError("We couldn't reach the network. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (step === 3) {
    return (
      <div className="un-form un-complete">
        <div className="un-complete__badge un-fade">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12" /></svg>
        </div>
        <h1 className="un-form__title" style={{ textAlign: "center" }}>Password updated</h1>
        <p className="un-form__lede" style={{ textAlign: "center" }}>
          Your password has been changed. You can now sign in with your new password.
        </p>
        <Button type="button" onClick={onDone} full>Back to sign in</Button>
      </div>
    );
  }

  return (
    <form className="un-form" onSubmit={step === 1 ? verify : reset} noValidate>
      <header className="un-form__head">
        <h1 className="un-form__title">Reset your password</h1>
        <p className="un-form__lede">
          {step === 1
            ? "Confirm your identity with the recovery phrase you saved at registration."
            : "Choose a new password for your account."}
        </p>
      </header>
      {error && <Alert tone="error">{error}</Alert>}

      {step === 1 ? (
        <>
          <Field label="Username" htmlFor="rec-username">
            <input id="rec-username" className="un-input" autoCapitalize="none" spellCheck={false}
              value={username} onChange={(e) => setUsername(e.target.value)} placeholder="your-username" />
          </Field>
          <Field label="Recovery phrase" htmlFor="rec-phrase" hint="The 24 words you saved when you registered.">
            <textarea id="rec-phrase" className="un-input un-textarea" rows={3} value={phrase}
              onChange={(e) => setPhrase(e.target.value)} placeholder="word1 word2 word3 …" />
          </Field>
          <Button type="submit" loading={busy} disabled={busy} full>
            {busy ? "Verifying…" : "Continue"}
          </Button>
        </>
      ) : (
        <>
          <Field label="New password" htmlFor="rec-pw">
            <PasswordInput id="rec-pw" value={password} onChange={setPassword} />
          </Field>
          <PasswordStrength score={pwScore} password={password} />
          <Field label="Confirm new password" htmlFor="rec-confirm" valid={confirmOk}
            error={confirm.length > 0 && !confirmOk ? "Passwords don't match." : undefined}>
            <PasswordInput id="rec-confirm" value={confirm} onChange={setConfirm} />
          </Field>
          <Button type="submit" loading={busy} disabled={!pwOk || !confirmOk || busy} full>
            {busy ? "Updating…" : "Update password"}
          </Button>
        </>
      )}

      <p className="un-form__switch">
        <button type="button" className="un-link un-link--strong" onClick={onDone}>Back to sign in</button>
      </p>
    </form>
  );
}

function RecoveryPhraseScreen({
  pramaanId, recoveryPhrase, onContinue,
}: { pramaanId: string; recoveryPhrase: string; onContinue: () => void }) {
  const [confirmed, setConfirmed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [idCopied, setIdCopied] = useState(false);
  const words = recoveryPhrase.trim().split(/\s+/);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(recoveryPhrase);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(pramaanId);
      setIdCopied(true);
      setTimeout(() => setIdCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const download = () => {
    const blob = new Blob(
      [`PRAMAAN — account recovery kit\nGenerated: ${new Date().toISOString()}\n\nPRAMAAN ID: ${pramaanId}\n\nRecovery phrase:\n${recoveryPhrase}\n\nKeep this private. It is the only way to recover access if you lose your password.\n`],
      { type: "text/plain" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pramaan-recovery-kit.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="un-form un-complete" role="dialog" aria-label="Registration complete">
      <div className="un-complete__badge un-fade">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12" /></svg>
      </div>
      <h1 className="un-form__title" style={{ textAlign: "center" }}>Registration complete</h1>
      <p className="un-form__lede" style={{ textAlign: "center" }}>
        This is your PRAMAAN ID. Save your recovery phrase before you continue — it's shown only once.
      </p>

      <Field label="PRAMAAN ID" htmlFor="reg-pramaan-id"
        action={<button type="button" className="un-link" onClick={copyId}>{idCopied ? "Copied ✓" : "Copy"}</button>}>
        <input id="reg-pramaan-id" className="un-input" readOnly value={pramaanId}
          style={{ fontFamily: "ui-monospace,Menlo,monospace" }} />
      </Field>

      <Alert tone="warn">
        This recovery phrase is the only way to restore access if you forget your password. Store it
        somewhere private. We can never show it to you again.
      </Alert>
      <div className="un-phrase" aria-label="Recovery phrase">
        {words.map((w, i) => (
          <span className="un-phrase__word" key={i}><em>{i + 1}</em>{w}</span>
        ))}
      </div>
      <div className="un-row" style={{ gap: 10 }}>
        <Button type="button" variant="secondary" onClick={copy} full>{copied ? "Copied ✓" : "Copy phrase"}</Button>
        <Button type="button" variant="secondary" onClick={download} full>Download recovery kit</Button>
      </div>
      <label className="un-check un-check--block">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
        <span>I have securely stored my PRAMAAN ID and recovery phrase.</span>
      </label>
      <Button type="button" onClick={onContinue} disabled={!confirmed} full>Continue to sign in</Button>
    </div>
  );
}

/* ==========================================================================
   Shared primitives
   ========================================================================== */
export function Field({
  label, htmlFor, children, hint, error, valid, action,
}: {
  label: string; htmlFor?: string; children: React.ReactNode;
  hint?: string; error?: string; valid?: boolean; action?: React.ReactNode;
}) {
  return (
    <div className={`un-field ${error ? "is-error" : ""} ${valid ? "is-valid" : ""}`}>
      <div className="un-field__top">
        <label className="un-label" htmlFor={htmlFor}>{label}</label>
        {action}
      </div>
      {children}
      {error ? <p className="un-field__msg un-field__msg--err">{error}</p> : hint ? <p className="un-field__msg">{hint}</p> : null}
    </div>
  );
}

export function PasswordInput({
  id, value, onChange, onBlur,
}: { id?: string; value: string; onChange: (v: string) => void; onBlur?: () => void }) {
  const [show, setShow] = useState(false);
  return (
    <div className="un-pw">
      <input id={id} className="un-input" type={show ? "text" : "password"} autoComplete="new-password"
        value={value} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} placeholder="••••••••" />
      <button type="button" className="un-pw__toggle" onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}>{show ? "Hide" : "Show"}</button>
    </div>
  );
}

export function PasswordStrength({ score, password }: { score: number; password: string }) {
  const labels = ["Too weak", "Weak", "Fair", "Good", "Strong", "Excellent"];
  const colors = ["#DC2626", "#DC2626", "#D97706", "#D97706", "#059669", "#059669"];
  return (
    <div className="un-strength" aria-live="polite">
      <div className="un-strength__bars">
        {PASSWORD_RULES.map((_, i) => (
          <span key={i} style={{ background: i < score ? colors[score] : "var(--line)" }} />
        ))}
      </div>
      {password.length > 0 && (
        <>
          <p className="un-strength__label" style={{ color: colors[score] }}>{labels[score]}</p>
          <ul className="un-reqs">
            {PASSWORD_RULES.map((r) => {
              const passed = r.test(password);
              return (
                <li key={r.key} className={passed ? "is-ok" : ""}>
                  <span className="un-reqs__mark">{passed ? "✓" : "○"}</span>{r.label}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

export function Button({
  children, loading, disabled, full, variant = "primary", type = "button", onClick,
}: {
  children: React.ReactNode; loading?: boolean; disabled?: boolean; full?: boolean;
  variant?: "primary" | "secondary" | "success"; type?: "button" | "submit"; onClick?: () => void;
}) {
  return (
    <button type={type} onClick={onClick} disabled={disabled}
      className={`un-btn un-btn--${variant} ${full ? "un-btn--full" : ""}`}>
      {loading && <span className="un-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Alert({ tone, children }: { tone: "error" | "warn" | "ok"; children: React.ReactNode }) {
  return <div className={`un-alert un-alert--${tone}`} role={tone === "error" ? "alert" : "status"}>{children}</div>;
}

export function SectionLabel({ children, noMargin }: { children: React.ReactNode; noMargin?: boolean }) {
  return <p className={`un-section ${noMargin ? "un-section--nm" : ""}`}>{children}</p>;
}

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <circle cx="14" cy="6" r="4" fill="#F59E0B" />
      <rect x="2" y="22" width="24" height="3" rx="1.5" fill="#CBD5E1" />
      <rect x="5" y="12" width="3" height="10" rx="1" fill="#CBD5E1" />
      <rect x="12.5" y="10" width="3" height="12" rx="1" fill="#CBD5E1" />
      <rect x="20" y="12" width="3" height="10" rx="1" fill="#CBD5E1" />
    </svg>
  );
}

function Chevron() {
  return (
    <svg className="un-select__chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

/* ==========================================================================
   Shared design-system styles (used by auth AND portal dashboards)
   ========================================================================== */
export function AuthStyles() {
  return (
    <style>{`
:root {
  --navy:#0F2A4A; --navy-700:#123454; --blue:#1D4ED8; --ok:#059669; --warn:#D97706;
  --ink:#0F172A; --muted:#64748B; --faint:#94A3B8; --line:#E2E8F0; --line-2:#F1F5F9;
  --bg:#F6F8FB; --card:#FFFFFF; --radius:12px;
  --shadow-sm:0 1px 2px rgba(15,23,42,.06); --shadow:0 4px 16px rgba(15,23,42,.08);
  --shadow-lg:0 20px 50px rgba(15,23,42,.18);
}
.un-root, .un-root * { box-sizing:border-box; }
.un-root {
  min-height:100vh; background:var(--bg); color:var(--ink);
  font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;
  -webkit-font-smoothing:antialiased; font-size:14px; line-height:1.5;
}
.un-root button { font-family:inherit; }
.un-root :focus-visible { outline:2px solid var(--blue); outline-offset:2px; border-radius:6px; }

.un-auth { min-height:100vh; display:grid; grid-template-columns:minmax(0,1.05fr) minmax(0,1fr); }
.un-brand { background:linear-gradient(160deg,#0F2A4A 0%,#0B2039 60%,#081827 100%); color:#E2E8F0;
  padding:48px 56px; display:flex; flex-direction:column; gap:40px; position:relative; overflow:hidden; }
.un-brand:before { content:''; position:absolute; top:-120px; right:-120px; width:340px; height:340px;
  background:radial-gradient(circle,rgba(245,158,11,.16),transparent 70%); }
.un-brand__top { display:flex; align-items:center; gap:14px; }
.un-brand__mark { width:44px; height:44px; border-radius:10px; background:rgba(255,255,255,.08);
  border:1px solid rgba(255,255,255,.12); display:flex; align-items:center; justify-content:center; }
.un-brand__name { margin:0; font-weight:800; letter-spacing:.14em; font-size:15px; color:#fff; }
.un-brand__sub { margin:0; font-size:12px; color:#94A3B8; letter-spacing:.04em; }
.un-brand__body { margin-top:auto; }
.un-brand__headline { font-size:30px; line-height:1.2; font-weight:800; color:#fff; margin:0 0 16px; max-width:16em; letter-spacing:-.01em; }
.un-brand__text { font-size:15px; color:#B6C4D6; margin:0 0 28px; max-width:30em; }
.un-brand__list { list-style:none; padding:0; margin:0; display:flex; flex-direction:column; gap:12px; }
.un-brand__list li { position:relative; padding-left:28px; font-size:14px; color:#CBD5E1; }
.un-brand__list li:before { content:''; position:absolute; left:0; top:6px; width:16px; height:16px; border-radius:50%;
  background:rgba(5,150,105,.25); box-shadow:inset 0 0 0 1.5px #34D399; }
.un-brand__list li:after { content:''; position:absolute; left:5px; top:9px; width:5px; height:8px;
  border:solid #34D399; border-width:0 2px 2px 0; transform:rotate(45deg); }
.un-brand__foot { font-size:11px; color:#64748B; letter-spacing:.1em; text-transform:uppercase; margin:0; }

.un-auth__form { display:flex; align-items:center; justify-content:center; padding:40px 24px; background:var(--card); }
.un-auth__inner { width:100%; max-width:460px; }

.un-tabs { display:flex; background:var(--line-2); border-radius:10px; padding:4px; margin-bottom:28px; }
.un-tab { flex:1; border:none; background:transparent; padding:9px 0; font-size:13px; font-weight:600;
  color:var(--muted); border-radius:7px; cursor:pointer; transition:all .18s; }
.un-tab.is-active { background:var(--card); color:var(--ink); box-shadow:var(--shadow-sm); }

.un-form { display:flex; flex-direction:column; gap:16px; animation:unFade .35s ease; }
.un-form__head { margin-bottom:2px; }
.un-form__title { font-size:23px; font-weight:800; margin:0 0 6px; letter-spacing:-.02em; color:var(--ink); }
.un-form__lede { font-size:14px; color:var(--muted); margin:0; }
.un-form__switch { font-size:13px; color:var(--muted); text-align:center; margin:6px 0 0; }

.un-field { display:flex; flex-direction:column; gap:6px; }
.un-field__top { display:flex; align-items:center; justify-content:space-between; }
.un-label { font-size:12.5px; font-weight:600; color:#334155; }
.un-field__msg { font-size:11.5px; color:var(--muted); margin:0; }
.un-field__msg--err { color:#DC2626; }

.un-input { width:100%; padding:11px 13px; font-size:14px; color:var(--ink); background:#fff;
  border:1.5px solid var(--line); border-radius:9px; transition:border-color .15s, box-shadow .15s; }
.un-input::placeholder { color:#AAB6C6; }
.un-input:hover { border-color:#CBD5E1; }
.un-input:focus { outline:none; border-color:var(--blue); box-shadow:0 0 0 3px rgba(29,78,216,.12); }
.un-textarea { resize:vertical; font-family:ui-monospace,Menlo,monospace; font-size:13px; line-height:1.6; }
.un-field.is-error .un-input { border-color:#DC2626; }
.un-field.is-error .un-input:focus { box-shadow:0 0 0 3px rgba(220,38,38,.12); }
.un-field.is-valid .un-input { border-color:#34D399; }

.un-select { position:relative; }
.un-select select { appearance:none; -webkit-appearance:none; padding-right:38px; cursor:pointer; }
.un-select__chev { position:absolute; right:12px; top:50%; transform:translateY(-50%); color:var(--faint); pointer-events:none; }

.un-pw { position:relative; }
.un-pw__toggle { position:absolute; right:8px; top:50%; transform:translateY(-50%); background:transparent;
  border:none; color:var(--blue); font-size:12px; font-weight:600; cursor:pointer; padding:4px 6px; border-radius:6px; }
.un-pw__toggle:hover { background:var(--line-2); }

.un-strength { display:flex; flex-direction:column; gap:8px; margin-top:-6px; }
.un-strength__bars { display:flex; gap:5px; }
.un-strength__bars span { flex:1; height:5px; border-radius:3px; transition:background .25s; }
.un-strength__label { font-size:12px; font-weight:700; margin:0; }
.un-reqs { list-style:none; margin:2px 0 0; padding:0; display:grid; grid-template-columns:1fr 1fr; gap:5px 14px; }
.un-reqs li { font-size:11.5px; color:var(--muted); display:flex; align-items:center; gap:6px; }
.un-reqs li.is-ok { color:var(--ok); }
.un-reqs__mark { font-weight:700; width:12px; display:inline-block; text-align:center; }

.un-check { display:flex; align-items:center; gap:8px; font-size:13px; color:#334155; cursor:pointer; user-select:none; }
.un-check input { width:16px; height:16px; accent-color:var(--blue); cursor:pointer; }
.un-check--block { padding:14px 16px; background:var(--line-2); border:1px solid var(--line); border-radius:10px; }

.un-row { display:flex; align-items:center; }
.un-row--between { justify-content:space-between; }
.un-stack { display:flex; flex-direction:column; gap:14px; }
.un-grid2 { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
.un-col-span { grid-column:1 / -1; }

.un-link { background:none; border:none; color:var(--blue); font-size:12.5px; font-weight:600; cursor:pointer; padding:0; }
.un-link:hover { text-decoration:underline; }
.un-link--strong { font-weight:700; }

.un-section { font-size:11px; font-weight:700; color:var(--faint); letter-spacing:.11em; text-transform:uppercase; margin:6px 0 10px; }
.un-section--nm { margin:0; }

.un-btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; border:none; cursor:pointer;
  font-size:14px; font-weight:600; border-radius:9px; padding:11px 18px; transition:background .15s, transform .05s, box-shadow .15s; }
.un-btn:active { transform:translateY(1px); }
.un-btn:disabled { cursor:not-allowed; opacity:.55; }
.un-btn--full { width:100%; }
.un-btn--sm { padding:7px 13px; font-size:12.5px; border-radius:8px; }
.un-btn--primary { background:var(--navy); color:#fff; box-shadow:var(--shadow-sm); }
.un-btn--primary:not(:disabled):hover { background:var(--navy-700); }
.un-btn--success { background:var(--ok); color:#fff; }
.un-btn--success:not(:disabled):hover { background:#047857; }
.un-btn--secondary { background:#fff; color:var(--ink); border:1.5px solid var(--line); }
.un-btn--secondary:not(:disabled):hover { background:var(--line-2); }
.un-btn--ghost { background:transparent; color:var(--muted); border:1.5px solid var(--line); }
.un-btn--ghost:hover { background:var(--line-2); color:var(--ink); }
.un-btn--soft { background:#EFF6FF; color:var(--blue); border:1px solid #BFDBFE; }
.un-btn--soft:hover { background:#DBEAFE; }
.un-spin { width:15px; height:15px; border-radius:50%; border:2px solid rgba(255,255,255,.4); border-top-color:#fff; animation:unSpin .6s linear infinite; }
.un-btn--secondary .un-spin, .un-btn--soft .un-spin { border-color:rgba(29,78,216,.3); border-top-color:var(--blue); }

.un-alert { font-size:13px; border-radius:10px; padding:12px 14px; line-height:1.5; }
.un-alert--error { background:#FEF2F2; border:1px solid #FECACA; color:#991B1B; }
.un-alert--warn { background:#FFFBEB; border:1px solid #FDE68A; color:#92400E; }
.un-alert--ok { background:#ECFDF5; border:1px solid #A7F3D0; color:#065F46; }

.un-complete { text-align:left; }
.un-complete__badge { width:56px; height:56px; border-radius:50%; margin:0 auto 6px; background:#ECFDF5;
  border:1px solid #A7F3D0; color:var(--ok); display:flex; align-items:center; justify-content:center; }
.un-phrase { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; padding:16px; background:var(--line-2); border:1px solid var(--line); border-radius:12px; }
.un-phrase__word { display:flex; align-items:center; gap:7px; font-size:13px; font-weight:600; color:var(--ink);
  background:#fff; border:1px solid var(--line); border-radius:7px; padding:7px 9px; font-family:ui-monospace,Menlo,monospace; }
.un-phrase__word em { font-style:normal; font-size:10px; color:var(--faint); font-family:'Inter',sans-serif; min-width:14px; }

@keyframes unSpin { to { transform:rotate(360deg); } }
@keyframes unFade { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:none; } }
.un-fade { animation:unFade .4s ease; }

@media (max-width:960px) { .un-auth { grid-template-columns:1fr; } .un-brand { display:none; } }
@media (max-width:560px) { .un-grid2 { grid-template-columns:1fr; } .un-phrase { grid-template-columns:repeat(2,1fr); } .un-reqs { grid-template-columns:1fr; } }
@media (prefers-reduced-motion:reduce) { .un-root *, .un-root *:before, .un-root *:after { animation-duration:.01ms !important; transition-duration:.01ms !important; } }
    `}</style>
  );
}

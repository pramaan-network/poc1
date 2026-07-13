"use client";

import { useEffect, useState } from "react";
import { API_URL } from "@/src/lib/config";
import type { AuthSession } from "./useAuthSession";
import type { AuthFieldConfig } from "./AuthShell";
import { AuthStyles, Field, Button, Alert, SectionLabel, PasswordInput, PasswordStrength } from "./AuthShell";
import { passwordScore, passwordValid } from "./validation";

/* ==========================================================================
   Shared account dialog for every portal: Profile (view + edit permitted
   business fields) and Change Password. Identity fields (username, role,
   account id, address) are read-only. Same design language everywhere.
   ========================================================================== */

interface AccountView {
  username: string;
  role: string;
  accountId: string;
  accountRef: string;
  profile: Record<string, string>;
  status: string;
  recoveryStatus: string;
  createdAt: string | null;
  lastLoginAt: string | null;
}

function fmt(d: string | null): string {
  if (!d) return "—";
  try { return new Date(d).toLocaleString(); } catch { return d; }
}

export function ProfileDialog({
  session,
  editableFields,
  onClose,
  onExpired,
}: {
  session: AuthSession;
  editableFields: AuthFieldConfig[];
  onClose: () => void;
  onExpired: () => void;
}) {
  const [tab, setTab] = useState<"profile" | "security">("profile");
  const [account, setAccount] = useState<AccountView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const authFetch = async (path: string, init?: RequestInit) => {
    const res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}`, ...(init?.headers || {}) },
    });
    if (res.status === 401) {
      onExpired();
      throw new Error("expired");
    }
    return res;
  };

  useEffect(() => {
    authFetch("/auth/me")
      .then((r) => r.json())
      .then((d) => (d.success ? setAccount(d.account) : setLoadError(d.error || "Could not load profile.")))
      .catch((e) => { if (e.message !== "expired") setLoadError("Could not load your profile."); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="un-root">
      <AuthStyles />
      <ProfileStyles />
      <div className="un-modal2" role="dialog" aria-modal="true" aria-label="Account" onClick={onClose}>
        <div className="un-modal2__panel" onClick={(e) => e.stopPropagation()}>
          <div className="un-modal2__head">
            <div>
              <p className="un-modal2__title">Account</p>
              <p className="un-modal2__sub">{account?.username || session.username}</p>
            </div>
            <button className="un-btn un-btn--ghost un-btn--sm" onClick={onClose}>Close</button>
          </div>

          <div className="un-tabs" style={{ margin: "16px 24px 0" }}>
            <button className={`un-tab ${tab === "profile" ? "is-active" : ""}`} onClick={() => setTab("profile")}>Profile</button>
            <button className={`un-tab ${tab === "security" ? "is-active" : ""}`} onClick={() => setTab("security")}>Security</button>
          </div>

          <div className="un-modal2__body">
            {loadError && <Alert tone="error">{loadError}</Alert>}
            {tab === "profile" ? (
              <ProfileTab account={account} editableFields={editableFields} authFetch={authFetch} onSaved={setAccount} />
            ) : (
              <SecurityTab authFetch={authFetch} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ProfileTab({
  account, editableFields, authFetch, onSaved,
}: {
  account: AccountView | null;
  editableFields: AuthFieldConfig[];
  authFetch: (p: string, i?: RequestInit) => Promise<Response>;
  onSaved: (a: AccountView) => void;
}) {
  const [form, setForm] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  useEffect(() => { if (account) setForm({ ...account.profile }); }, [account]);
  if (!account) return <div className="un-skeleton-lines">{[0, 1, 2, 3].map((i) => <div key={i} />)}</div>;

  const dirty = editableFields.some((f) => (form[f.name] || "") !== (account.profile[f.name] || ""));

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const patch: Record<string, string> = {};
      editableFields.forEach((f) => (patch[f.name] = form[f.name] || ""));
      const res = await authFetch("/auth/profile", { method: "PATCH", body: JSON.stringify({ profile: patch }) });
      const data = await res.json();
      if (data.success) { onSaved({ ...account, profile: data.profile }); setMsg({ tone: "ok", text: "Profile updated." }); }
      else setMsg({ tone: "error", text: data.error || "Update failed." });
    } catch (e: any) { if (e.message !== "expired") setMsg({ tone: "error", text: "Update failed." }); }
    finally { setBusy(false); }
  };

  return (
    <>
      <SectionLabel>Account details</SectionLabel>
      <div className="un-readgrid">
        <ReadItem label="Username" value={account.username} />
        <ReadItem label="Role" value={account.role} />
        <ReadItem label="PRAMAAN Account ID" value={account.accountId} mono />
        <ReadItem label="Account status" value={account.status} badge />
        <ReadItem label="Created" value={fmt(account.createdAt)} />
        <ReadItem label="Last login" value={fmt(account.lastLoginAt)} />
        <ReadItem label="Account identifier" value={account.accountRef} mono span />
        <ReadItem label="Recovery status" value={account.recoveryStatus} badge />
      </div>

      {editableFields.length > 0 && (
        <>
          <SectionLabel>Editable details</SectionLabel>
          {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
          <div className="un-grid2">
            {editableFields.map((f) => (
              <div key={f.name} className={f.colSpan ? "un-col-span" : undefined}>
                <Field label={f.label} htmlFor={`p-${f.name}`}>
                  <input id={`p-${f.name}`} className="un-input" type={f.type === "email" ? "email" : "text"}
                    value={form[f.name] || ""} placeholder={f.placeholder}
                    onChange={(e) => setForm((s) => ({ ...s, [f.name]: e.target.value }))} />
                </Field>
              </div>
            ))}
          </div>
          <Button type="button" onClick={save} loading={busy} disabled={!dirty || busy} full>
            {busy ? "Saving…" : "Save changes"}
          </Button>
        </>
      )}
    </>
  );
}

function SecurityTab({ authFetch }: { authFetch: (p: string, i?: RequestInit) => Promise<Response> }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const pwScore = passwordScore(next);
  const pwOk = passwordValid(next);
  const confirmOk = confirm.length > 0 && confirm === next;
  const canSubmit = current && pwOk && confirmOk && next !== current && !busy;

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true); setMsg(null);
    try {
      const res = await authFetch("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword: current, newPassword: next, confirmPassword: confirm }),
      });
      const data = await res.json();
      if (data.success) { setMsg({ tone: "ok", text: "Password changed successfully." }); setCurrent(""); setNext(""); setConfirm(""); }
      else setMsg({ tone: "error", text: data.error || "Could not change password." });
    } catch (e: any) { if (e.message !== "expired") setMsg({ tone: "error", text: "Could not change password." }); }
    finally { setBusy(false); }
  };

  return (
    <>
      <SectionLabel>Change password</SectionLabel>
      <p className="un-form__lede" style={{ marginBottom: 4 }}>
        Your account, recovery phrase and records stay exactly the same — only your password changes.
      </p>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <Field label="Current password" htmlFor="cp-cur">
        <PasswordInput id="cp-cur" value={current} onChange={setCurrent} />
      </Field>
      <Field label="New password" htmlFor="cp-new">
        <PasswordInput id="cp-new" value={next} onChange={setNext} />
      </Field>
      <PasswordStrength score={pwScore} password={next} />
      {next && current && next === current && (
        <p className="un-field__msg un-field__msg--err">Choose a password different from your current one.</p>
      )}
      <Field label="Confirm new password" htmlFor="cp-confirm" valid={confirmOk}
        error={confirm.length > 0 && !confirmOk ? "Passwords don't match." : undefined}>
        <PasswordInput id="cp-confirm" value={confirm} onChange={setConfirm} />
      </Field>
      <Button type="button" onClick={submit} loading={busy} disabled={!canSubmit} full>
        {busy ? "Updating…" : "Update password"}
      </Button>
    </>
  );
}

function ReadItem({ label, value, mono, badge, span }: { label: string; value: string; mono?: boolean; badge?: boolean; span?: boolean }) {
  return (
    <div className={span ? "un-read-span" : undefined}>
      <p className="un-read__k">{label}</p>
      {badge ? <span className="un-read__badge">{value}</span>
        : <p className={`un-read__v ${mono ? "un-read__v--mono" : ""}`} title={value}>{value}</p>}
    </div>
  );
}

/* Trigger button portals can drop into any header — self-styled (inline) so it
   does not depend on the shared stylesheet being mounted. */
export function ProfileButton({ onClick, label = "Profile" }: { onClick: () => void; label?: string }) {
  return (
    <button
      onClick={onClick}
      aria-haspopup="dialog"
      style={{
        display: "inline-flex", alignItems: "center", gap: 7, padding: "7px 13px",
        fontSize: 12.5, fontWeight: 600, color: "#64748B", background: "transparent",
        border: "1.5px solid #E2E8F0", borderRadius: 8, cursor: "pointer", fontFamily: "inherit",
      }}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="8" r="4" /><path d="M4 21v-1a6 6 0 016-6h4a6 6 0 016 6v1" />
      </svg>
      {label}
    </button>
  );
}

function ProfileStyles() {
  return (
    <style>{`
.un-modal2 { position:fixed; inset:0; z-index:200; background:rgba(15,42,74,.55); backdrop-filter:blur(3px); display:flex; align-items:flex-start; justify-content:center; padding:6vh 24px; overflow-y:auto; }
.un-modal2__panel { background:var(--card); border-radius:16px; width:100%; max-width:600px; box-shadow:var(--shadow-lg); animation:unFade .25s ease; }
.un-modal2__head { display:flex; justify-content:space-between; align-items:center; padding:20px 24px; border-bottom:1px solid var(--line); }
.un-modal2__title { font-size:17px; font-weight:800; margin:0; }
.un-modal2__sub { font-size:12.5px; color:var(--muted); margin:2px 0 0; }
.un-modal2__body { padding:20px 24px 24px; display:flex; flex-direction:column; gap:16px; }
.un-readgrid { display:grid; grid-template-columns:1fr 1fr; gap:14px 20px; padding:16px; background:var(--line-2); border:1px solid var(--line); border-radius:12px; }
.un-read-span { grid-column:1 / -1; }
.un-read__k { font-size:10px; font-weight:700; color:var(--faint); letter-spacing:.06em; text-transform:uppercase; margin:0 0 3px; }
.un-read__v { font-size:13.5px; font-weight:600; color:var(--ink); margin:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.un-read__v--mono { font-family:ui-monospace,Menlo,monospace; font-size:12px; }
.un-read__badge { display:inline-block; font-size:11px; font-weight:700; color:#065F46; background:#D1FAE5; border:1px solid #A7F3D0; padding:3px 10px; border-radius:20px; text-transform:capitalize; }
.un-skeleton-lines { display:flex; flex-direction:column; gap:10px; }
.un-skeleton-lines > div { height:44px; border-radius:9px; background:linear-gradient(90deg,var(--line-2) 25%,#E9EEF5 37%,var(--line-2) 63%); background-size:400% 100%; animation:unShimmer2 1.3s ease infinite; }
@keyframes unShimmer2 { 0% { background-position:100% 0; } 100% { background-position:0 0; } }
.un-profilebtn { display:inline-flex; align-items:center; gap:7px; padding:7px 13px; font-size:12.5px; font-weight:600; color:var(--muted); background:transparent; border:1.5px solid var(--line); border-radius:8px; cursor:pointer; transition:background .15s, color .15s; }
.un-profilebtn:hover { background:var(--line-2); color:var(--ink); }
@media (max-width:560px) { .un-readgrid { grid-template-columns:1fr; } }
    `}</style>
  );
}

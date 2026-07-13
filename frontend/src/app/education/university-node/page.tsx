"use client";

import { API_URL } from "@/src/lib/config";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuthSession, type AuthSession } from "@/src/lib/auth/useAuthSession";
import {
  AuthShell,
  AuthStyles,
  Field,
  Button,
  Alert,
  SectionLabel,
  Logo,
  type AuthConfig,
} from "@/src/lib/auth/AuthShell";
import { ProfileDialog, ProfileButton } from "@/src/lib/auth/ProfileDialog";

/* ==========================================================================
   University Node — Validator Portal for PRAMAAN.
   Authentication is fully delegated to the shared AuthShell / useAuthSession.
   This file keeps ONLY the validator business workflow (apply → activate →
   register departments), authorized by the shared session token. No blockchain
   terminology is surfaced.
   ========================================================================== */

const UNIVERSITY_AUTH: AuthConfig = {
  role: "VALIDATOR",
  registerTitle: "Create your institution account",
  registerLede: "Takes about two minutes. You'll receive a one-time recovery phrase at the end.",
  brand: {
    productName: "PRAMAAN",
    portalName: "University Node",
    headline: {
      login: "Welcome back to your institution console.",
      register: "Bring your institution onto the trusted network.",
    },
    text: "Issue and manage verifiable academic credentials for your departments, backed by a national trust network — no technical setup required.",
    bullets: [
      "Register departments and manage issuing rights",
      "Track your institution's approval status in real time",
      "Review every credential issued under your institution",
    ],
  },
  fields: [
    { name: "organizationName", label: "Organization name", placeholder: "e.g. Delhi University", section: "Institution", colSpan: true },
    {
      name: "organizationType", label: "Organization type", type: "select", section: "Institution", colSpan: true,
      options: ["University", "Deemed University", "Autonomous College", "Affiliated College", "Institute of National Importance", "Research Institution", "Other"],
    },
    { name: "administratorName", label: "Administrator name", placeholder: "Full name", section: "Administrator", colSpan: true },
    { name: "administratorEmail", label: "Administrator email", type: "email", placeholder: "admin@institution.edu", section: "Administrator", colSpan: true },
  ],
};

const TOTAL_REQUIRED_SIGNATURES = 3;

interface Proposal {
  id?: string; applicant?: string; status?: string; domain?: string; data?: string; approvals?: string[];
}
interface Department {
  address: string; moniker?: string; coordinator?: string; email?: string; domain?: string; active?: boolean;
}

export default function UniversityNode() {
  const { session, ready, onAuthenticated, signOut } = useAuthSession("university_session");

  if (!ready) return <div style={{ minHeight: "100vh", background: "#F6F8FB" }} aria-busy="true" />;
  if (!session) return <AuthShell config={UNIVERSITY_AUTH} onAuthenticated={onAuthenticated} />;
  return <Dashboard session={session} onSignOut={signOut} />;
}

/* ============================== DASHBOARD ============================== */
const UNIVERSITY_EDITABLE = UNIVERSITY_AUTH.fields.filter((f) => f.type !== "select");

function Dashboard({ session, onSignOut }: { session: AuthSession; onSignOut: () => void }) {
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [validators, setValidators] = useState<{ address: string; isLive: boolean }[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selected, setSelected] = useState<Department | null>(null);
  const [showProfile, setShowProfile] = useState(false);

  const orgName = session.profile.organizationName || session.username;

  const myProposal = useMemo(
    () => proposals.find((p) => p.applicant === session.accountRef),
    [proposals, session.accountRef]
  );
  const hasApplied = !!myProposal;
  const approvals = myProposal?.approvals?.length || 0;
  const isApproved = approvals >= TOTAL_REQUIRED_SIGNATURES;
  const isLive =
    validators.find((v) => v.address === session.accountRef)?.isLive === true &&
    myProposal?.status === "ACTIVATED";
  const activeDomain = myProposal?.domain || "education";

  const fetchData = useCallback(async () => {
    try {
      const [vRes, pRes] = await Promise.all([fetch(`${API_URL}/validators`), fetch(`${API_URL}/proposals`)]);
      setValidators((await vRes.json()).validators || []);
      setProposals((await pRes.json()).proposals || []);
    } catch {
      /* transient */
    }
  }, []);

  useEffect(() => {
    fetchData();
    const t = setInterval(fetchData, 4000);
    return () => clearInterval(t);
  }, [fetchData]);

  const refreshDepartments = useCallback(() => {
    if (!isLive) return;
    fetch(`${API_URL}/issuers/${session.accountRef}`)
      .then((r) => r.json())
      .then((d) => setDepartments(d.issuers || []))
      .catch(() => {});
  }, [isLive, session.accountRef]);

  useEffect(() => { refreshDepartments(); }, [refreshDepartments]);

  return (
    <div className="un-root">
      <AuthStyles />
      <DashStyles />
      <header className="un-header">
        <div className="un-header__in">
          <div className="un-header__brand">
            <div className="un-header__mark"><Logo size={20} /></div>
            <div>
              <p className="un-header__title">University Node</p>
              <p className="un-header__sub">PRAMAAN Network</p>
            </div>
          </div>
          <div className="un-header__right">
            <StatusBadge tone={isLive ? "ok" : hasApplied ? "warn" : "neutral"}>
              {isLive ? "Active" : hasApplied ? "In review" : "Setup"}
            </StatusBadge>
            <div className="un-header__org">
              <span className="un-avatar">{orgName?.[0]?.toUpperCase() || "U"}</span>
              <div className="un-header__orgmeta">
                <span className="un-header__orgname">{orgName}</span>
                <span className="un-header__orgadmin">{session.profile.administratorName || ""}</span>
              </div>
            </div>
            <ProfileButton onClick={() => setShowProfile(true)} />
            <button className="un-btn un-btn--ghost un-btn--sm" onClick={onSignOut}>Sign out</button>
          </div>
        </div>
      </header>

      {showProfile && (
        <ProfileDialog session={session} editableFields={UNIVERSITY_EDITABLE}
          onClose={() => setShowProfile(false)} onExpired={onSignOut} />
      )}

      <main className="un-dash__main">
        <div className="un-dash__grid">
          <div className="un-dash__left">
            <SectionLabel>Institution status</SectionLabel>
            <div className="un-card">
              <div className="un-card__accent" style={{ background: isLive ? "var(--ok)" : hasApplied ? "var(--warn)" : "var(--navy)" }} />
              <div className="un-card__body">
                {!hasApplied ? (
                  <ApplyForm session={session} onChanged={fetchData} />
                ) : (
                  <StatusView session={session} myProposal={myProposal!} approvals={approvals}
                    isApproved={isApproved} isLive={isLive} onChanged={fetchData} />
                )}
              </div>
            </div>
          </div>

          <div className="un-dash__right">
            {isLive ? (
              <DepartmentsSection session={session} departments={departments} activeDomain={activeDomain}
                onRegistered={refreshDepartments} onView={setSelected} />
            ) : (
              <LockedState />
            )}
          </div>
        </div>
      </main>

      {selected && <RecordsModal department={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function ApplyForm({ session, onChanged }: { session: AuthSession; onChanged: () => void }) {
  const [m, setM] = useState({ moniker: "", website: "", accreditation_id: "", location: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = m.moniker.trim() && /^https?:\/\/.+/.test(m.website.trim());

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch(`${API_URL}/university/apply`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: session.token, domain: "education", data: JSON.stringify(m) }),
      });
      const data = await res.json();
      if (data.success) onChanged(); else setError(data.error || "Submission failed. Please try again.");
    } catch { setError("We couldn't reach the network. Please try again."); }
    finally { setBusy(false); }
  };

  return (
    <>
      <p className="un-card__lede">Submit your institution's details to request activation on the network. A network council reviews every application.</p>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="un-stack">
        <Field label="Institution name" htmlFor="a-name">
          <input id="a-name" className="un-input" placeholder="e.g. Delhi University" value={m.moniker} onChange={(e) => setM({ ...m, moniker: e.target.value })} />
        </Field>
        <Field label="Official website" htmlFor="a-web" error={m.website && !/^https?:\/\/.+/.test(m.website) ? "Include https://" : undefined}>
          <input id="a-web" className="un-input" placeholder="https://university.edu" value={m.website} onChange={(e) => setM({ ...m, website: e.target.value })} />
        </Field>
        <div className="un-grid2">
          <Field label="Accreditation ID" htmlFor="a-acc">
            <input id="a-acc" className="un-input" placeholder="NAAC-001" value={m.accreditation_id} onChange={(e) => setM({ ...m, accreditation_id: e.target.value })} />
          </Field>
          <Field label="City / State" htmlFor="a-loc">
            <input id="a-loc" className="un-input" placeholder="New Delhi" value={m.location} onChange={(e) => setM({ ...m, location: e.target.value })} />
          </Field>
        </div>
        <Button type="button" onClick={submit} loading={busy} disabled={!valid || busy} full>
          {busy ? "Submitting…" : "Submit application"}
        </Button>
      </div>
    </>
  );
}

function StatusView({
  myProposal, approvals, isApproved, isLive, session, onChanged,
}: {
  myProposal: Proposal; approvals: number; isApproved: boolean; isLive: boolean; session: AuthSession; onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pct = Math.min(100, (approvals / TOTAL_REQUIRED_SIGNATURES) * 100);
  let meta: Record<string, string> = {};
  try { meta = myProposal.data ? JSON.parse(myProposal.data) : {}; } catch { meta = {}; }

  const activate = async () => {
    setBusy(true); setError(null);
    try {
      const res = await fetch(`${API_URL}/university/activate`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: session.token, proposalId: myProposal.id }),
      });
      const data = await res.json();
      if (data.success) onChanged(); else setError(data.error || "Activation failed. Please try again.");
    } catch { setError("We couldn't reach the network. Please try again."); }
    finally { setBusy(false); }
  };

  return (
    <>
      <div className={`un-status un-status--${isLive ? "ok" : "warn"}`}>
        <div><p className="un-status__k">Status</p><p className="un-status__v">{isLive ? "Active" : "Under review"}</p></div>
        <div style={{ textAlign: "right" }}>
          <p className="un-status__k">Approvals</p>
          <p className="un-status__count">{approvals}<span>/{TOTAL_REQUIRED_SIGNATURES}</span></p>
        </div>
      </div>
      <div className="un-progress" role="progressbar" aria-valuenow={approvals} aria-valuemin={0} aria-valuemax={TOTAL_REQUIRED_SIGNATURES}>
        <div className="un-progress__bar" style={{ width: `${pct}%`, background: isApproved ? "var(--ok)" : "var(--warn)" }} />
      </div>
      <p className="un-progress__note">
        {isLive ? "Your institution is active and can register departments."
          : isApproved ? "Approved by the council — activate your institution to begin."
          : `Awaiting council review — ${TOTAL_REQUIRED_SIGNATURES - approvals} more approval${TOTAL_REQUIRED_SIGNATURES - approvals === 1 ? "" : "s"} needed.`}
      </p>
      {Object.keys(meta).length > 0 && (
        <div className="un-meta">
          {Object.entries(meta).map(([k, v]) => (
            <div key={k}><p className="un-meta__k">{k.replace(/_/g, " ")}</p><p className="un-meta__v" title={String(v)}>{String(v)}</p></div>
          ))}
        </div>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      {isApproved && !isLive && (
        <Button type="button" onClick={activate} loading={busy} disabled={busy} full variant="success">
          {busy ? "Activating…" : "Activate institution"}
        </Button>
      )}
    </>
  );
}

function DepartmentsSection({
  session, departments, activeDomain, onRegistered, onView,
}: {
  session: AuthSession; departments: Department[]; activeDomain: string; onRegistered: () => void; onView: (d: Department) => void;
}) {
  const [name, setName] = useState("");
  const [head, setHead] = useState("");
  const [email, setEmail] = useState("");
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const valid = name.trim() && ref.trim();

  const register = async () => {
    if (!valid || busy) return;
    setBusy(true); setError(null); setOk(false);
    try {
      const res = await fetch(`${API_URL}/university/add-issuer`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: session.token, issuerAddress: ref.trim(), domain: activeDomain,
          metadata: JSON.stringify({ moniker: name.trim(), coordinator: head.trim(), email: email.trim() }),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setOk(true); setName(""); setHead(""); setEmail(""); setRef(""); onRegistered();
        setTimeout(() => setOk(false), 3000);
      } else setError(data.error || "Registration failed. Please try again.");
    } catch { setError("We couldn't reach the network. Please try again."); }
    finally { setBusy(false); }
  };

  return (
    <>
      <SectionLabel>Register department</SectionLabel>
      <div className="un-card" style={{ marginBottom: 24 }}>
        <div className="un-card__accent" style={{ background: "var(--navy)" }} />
        <div className="un-card__body">
          {error && <Alert tone="error">{error}</Alert>}
          {ok && <Alert tone="ok">Department registered successfully.</Alert>}
          <div className="un-grid2">
            <div className="un-col-span">
              <Field label="Department name" htmlFor="d-name">
                <input id="d-name" className="un-input" placeholder="e.g. Faculty of Computer Applications" value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
            </div>
            <Field label="Head of department" htmlFor="d-head">
              <input id="d-head" className="un-input" placeholder="Full name" value={head} onChange={(e) => setHead(e.target.value)} />
            </Field>
            <Field label="Official email" htmlFor="d-email">
              <input id="d-email" className="un-input" type="email" placeholder="dept@university.edu" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <div className="un-col-span">
              <Field label="Department registration code" htmlFor="d-ref" hint="Provided to the department when they set up their issuing account.">
                <input id="d-ref" className="un-input un-input--mono" placeholder="Paste the department's code" value={ref} onChange={(e) => setRef(e.target.value)} />
              </Field>
            </div>
          </div>
          <Button type="button" onClick={register} loading={busy} disabled={!valid || busy} full>
            {busy ? "Registering…" : "Register department"}
          </Button>
        </div>
      </div>

      <div className="un-row un-row--between" style={{ marginBottom: 12 }}>
        <SectionLabel noMargin>Registered departments</SectionLabel>
        <span className="un-pill">{departments.length} department{departments.length !== 1 ? "s" : ""}</span>
      </div>

      {departments.length === 0 ? (
        <EmptyState title="No departments yet" text="Register your first department using the form above to start issuing credentials." />
      ) : (
        <div className="un-stack" style={{ gap: 12 }}>
          {departments.map((d, i) => (
            <div className="un-dept" key={i}>
              <div className="un-dept__top">
                <div className="un-row" style={{ gap: 8 }}>
                  <span className="un-tag">{d.domain || activeDomain}</span>
                  <span className="un-dept__idx">Department #{i + 1}</span>
                </div>
                <span className={`un-dot un-dot--${d.active !== false ? "ok" : "off"}`}>{d.active !== false ? "Active" : "Revoked"}</span>
              </div>
              <div className="un-dept__body">
                <div>
                  <p className="un-dept__name">{d.moniker || "Department"}</p>
                  <div className="un-row" style={{ gap: 24, flexWrap: "wrap" }}>
                    <Meta k="Head of dept" v={d.coordinator || "—"} />
                    <Meta k="Email" v={d.email || "—"} />
                  </div>
                </div>
                <div className="un-dept__actions">
                  <button className="un-btn un-btn--soft un-btn--sm" onClick={() => onView(d)}>View records</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function RecordsModal({ department, onClose }: { department: Department; onClose: () => void }) {
  const [docs, setDocs] = useState<any[] | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    fetch(`${API_URL}/documents?issuer=${department.address}`)
      .then((r) => r.json()).then((d) => setDocs(d.documents || [])).catch(() => setDocs([]));
  }, [department.address]);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="un-modal" role="dialog" aria-modal="true" aria-label="Issued records" onClick={onClose}>
      <div className="un-modal__panel un-slide" onClick={(e) => e.stopPropagation()}>
        <div className="un-modal__head">
          <div>
            <p className="un-modal__title">{department.moniker || "Department"}</p>
            <p className="un-modal__sub">Issued records</p>
          </div>
          <button ref={closeRef} className="un-btn un-btn--ghost un-btn--sm" onClick={onClose}>Close</button>
        </div>
        <div className="un-modal__body">
          {docs === null ? (
            <div className="un-skeletons">{[0, 1, 2].map((i) => <div className="un-skel" key={i} />)}</div>
          ) : docs.length === 0 ? (
            <EmptyState title="No records" text="This department hasn't issued any credentials yet." compact />
          ) : (
            <div className="un-stack" style={{ gap: 8 }}>
              {docs.map((doc, i) => (
                <div className="un-record" key={i}>
                  <div><p className="un-record__k">Record ID</p><p className="un-record__v">{doc.id}</p></div>
                  <span className="un-badge un-badge--ok">{doc.status || "Verified"}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---- Dashboard-only primitives ---- */
function StatusBadge({ tone, children }: { tone: "ok" | "warn" | "neutral"; children: React.ReactNode }) {
  return <span className={`un-sbadge un-sbadge--${tone}`}>{children}</span>;
}
function Meta({ k, v }: { k: string; v: string }) {
  return <div><p className="un-metasm__k">{k}</p><p className="un-metasm__v">{v}</p></div>;
}
function EmptyState({ title, text, compact }: { title: string; text: string; compact?: boolean }) {
  return (
    <div className={`un-empty ${compact ? "un-empty--compact" : ""}`}>
      <div className="un-empty__icon">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M8 4v5" /></svg>
      </div>
      <p className="un-empty__title">{title}</p>
      <p className="un-empty__text">{text}</p>
    </div>
  );
}
function LockedState() {
  return (
    <div className="un-locked">
      <div className="un-locked__icon">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" /></svg>
      </div>
      <p className="un-locked__title">Department management is locked</p>
      <p className="un-locked__text">Your institution needs {TOTAL_REQUIRED_SIGNATURES} council approvals and activation before you can register departments.</p>
    </div>
  );
}

/* ---- Dashboard-only styles (shared tokens/primitives come from AuthStyles) ---- */
function DashStyles() {
  return (
    <style>{`
.un-input--mono { font-family:ui-monospace,'SFMono-Regular',Menlo,monospace; font-size:13px; }
.un-header { position:sticky; top:0; z-index:50; background:rgba(255,255,255,.9); backdrop-filter:blur(8px); border-bottom:1px solid var(--line); }
.un-header__in { max-width:1280px; margin:0 auto; padding:14px 32px; display:flex; align-items:center; justify-content:space-between; }
.un-header__brand { display:flex; align-items:center; gap:12px; }
.un-header__mark { width:38px; height:38px; border-radius:9px; background:var(--navy); display:flex; align-items:center; justify-content:center; }
.un-header__title { font-size:15px; font-weight:700; margin:0; }
.un-header__sub { font-size:11px; color:var(--muted); margin:0; }
.un-header__right { display:flex; align-items:center; gap:14px; }
.un-header__org { display:flex; align-items:center; gap:10px; padding:5px 10px 5px 5px; border-radius:30px; }
.un-avatar { width:32px; height:32px; border-radius:50%; background:linear-gradient(135deg,var(--navy),var(--blue)); color:#fff; font-weight:700; font-size:13px; display:flex; align-items:center; justify-content:center; }
.un-header__orgmeta { display:flex; flex-direction:column; line-height:1.25; }
.un-header__orgname { font-size:13px; font-weight:700; }
.un-header__orgadmin { font-size:11px; color:var(--muted); }
.un-sbadge { font-size:11px; font-weight:700; padding:4px 11px; border-radius:20px; }
.un-sbadge--ok { background:#ECFDF5; color:#065F46; border:1px solid #A7F3D0; }
.un-sbadge--warn { background:#FFFBEB; color:#92400E; border:1px solid #FDE68A; }
.un-sbadge--neutral { background:var(--line-2); color:var(--muted); border:1px solid var(--line); }
.un-dash__main { max-width:1280px; margin:0 auto; padding:28px 32px; }
.un-dash__grid { display:grid; grid-template-columns:390px 1fr; gap:24px; align-items:start; }
.un-dash__left { position:sticky; top:96px; }
.un-card { background:var(--card); border:1px solid var(--line); border-radius:var(--radius); overflow:hidden; box-shadow:var(--shadow-sm); }
.un-card__accent { height:3px; }
.un-card__body { padding:24px; display:flex; flex-direction:column; gap:16px; }
.un-card__lede { font-size:13.5px; color:var(--muted); margin:0; }
.un-status { display:flex; justify-content:space-between; align-items:center; padding:14px 16px; border-radius:10px; }
.un-status--ok { background:#ECFDF5; border:1px solid #A7F3D0; }
.un-status--warn { background:#FFFBEB; border:1px solid #FDE68A; }
.un-status__k { font-size:10px; font-weight:700; color:var(--faint); letter-spacing:.08em; text-transform:uppercase; margin:0 0 3px; }
.un-status__v { font-size:15px; font-weight:700; margin:0; }
.un-status__count { font-size:22px; font-weight:800; margin:0; font-variant-numeric:tabular-nums; }
.un-status__count span { font-size:14px; color:var(--faint); font-weight:600; }
.un-progress { height:7px; background:var(--line-2); border-radius:5px; overflow:hidden; }
.un-progress__bar { height:100%; border-radius:5px; transition:width .5s ease; }
.un-progress__note { font-size:12.5px; color:var(--muted); margin:0; }
.un-meta { display:grid; grid-template-columns:1fr 1fr; gap:12px; padding:14px; background:var(--line-2); border-radius:10px; }
.un-meta__k { font-size:10px; color:var(--faint); font-weight:700; letter-spacing:.06em; text-transform:uppercase; margin:0 0 2px; }
.un-meta__v { font-size:13px; font-weight:600; margin:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.un-pill { font-size:12px; color:var(--muted); background:var(--card); border:1px solid var(--line); border-radius:20px; padding:4px 12px; font-weight:600; }
.un-dept { background:var(--card); border:1px solid var(--line); border-radius:var(--radius); overflow:hidden; box-shadow:var(--shadow-sm); transition:box-shadow .18s, border-color .18s; }
.un-dept:hover { box-shadow:var(--shadow); border-color:#CBD5E1; }
.un-dept__top { display:flex; justify-content:space-between; align-items:center; padding:9px 16px; background:var(--line-2); border-bottom:1px solid var(--line); }
.un-tag { font-size:10px; font-weight:700; color:var(--navy); background:#EFF6FF; padding:3px 8px; border-radius:5px; letter-spacing:.04em; text-transform:capitalize; }
.un-dept__idx { font-size:11px; color:var(--faint); }
.un-dot { font-size:11px; font-weight:600; display:inline-flex; align-items:center; gap:6px; }
.un-dot:before { content:''; width:7px; height:7px; border-radius:50%; }
.un-dot--ok { color:#065F46; } .un-dot--ok:before { background:var(--ok); }
.un-dot--off { color:#991B1B; } .un-dot--off:before { background:#EF4444; }
.un-dept__body { padding:18px; display:flex; justify-content:space-between; align-items:center; gap:16px; }
.un-dept__name { font-size:15px; font-weight:700; margin:0 0 8px; }
.un-metasm__k { font-size:10px; color:var(--faint); font-weight:700; letter-spacing:.05em; text-transform:uppercase; margin:0 0 2px; }
.un-metasm__v { font-size:13px; font-weight:600; margin:0; }
.un-dept__actions { flex-shrink:0; }
.un-empty { background:var(--card); border:1.5px dashed var(--line); border-radius:var(--radius); padding:48px 32px; text-align:center; }
.un-empty--compact { padding:32px 24px; border:none; }
.un-empty__icon { width:48px; height:48px; border-radius:12px; background:var(--line-2); color:var(--faint); display:flex; align-items:center; justify-content:center; margin:0 auto 14px; }
.un-empty__title { font-size:14px; font-weight:700; color:#475569; margin:0 0 4px; }
.un-empty__text { font-size:12.5px; color:var(--faint); margin:0 auto; max-width:300px; }
.un-locked { background:var(--card); border:1.5px dashed var(--line); border-radius:var(--radius); padding:72px 32px; text-align:center; }
.un-locked__icon { width:56px; height:56px; border-radius:50%; background:var(--line-2); color:var(--faint); display:flex; align-items:center; justify-content:center; margin:0 auto 16px; }
.un-locked__title { font-size:15px; font-weight:700; color:#475569; margin:0 0 8px; }
.un-locked__text { font-size:13px; color:var(--faint); margin:0 auto; max-width:340px; }
.un-modal { position:fixed; inset:0; z-index:100; background:rgba(15,42,74,.55); backdrop-filter:blur(3px); display:flex; align-items:center; justify-content:center; padding:24px; }
.un-modal__panel { background:var(--card); border-radius:16px; width:100%; max-width:640px; max-height:85vh; display:flex; flex-direction:column; overflow:hidden; box-shadow:var(--shadow-lg); }
.un-modal__head { display:flex; justify-content:space-between; align-items:center; padding:18px 24px; border-bottom:1px solid var(--line); }
.un-modal__title { font-size:16px; font-weight:700; margin:0; }
.un-modal__sub { font-size:12px; color:var(--muted); margin:2px 0 0; }
.un-modal__body { padding:20px 24px; overflow-y:auto; }
.un-record { display:flex; justify-content:space-between; align-items:center; padding:13px 16px; background:var(--line-2); border:1px solid var(--line); border-radius:10px; border-left:3px solid var(--navy); }
.un-record__k { font-size:10px; font-weight:700; color:var(--faint); letter-spacing:.06em; text-transform:uppercase; margin:0 0 2px; }
.un-record__v { font-size:13px; font-family:ui-monospace,Menlo,monospace; font-weight:600; margin:0; }
.un-badge { font-size:10px; font-weight:700; padding:3px 9px; border-radius:5px; }
.un-badge--ok { color:#065F46; background:#D1FAE5; }
.un-skeletons { display:flex; flex-direction:column; gap:10px; }
.un-skel { height:52px; border-radius:10px; background:linear-gradient(90deg,var(--line-2) 25%,#E9EEF5 37%,var(--line-2) 63%); background-size:400% 100%; animation:unShimmer 1.3s ease infinite; }
@keyframes unShimmer { 0% { background-position:100% 0; } 100% { background-position:0 0; } }
@keyframes unSlide { from { opacity:0; transform:translateY(12px) scale(.98); } to { opacity:1; transform:none; } }
.un-slide { animation:unSlide .28s cubic-bezier(.2,.8,.2,1); }
@media (max-width:960px) { .un-dash__grid { grid-template-columns:1fr; } .un-dash__left { position:static; } }
@media (max-width:560px) { .un-header__in, .un-dash__main { padding-left:16px; padding-right:16px; } .un-header__orgmeta { display:none; } .un-dept__body { flex-direction:column; align-items:stretch; } }
    `}</style>
  );
}

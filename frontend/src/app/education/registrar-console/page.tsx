"use client";
import { API_URL } from "@/src/lib/config";

import { useEffect, useState } from "react";
import { useAuthSession } from "@/src/lib/auth/useAuthSession";
import { AuthShell, type AuthConfig } from "@/src/lib/auth/AuthShell";
import { ProfileDialog, ProfileButton } from "@/src/lib/auth/ProfileDialog";

// Shared-auth configuration for the Registrar Console (ISSUER role). Keeps its
// own registration business fields; authentication itself is shared.
const REGISTRAR_AUTH: AuthConfig = {
    role: "ISSUER",
    registerTitle: "Create your PRAMAAN identity",
    registerLede: "Register as an issuer. You'll receive a one-time recovery phrase at the end.",
    brand: {
        productName: "PRAMAAN",
        portalName: "Registrar Console",
        headline: {
            login: "Welcome back, registrar.",
            register: "Create your PRAMAAN issuer identity.",
        },
        text: "Issue and manage verifiable academic certificates under your institution's trust network, once approved by your University.",
        bullets: [
            "Issue tamper-proof academic certificates",
            "Maintain a complete record of everything you issue",
            "Operate under your institution's verified authority",
        ],
    },
    fields: [
        { name: "fullName", label: "Full name", placeholder: "Full name", section: "Registrar", colSpan: true },
        { name: "officialEmail", label: "Official email", type: "email", placeholder: "registrar@institution.edu", section: "Registrar", colSpan: true },
    ],
};

export default function RegistrarConsole() {
    const { session, ready, onAuthenticated, signOut } = useAuthSession("issuer_session");
    const [issuerInfo, setIssuerInfo] = useState<any>(null);
    const [collegeInfo, setCollegeInfo] = useState<any>(null);
    const [documents, setDocuments] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [showProfile, setShowProfile] = useState(false);
    const [status, setStatus] = useState<"checking" | "pending" | "active">("checking");
    const [copied, setCopied] = useState(false);

    const [education, setEducation] = useState({
        owner: "",
        name: "",
        course: "",
        institute: "",
        year: "",
        grade: "",
    });

    // Student identity is resolved from the PRAMAAN ID — never typed by hand.
    const [studentLookup, setStudentLookup] = useState<{
        status: "idle" | "loading" | "found" | "notfound";
    }>({ status: "idle" });

    useEffect(() => {
        const pramaanId = education.owner.trim();
        if (!pramaanId || !session) {
            setStudentLookup({ status: "idle" });
            setEducation(e => (e.name ? { ...e, name: "" } : e));
            return;
        }
        setStudentLookup({ status: "loading" });
        const t = setTimeout(async () => {
            try {
                const res = await fetch(`${API_URL}/auth/lookup/${encodeURIComponent(pramaanId)}`, {
                    headers: { Authorization: `Bearer ${session.token}` },
                });
                const data = await res.json();
                if (data.success) {
                    setEducation(e => ({ ...e, name: data.name }));
                    setStudentLookup({ status: "found" });
                } else {
                    setEducation(e => ({ ...e, name: "" }));
                    setStudentLookup({ status: "notfound" });
                }
            } catch {
                setEducation(e => ({ ...e, name: "" }));
                setStudentLookup({ status: "notfound" });
            }
        }, 500);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [education.owner, session]);

    useEffect(() => {
        const fetchDetails = async () => {
            try {
                if (!session?.address) return;

                const r1 = await fetch(`${API_URL}/issuers`);
                const d1 = await r1.json();
                const basic = d1.issuers.find((i: any) => i.address === session.address);
                if (!basic) { setStatus("pending"); return; }

                const validatorAddress = basic.validator;

                const r2 = await fetch(`${API_URL}/issuers/${validatorAddress}`);
                const d2 = await r2.json();
                const dept = d2.issuers.find((i: any) => i.address === session.address);

                const r3 = await fetch(`${API_URL}/proposals`);
                const d3 = await r3.json();
                const proposal = d3.proposals.find((p: any) => p.applicant === validatorAddress);

                let meta: any = {};
                try { meta = proposal?.data ? JSON.parse(proposal.data) : {}; } catch { }

                setIssuerInfo(dept);
                setCollegeInfo({ address: validatorAddress, ...meta });
                setEducation(prev => ({ ...prev, institute: meta.moniker }));
                setStatus("active");
            } catch (err) {
                console.error("Failed to fetch details:", err);
                setStatus("pending");
            }
        };
        fetchDetails();
    }, [session]);

    useEffect(() => {
        if (!issuerInfo) return;
        fetch(`${API_URL}/documents?issuer=${issuerInfo.address}`)
            .then(r => r.json())
            .then(d => setDocuments(d.documents || []));
    }, [issuerInfo]);

    const issueCertificate = async () => {
        if (!issuerInfo || !session || studentLookup.status !== "found") return;
        setLoading(true);
        const docId = `CERT-${Math.floor(10000000 + Math.random() * 90000000)}`;
        try {
            const res = await fetch(`${API_URL}/issuer/docreg`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    id: docId,
                    owner: education.owner,
                    metadata: education,
                    type: "education",
                    token: session.token,
                    issuerAddress: session.address,
                }),
            });
            const data = await res.json();
            if (data.success) alert(`Certificate issued: ${docId}`);
        } catch {
            alert("Failed to issue certificate. Please try again.");
        }
        setLoading(false);
    };

    const handleLogout = () => signOut();

    // ── SHARED AUTHENTICATION ──────────────────────────────────────────────────
    if (!ready) return <div style={{ minHeight: "100vh", background: "#F6F8FB" }} aria-busy="true" />;
    if (!session) return <AuthShell config={REGISTRAR_AUTH} onAuthenticated={onAuthenticated} />;

    const copyPramaanId = async () => {
        try {
            await navigator.clipboard.writeText(session.pramaanId);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch { /* ignore */ }
    };

    // ── WAITING FOR UNIVERSITY APPROVAL ─────────────────────────────────────────
    if (status !== "active") {
        return (
            <div style={{ minHeight: "100vh", backgroundColor: "#F8F9FA", fontFamily: "'Inter', sans-serif", color: "#0F172A", display: "flex", flexDirection: "column" }}>
                <div style={{ backgroundColor: "#0F2A4A", padding: "8px 0", textAlign: "center" }}>
                    <p style={{ color: "#94A3B8", fontSize: 11, letterSpacing: "0.12em", margin: 0, fontWeight: 500 }}>
                        GOVERNMENT OF INDIA — PRAMAAN NETWORK — REGISTRAR CONSOLE
                    </p>
                </div>
                <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
                    <div style={{
                        width: "100%", maxWidth: 460, backgroundColor: "#fff",
                        border: "1px solid #E2E8F0", borderRadius: 12, overflow: "hidden",
                        boxShadow: "0 4px 16px rgba(15,23,42,0.08)"
                    }}>
                        <div style={{ height: 3, backgroundColor: "#D97706" }} />
                        <div style={{ padding: 32, textAlign: "center" }}>
                            <div style={{
                                width: 56, height: 56, borderRadius: "50%", margin: "0 auto 18px",
                                backgroundColor: "#FFFBEB", border: "1px solid #FDE68A",
                                display: "flex", alignItems: "center", justifyContent: "center"
                            }}>
                                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#D97706" strokeWidth="1.5">
                                    <circle cx="12" cy="12" r="9" />
                                    <path d="M12 7v5l3 3" />
                                </svg>
                            </div>
                            <p style={{ fontSize: 12, fontWeight: 700, color: "#92400E", letterSpacing: "0.06em", textTransform: "uppercase", margin: "0 0 6px" }}>
                                Identity Created
                            </p>
                            <h1 style={{ fontSize: 20, fontWeight: 700, margin: "0 0 10px", color: "#0F172A" }}>
                                Waiting for University Approval
                            </h1>
                            <p style={{ fontSize: 13, color: "#64748B", margin: "0 0 24px", lineHeight: 1.6 }}>
                                Your PRAMAAN identity has been created. You cannot issue documents until your University Administrator approves your request.
                            </p>

                            <div style={{ textAlign: "left", marginBottom: 20 }}>
                                <p style={labelStyle}>Your PRAMAAN ID</p>
                                <div style={{
                                    display: "flex", alignItems: "center", gap: 8,
                                    backgroundColor: "#F8FAFC", border: "1px solid #E2E8F0",
                                    borderRadius: 8, padding: "10px 12px"
                                }}>
                                    <span style={{ flex: 1, fontFamily: "monospace", fontSize: 12.5, color: "#0F172A", wordBreak: "break-all" }}>
                                        {session.pramaanId}
                                    </span>
                                    <button onClick={copyPramaanId} style={{
                                        flexShrink: 0, padding: "6px 12px", fontSize: 12, fontWeight: 600,
                                        border: "1px solid #E2E8F0", borderRadius: 6,
                                        backgroundColor: copied ? "#ECFDF5" : "#fff",
                                        color: copied ? "#065F46" : "#0F2A4A", cursor: "pointer"
                                    }}>
                                        {copied ? "Copied ✓" : "Copy PRAMAAN ID"}
                                    </button>
                                </div>
                                <p style={{ fontSize: 11.5, color: "#94A3B8", margin: "8px 0 0" }}>
                                    Provide this PRAMAAN ID to your University Administrator for approval.
                                </p>
                            </div>

                            <button onClick={handleLogout} style={{
                                padding: "9px 16px", fontSize: 12.5, fontWeight: 600,
                                border: "1px solid #E2E8F0", borderRadius: 6,
                                backgroundColor: "transparent", color: "#64748B", cursor: "pointer"
                            }}>
                                Sign out
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // ── MAIN CONSOLE ──────────────────────────────────────────────────────────
    return (
        <div style={{ minHeight: "100vh", backgroundColor: "#F8F9FA", fontFamily: "'Inter', sans-serif", color: "#0F172A" }}>

            {/* Top strip */}
            <div style={{ backgroundColor: "#0F2A4A", padding: "8px 0", textAlign: "center" }}>
                <p style={{ color: "#94A3B8", fontSize: 11, letterSpacing: "0.12em", margin: 0, fontWeight: 500 }}>
                    GOVERNMENT OF INDIA — PRAMAAN NETWORK — REGISTRAR CONSOLE
                </p>
            </div>

            {/* Header */}
            <header style={{
                position: "sticky", top: 0, zIndex: 50,
                backgroundColor: "#fff",
                borderBottom: "1px solid #E2E8F0",
                boxShadow: "0 1px 3px rgba(0,0,0,0.05)"
            }}>
                <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 32px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 0" }}>
                        {/* Left: Logo + University name */}
                        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                            <div style={{
                                width: 40, height: 40, backgroundColor: "#0F2A4A",
                                borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0
                            }}>
                                <svg width="22" height="22" viewBox="0 0 28 28" fill="none">
                                    <circle cx="14" cy="6" r="4" fill="#F59E0B" />
                                    <rect x="2" y="22" width="24" height="3" rx="1.5" fill="#CBD5E1" />
                                    <rect x="5" y="12" width="3" height="10" rx="1" fill="#CBD5E1" />
                                    <rect x="12.5" y="10" width="3" height="12" rx="1" fill="#CBD5E1" />
                                    <rect x="20" y="12" width="3" height="10" rx="1" fill="#CBD5E1" />
                                </svg>
                            </div>
                            <div>
                                <p style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "#0F172A" }}>
                                    {collegeInfo?.moniker || "University"}
                                </p>
                                <p style={{ fontSize: 11, color: "#64748B", margin: 0 }}>
                                    Registrar Console  ·  {issuerInfo?.moniker || "Department"}
                                </p>
                            </div>
                        </div>

                        {/* Right: User + Logout */}
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                            <div style={{
                                display: "flex", alignItems: "center", gap: 8,
                                backgroundColor: "#ECFDF5",
                                border: "1px solid #A7F3D0",
                                borderRadius: 6, padding: "6px 12px"
                            }}>
                                <span style={{ width: 7, height: 7, borderRadius: "50%", backgroundColor: "#059669", display: "inline-block" }} />
                                <span style={{ fontSize: 12, fontWeight: 600, color: "#065F46" }}>
                                    {issuerInfo?.coordinator || session.profile?.registrarName || session.username}
                                </span>
                            </div>
                            <ProfileButton onClick={() => setShowProfile(true)} />
                            <button onClick={handleLogout} style={{
                                padding: "7px 14px", fontSize: 12, fontWeight: 600,
                                border: "1px solid #E2E8F0", borderRadius: 6,
                                backgroundColor: "transparent", color: "#64748B", cursor: "pointer"
                            }}>
                                Sign Out
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            {showProfile && (
                <ProfileDialog
                    session={session}
                    editableFields={REGISTRAR_AUTH.fields}
                    onClose={() => setShowProfile(false)}
                    onExpired={handleLogout}
                />
            )}

            <main style={{ maxWidth: 1200, margin: "0 auto", padding: "28px 32px" }}>

                {/* University + Department Info Bar */}
                <div style={{
                    display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 28
                }}>
                    {/* University card */}
                    <div style={{
                        backgroundColor: "#fff",
                        border: "1px solid #E2E8F0",
                        borderRadius: 8,
                        overflow: "hidden"
                    }}>
                        <div style={{ height: 3, backgroundColor: "#0F2A4A" }} />
                        <div style={{ padding: "16px 20px" }}>
                            <p style={sectionLabel}>Institution</p>
                            <p style={{ fontSize: 17, fontWeight: 700, margin: "4px 0 10px", color: "#0F172A" }}>
                                {collegeInfo?.moniker || "—"}
                            </p>
                            <div style={{ display: "flex", gap: 20 }}>
                                <MetaItem label="Accreditation ID" value={collegeInfo?.accreditation_id || "—"} />
                                <MetaItem label="Location" value={collegeInfo?.location || "—"} />
                                <MetaItem label="Website" value={collegeInfo?.website || "—"} link />
                            </div>
                        </div>
                    </div>

                    {/* Department card */}
                    <div style={{
                        backgroundColor: "#fff",
                        border: "1px solid #E2E8F0",
                        borderRadius: 8,
                        overflow: "hidden"
                    }}>
                        <div style={{ height: 3, backgroundColor: "#1D4ED8" }} />
                        <div style={{ padding: "16px 20px" }}>
                            <p style={sectionLabel}>Department</p>
                            <p style={{ fontSize: 17, fontWeight: 700, margin: "4px 0 10px", color: "#0F172A" }}>
                                {issuerInfo?.moniker || "—"}
                            </p>
                            <div style={{ display: "flex", gap: 20 }}>
                                <MetaItem label="Head of Dept" value={issuerInfo?.coordinator || "—"} />
                                <MetaItem label="Email" value={issuerInfo?.email || "—"} mono />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Grid */}
                <div style={{ display: "grid", gridTemplateColumns: "380px 1fr", gap: 24 }}>

                    {/* Issue Certificate Form */}
                    <div>
                        <p style={{ ...sectionLabel, marginBottom: 12 }}>Issue Certificate</p>
                        <div style={{
                            backgroundColor: "#fff",
                            border: "1px solid #E2E8F0",
                            borderRadius: 8,
                            overflow: "hidden"
                        }}>
                            <div style={{ height: 3, backgroundColor: "#0F2A4A" }} />
                            <div style={{ padding: 24 }}>
                                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                                    {/* Student PRAMAAN ID — the source of truth for the student's identity */}
                                    <div>
                                        <label style={labelStyle}>Student PRAMAAN ID</label>
                                        <input
                                            placeholder="Enter student's PRAMAAN ID"
                                            style={inputStyle}
                                            value={education.owner}
                                            onChange={e => setEducation({ ...education, owner: e.target.value })}
                                        />
                                        {studentLookup.status === "loading" && (
                                            <p style={{ fontSize: 11, color: "#94A3B8", margin: "5px 0 0" }}>Looking up student…</p>
                                        )}
                                        {studentLookup.status === "found" && (
                                            <p style={{ fontSize: 11, color: "#059669", fontWeight: 600, margin: "5px 0 0" }}>✓ Student Found</p>
                                        )}
                                        {studentLookup.status === "notfound" && (
                                            <p style={{ fontSize: 11, color: "#DC2626", fontWeight: 600, margin: "5px 0 0" }}>
                                                No student found with this PRAMAAN ID.
                                            </p>
                                        )}
                                    </div>

                                    {/* Student Full Name — resolved from the PRAMAAN ID, never typed by hand */}
                                    <div>
                                        <label style={labelStyle}>Student Full Name</label>
                                        <input
                                            value={education.name}
                                            readOnly
                                            placeholder="Resolved from PRAMAAN ID"
                                            style={{ ...inputStyle, backgroundColor: "#F8FAFC", color: "#94A3B8", cursor: "not-allowed" }}
                                        />
                                    </div>

                                    {[
                                        { field: "course", label: "Programme / Course", placeholder: "e.g. B.Tech Computer Science" },
                                        { field: "year", label: "Year of Passing", placeholder: "e.g. 2024" },
                                        { field: "grade", label: "Grade / CGPA", placeholder: "e.g. A+ or 9.2" },
                                    ].map(({ field, label, placeholder }) => (
                                        <div key={field}>
                                            <label style={labelStyle}>{label}</label>
                                            <input
                                                placeholder={placeholder}
                                                style={inputStyle}
                                                value={(education as any)[field]}
                                                onChange={e => setEducation({ ...education, [field]: e.target.value })}
                                            />
                                        </div>
                                    ))}

                                    {/* Institute (pre-filled, read-only) */}
                                    <div>
                                        <label style={labelStyle}>Institution (auto-filled)</label>
                                        <input
                                            value={education.institute || ""}
                                            readOnly
                                            style={{ ...inputStyle, backgroundColor: "#F8FAFC", color: "#94A3B8", cursor: "not-allowed" }}
                                        />
                                    </div>

                                    <button
                                        onClick={issueCertificate}
                                        disabled={loading || studentLookup.status !== "found"}
                                        style={{
                                            marginTop: 4,
                                            width: "100%",
                                            padding: "11px 0",
                                            fontSize: 13,
                                            fontWeight: 600,
                                            letterSpacing: "0.03em",
                                            backgroundColor: (loading || studentLookup.status !== "found") ? "#94A3B8" : "#0F2A4A",
                                            color: "#fff",
                                            border: "none",
                                            borderRadius: 6,
                                            cursor: (loading || studentLookup.status !== "found") ? "not-allowed" : "pointer",
                                            transition: "background 0.15s"
                                        }}
                                    >
                                        {loading ? "Recording to blockchain..." : "Issue & Sign Certificate"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Document Ledger */}
                    <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                            <p style={{ ...sectionLabel, margin: 0 }}>Issued Records</p>
                            <span style={{
                                fontSize: 12, color: "#64748B",
                                backgroundColor: "#F1F5F9",
                                border: "1px solid #E2E8F0",
                                borderRadius: 20, padding: "3px 10px", fontWeight: 500
                            }}>
                                {documents.length} record{documents.length !== 1 ? "s" : ""}
                            </span>
                        </div>

                        <div style={{
                            backgroundColor: "#fff",
                            border: "1px solid #E2E8F0",
                            borderRadius: 8,
                            overflow: "hidden"
                        }}>
                            {/* Table header */}
                            <div style={{
                                display: "grid",
                                gridTemplateColumns: "2fr 2fr 1fr 1fr 120px",
                                padding: "10px 20px",
                                backgroundColor: "#F8FAFC",
                                borderBottom: "1px solid #E2E8F0"
                            }}>
                                {["Student Name", "Programme", "Year", "Grade", "Status"].map(h => (
                                    <span key={h} style={{ fontSize: 10, fontWeight: 700, color: "#94A3B8", letterSpacing: "0.07em" }}>
                                        {h.toUpperCase()}
                                    </span>
                                ))}
                            </div>

                            {/* Table body */}
                            <div style={{ maxHeight: 520, overflowY: "auto" }}>
                                {documents.length === 0 ? (
                                    <div style={{ padding: "64px 0", textAlign: "center" }}>
                                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#CBD5E1" strokeWidth="1.5" style={{ margin: "0 auto 10px", display: "block" }}>
                                            <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                        </svg>
                                        <p style={{ fontSize: 13, color: "#94A3B8", margin: "0 0 4px", fontWeight: 500 }}>No records yet</p>
                                        <p style={{ fontSize: 12, color: "#CBD5E1", margin: 0 }}>Issued certificates will appear here</p>
                                    </div>
                                ) : documents.map((d, i) => {
                                    const meta = typeof d.metadata === "string" ? JSON.parse(d.metadata) : d.metadata || {};
                                    return (
                                        <div
                                            key={i}
                                            style={{
                                                display: "grid",
                                                gridTemplateColumns: "2fr 2fr 1fr 1fr 120px",
                                                padding: "14px 20px",
                                                borderBottom: "1px solid #F1F5F9",
                                                alignItems: "center",
                                                transition: "background 0.12s"
                                            }}
                                            onMouseEnter={e => (e.currentTarget.style.backgroundColor = "#FAFBFC")}
                                            onMouseLeave={e => (e.currentTarget.style.backgroundColor = "transparent")}
                                        >
                                            <div>
                                                <p style={{ fontSize: 13, fontWeight: 600, margin: 0, color: "#0F172A" }}>{meta.name || "—"}</p>
                                                <p style={{ fontSize: 10, fontFamily: "monospace", color: "#94A3B8", margin: "2px 0 0" }}>
                                                    {d.id?.slice(0, 20)}...
                                                </p>
                                            </div>
                                            <p style={{ fontSize: 12, color: "#475569", margin: 0 }}>{meta.course || "—"}</p>
                                            <p style={{ fontSize: 12, color: "#475569", margin: 0 }}>{meta.year || "—"}</p>
                                            <p style={{ fontSize: 12, fontWeight: 600, color: "#0F172A", margin: 0 }}>{meta.grade || "—"}</p>
                                            <div>
                                                <span style={{
                                                    fontSize: 10, fontWeight: 700,
                                                    color: "#065F46", backgroundColor: "#D1FAE5",
                                                    padding: "3px 8px", borderRadius: 4,
                                                    letterSpacing: "0.04em"
                                                }}>
                                                    Verified
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            <style>{`
                * { box-sizing: border-box; }
                input::placeholder { color: #94A3B8; }
                input:focus { outline: none; border-color: #0F2A4A !important; }
            `}</style>
        </div>
    );
}

// ── Shared style tokens ────────────────────────────────────────────────────
const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: 11,
    fontWeight: 600,
    color: "#64748B",
    marginBottom: 5,
    letterSpacing: "0.04em"
};

const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "9px 12px",
    fontSize: 13,
    border: "1px solid #E2E8F0",
    borderRadius: 6,
    backgroundColor: "#FAFAFA",
    color: "#0F172A",
    transition: "border-color 0.15s",
    boxSizing: "border-box"
};

const sectionLabel: React.CSSProperties = {
    fontSize: 11,
    fontWeight: 700,
    color: "#94A3B8",
    letterSpacing: "0.1em",
    margin: 0,
    textTransform: "uppercase" as const
};

function MetaItem({ label, value, link = false, mono = false }: {
    label: string; value: string; link?: boolean; mono?: boolean;
}) {
    return (
        <div>
            <p style={{ fontSize: 10, color: "#94A3B8", fontWeight: 600, margin: "0 0 2px", letterSpacing: "0.06em" }}>
                {label.toUpperCase()}
            </p>
            {link
                ? <a href="#" style={{ fontSize: 12, fontWeight: 600, color: "#1D4ED8", textDecoration: "underline" }}>{value}</a>
                : <p style={{ fontSize: 12, fontWeight: 600, color: "#0F172A", margin: 0, fontFamily: mono ? "monospace" : "inherit" }}>{value}</p>
            }
        </div>
    );
}
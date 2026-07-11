"use client";

import { useEffect, useState } from "react";

export default function RegistrarConsole() {
    const [session, setSession] = useState<any>(null);
    const [issuerInfo, setIssuerInfo] = useState<any>(null);
    const [collegeInfo, setCollegeInfo] = useState<any>(null);
    const [documents, setDocuments] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [name, setName] = useState("");
    const [passphrase, setPassphrase] = useState("");
    const [created, setCreated] = useState<any>(null);

    const [education, setEducation] = useState({
        owner: "",
        name: "",
        course: "",
        institute: "",
        year: "",
        grade: "",
    });

    useEffect(() => {
        const stored = localStorage.getItem("issuer");
        if (stored) setSession(JSON.parse(stored));
    }, []);

    useEffect(() => {
        const fetchDetails = async () => {
            try {
                if (!session?.address) return;

                const r1 = await fetch("process.env.NEXT_PUBLIC_API/issuers");
                const d1 = await r1.json();
                const basic = d1.issuers.find((i: any) => i.address === session.address);
                if (!basic) return;

                const validatorAddress = basic.validator;

                const r2 = await fetch(`process.env.NEXT_PUBLIC_API/issuers/${validatorAddress}`);
                const d2 = await r2.json();
                const dept = d2.issuers.find((i: any) => i.address === session.address);

                const r3 = await fetch("process.env.NEXT_PUBLIC_API/proposals");
                const d3 = await r3.json();
                const proposal = d3.proposals.find((p: any) => p.applicant === validatorAddress);

                let meta: any = {};
                try { meta = proposal?.data ? JSON.parse(proposal.data) : {}; } catch { }

                setIssuerInfo(dept);
                setCollegeInfo({ address: validatorAddress, ...meta });
                setEducation(prev => ({ ...prev, institute: meta.moniker }));
            } catch (err) {
                console.error("Failed to fetch details:", err);
            }
        };
        fetchDetails();
    }, [session]);

    useEffect(() => {
        if (!issuerInfo) return;
        fetch(`process.env.NEXT_PUBLIC_API/documents?issuer=${issuerInfo.address}`)
            .then(r => r.json())
            .then(d => setDocuments(d.documents || []));
    }, [issuerInfo]);

    const issueCertificate = async () => {
        if (!issuerInfo) return;
        setLoading(true);
        const docId = `CERT-${Math.floor(10000000 + Math.random() * 90000000)}`;
        try {
            const res = await fetch("process.env.NEXT_PUBLIC_API/issuer/docreg", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    id: docId,
                    owner: education.owner,
                    metadata: education,
                    type: "education",
                    issuerName: session.name,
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

    const handleLogin = async () => {
        const res = await fetch("process.env.NEXT_PUBLIC_API/issuer/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, passphrase }),
        });
        const data = await res.json();
        if (data.success) {
            setSession(data);
            localStorage.setItem("issuer", JSON.stringify(data));
        }
    };

    const handleLogout = () => {
        localStorage.removeItem("issuer");
        setSession(null);
    };

    // ── LOGIN SCREEN ──────────────────────────────────────────────────────────
    if (!session) {
        return (
            <div style={{
                minHeight: "100vh",
                backgroundColor: "#F8F9FA",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 24,
                fontFamily: "'Inter', sans-serif"
            }}>
                {/* Top bar */}
                <div style={{
                    position: "fixed", top: 0, left: 0, right: 0,
                    backgroundColor: "#0F2A4A",
                    padding: "8px 0",
                    textAlign: "center",
                    zIndex: 10
                }}>
                    <p style={{ color: "#94A3B8", fontSize: 11, letterSpacing: "0.12em", margin: 0, fontWeight: 500 }}>
                        GOVERNMENT OF INDIA — PRAMAAN NETWORK — REGISTRAR ACCESS PORTAL
                    </p>
                </div>

                <div style={{
                    backgroundColor: "#fff",
                    border: "1px solid #E2E8F0",
                    borderRadius: 8,
                    width: "100%",
                    maxWidth: 400,
                    overflow: "hidden",
                    boxShadow: "0 4px 24px rgba(0,0,0,0.07)"
                }}>
                    {/* Card header band */}
                    <div style={{ height: 4, backgroundColor: "#0F2A4A" }} />

                    <div style={{ padding: 36 }}>
                        {/* Logo */}
                        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 32 }}>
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
                                <p style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "#0F172A" }}>Pramaan Portal</p>
                                <p style={{ fontSize: 11, color: "#64748B", margin: 0 }}>Registrar Sign In</p>
                            </div>
                        </div>

                        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                            <div>
                                <label style={labelStyle}>Username</label>
                                <input
                                    type="text"
                                    placeholder="Enter your username"
                                    onChange={e => setName(e.target.value)}
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Password</label>
                                <input
                                    type="password"
                                    placeholder="Enter your password"
                                    onChange={e => setPassphrase(e.target.value)}
                                    style={inputStyle}
                                    onKeyDown={e => e.key === "Enter" && handleLogin()}
                                />
                            </div>
                            <button
                                onClick={handleLogin}
                                style={{
                                    marginTop: 8,
                                    width: "100%",
                                    padding: "11px 0",
                                    fontSize: 13,
                                    fontWeight: 600,
                                    letterSpacing: "0.04em",
                                    backgroundColor: "#0F2A4A",
                                    color: "#fff",
                                    border: "none",
                                    borderRadius: 6,
                                    cursor: "pointer",
                                }}
                            >
                                Sign In
                            </button>
                            <button
                                onClick={async () => {
                                    const res = await fetch("process.env.NEXT_PUBLIC_API/issuer/create", { method: "POST" });
                                    const data = await res.json();
                                    if (data.success) setCreated(data);
                                }}
                                className="border-2 border-[#002147] text-[#002147] py-4 font-black uppercase text-[10px] tracking-widest hover:bg-slate-50 transition-all"
                            >
                                Initialize ID
                            </button>
                        </div>

                        {created && (
                            <div className="mt-6 p-4 bg-slate-900 border-b-4 border-emerald-500 font-mono text-[10px] space-y-3 text-white">
                                <div><p className="text-slate-500 uppercase">Address:</p><p className="text-emerald-400 font-bold break-all">{created.address}</p></div>
                                <div><p className="text-slate-500 uppercase">Passphrase:</p><p className="text-blue-300 font-bold italic">{created.passphrase}</p></div>
                                <div className="text-[8px] text-slate-400 italic mt-2 opacity-60 uppercase">Save Mnemonic Safely: {created.mnemonic}</div>
                            </div>
                        )}

                        <p style={{ fontSize: 11, color: "#94A3B8", textAlign: "center", marginTop: 24, marginBottom: 0 }}>
                            Access is restricted to authorised personnel only.
                        </p>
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
                                    {issuerInfo?.coordinator || session.name}
                                </span>
                            </div>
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
                                    {[
                                        { field: "owner", label: "Student ID / Wallet Address", placeholder: "Enter student ID" },
                                        { field: "name", label: "Student Full Name", placeholder: "Enter full name" },
                                        { field: "course", label: "Programme / Course", placeholder: "e.g. B.Tech Computer Science" },
                                        { field: "year", label: "Year of Passing", placeholder: "e.g. 2024" },
                                        { field: "grade", label: "Grade / CGPA", placeholder: "e.g. A+ or 9.2" },
                                    ].map(({ field, label, placeholder }) => (
                                        <div key={field}>
                                            <label style={labelStyle}>{label}</label>
                                            <input
                                                placeholder={placeholder}
                                                style={inputStyle}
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
                                        disabled={loading}
                                        style={{
                                            marginTop: 4,
                                            width: "100%",
                                            padding: "11px 0",
                                            fontSize: 13,
                                            fontWeight: 600,
                                            letterSpacing: "0.03em",
                                            backgroundColor: loading ? "#94A3B8" : "#0F2A4A",
                                            color: "#fff",
                                            border: "none",
                                            borderRadius: 6,
                                            cursor: loading ? "not-allowed" : "pointer",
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
"use client";
import { API_URL } from "@/src/lib/config";

import { useEffect, useState, useMemo } from "react";

type AuthorityKey = "authority1" | "authority2" | "authority3";

// `address` is used only to match this authority against the on-chain
// `approvals` list returned by /proposals — it is never rendered.
const AUTHORITIES: Record<AuthorityKey, { label: string; accent: string; address: string }> = {
    authority1: { label: "Authority 1", accent: "#B45309", address: "pramaan1ul7jfgh3pluh9vdr3lqm2fpgxun6fxxa2gnnla" },
    authority2: { label: "Authority 2", accent: "#1D4ED8", address: "pramaan1h5vtwk0qnamsl0jyymza5rngfe5zna82v4umqn" },
    authority3: { label: "Authority 3", accent: "#065F46", address: "pramaan1rttr7ujx6d3tknrm4kyga4urmevx6lar7ns44z" },
};

export default function MoEPortal() {
    const [proposals, setProposals] = useState<any[]>([]);
    const [activeAuth, setActiveAuth] = useState<AuthorityKey>("authority1");
    const [loading, setLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "ACTIVE">("ALL");

    const fetchProposals = async () => {
        try {
            const pRes = await fetch(`${API_URL}/proposals`);
            const pData = await pRes.json();
            const rawProposals = pData.proposals || [];

            const vRes = await fetch(`${API_URL}/validators`);
            const vData = await vRes.json();
            const liveValidators = vData.validators || [];

            const enriched = rawProposals.map((prop: any) => {
                const liveMatch = liveValidators.find((v: any) => v.address.trim() === prop.applicant.trim());
                return {
                    ...prop,
                    address: prop.applicant,
                    isLive: liveMatch?.isLive || prop.status === "ACTIVATED",
                };
            });
            setProposals(enriched);
        } catch (e) { console.error("Fetch error:", e); }
    };

    const approveProposal = async (proposalId: string) => {
        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/authority/approve`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    authority: activeAuth,
                    proposalId
                })
            });
            const data = await res.json();
            if (data.success) {
                alert(`Approval recorded by ${AUTHORITIES[activeAuth].label}`);
                fetchProposals();
            } else {
                alert(`Error: ${data.error}`);
            }
        } catch (e) { console.error("Approval failed", e); }
        setLoading(false);
    };

    const filtered = useMemo(() => {
        const q = searchQuery.toLowerCase().trim().split(" ");

        return proposals.filter(p => {

            let details: any = null;
            try {
                details = p.data ? JSON.parse(p.data) : null;
            } catch { }

            const fields = [
                p.isLive ? "active validator" : "pending approval",
                `proposal ${p.id}`,
                String(p.id),
                p.moniker || "",
                details?.moniker || "",
                details?.website || "",
                details?.accreditation_id || "",
                details?.location || "",
                p.domain || ""
            ];

            const matchSearch = q.every(word =>
                fields.some(field => field.toLowerCase().includes(word))
            );

            const matchStatus =
                statusFilter === "ALL" ||
                (statusFilter === "ACTIVE" ? p.isLive : !p.isLive);

            return matchSearch && matchStatus;
        });
    }, [proposals, searchQuery, statusFilter]);

    useEffect(() => {
        fetchProposals();
        const interval = setInterval(fetchProposals, 4000);
        return () => clearInterval(interval);
    }, []);

    const auth = AUTHORITIES[activeAuth];

    return (
        <div style={{
            minHeight: "100vh",
            backgroundColor: "#F8F9FA",
            fontFamily: "'Inter', sans-serif",
            color: "#0F172A"
        }}>

            {/* Top Bar */}
            <div style={{
                backgroundColor: "#0F2A4A",
                padding: "8px 0",
                textAlign: "center"
            }}>
                <p style={{ color: "#94A3B8", fontSize: 11, letterSpacing: "0.12em", margin: 0, fontWeight: 500 }}>
                    PRAMAAN NETWORK — AUTHORITY PORTAL
                </p>
            </div>

            {/* Header */}
            <header style={{
                position: "sticky",
                top: 0,
                zIndex: 50,
                backgroundColor: "#fff",
                borderBottom: "1px solid #E2E8F0",
                boxShadow: "0 1px 3px rgba(0,0,0,0.06)"
            }}>
                <div style={{ maxWidth: 1320, margin: "0 auto", padding: "0 32px" }}>
                    {/* Main header row */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 0" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                            {/* Emblem */}
                            <div style={{
                                width: 48, height: 48,
                                backgroundColor: "#0F2A4A",
                                borderRadius: 4,
                                display: "flex", alignItems: "center", justifyContent: "center",
                                flexShrink: 0
                            }}>
                                <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                                    <circle cx="14" cy="6" r="4" fill="#F59E0B" />
                                    <rect x="2" y="22" width="24" height="3" rx="1.5" fill="#CBD5E1" />
                                    <rect x="5" y="12" width="3" height="10" rx="1" fill="#CBD5E1" />
                                    <rect x="12.5" y="10" width="3" height="12" rx="1" fill="#CBD5E1" />
                                    <rect x="20" y="12" width="3" height="10" rx="1" fill="#CBD5E1" />
                                </svg>
                            </div>
                            <div>
                                <h1 style={{ fontSize: 20, fontWeight: 700, letterSpacing: "-0.3px", margin: 0, color: "#0F172A" }}>
                                    Authority Portal
                                </h1>
                                <p style={{ fontSize: 11, color: "#64748B", margin: "2px 0 0", letterSpacing: "0.05em" }}>
                                    University Approval & Registry
                                </p>
                            </div>
                        </div>

                        {/* Authority Switcher */}
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span style={{ fontSize: 11, color: "#64748B", fontWeight: 500, marginRight: 4 }}>SIGNING AS</span>
                            <div style={{
                                display: "flex",
                                border: "1px solid #E2E8F0",
                                borderRadius: 6,
                                overflow: "hidden",
                                backgroundColor: "#F8FAFC"
                            }}>
                                {(Object.keys(AUTHORITIES) as AuthorityKey[]).map((key, i) => (
                                    <button key={key} onClick={() => setActiveAuth(key)} style={{
                                        padding: "8px 20px",
                                        fontSize: 12,
                                        fontWeight: 600,
                                        letterSpacing: "0.06em",
                                        border: "none",
                                        borderRight: i !== 2 ? "1px solid #E2E8F0" : "none",
                                        cursor: "pointer",
                                        transition: "all 0.15s",
                                        backgroundColor: activeAuth === key ? "#0F2A4A" : "transparent",
                                        color: activeAuth === key ? "#fff" : "#64748B",
                                    }}>
                                        {AUTHORITIES[key].label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Active Authority Bar */}
                    <div style={{
                        padding: "10px 0",
                        borderTop: "1px solid #F1F5F9",
                        display: "flex",
                        alignItems: "center",
                        gap: 8
                    }}>
                        <div style={{
                            width: 8, height: 8, borderRadius: "50%",
                            backgroundColor: auth.accent,
                            flexShrink: 0
                        }} />
                        <span style={{ fontSize: 12, fontWeight: 600, color: "#0F172A" }}>{auth.label}</span>
                    </div>
                </div>
            </header>

            <main style={{ maxWidth: 1320, margin: "0 auto", padding: "32px 32px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 360px", gap: 32 }}>

                    {/* Left: Proposal List */}
                    <div>
                        {/* Search + Filter Bar */}
                        <div style={{
                            backgroundColor: "#fff",
                            border: "1px solid #E2E8F0",
                            borderRadius: 8,
                            padding: 16,
                            display: "flex",
                            gap: 12,
                            alignItems: "center",
                            marginBottom: 24
                        }}>
                            <div style={{ position: "relative", flex: 1 }}>
                                <svg style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#94A3B8" }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
                                </svg>
                                <input
                                    type="text"
                                    placeholder="Search by institution name..."
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    style={{
                                        width: "100%",
                                        padding: "9px 12px 9px 36px",
                                        fontSize: 13,
                                        border: "1px solid #E2E8F0",
                                        borderRadius: 6,
                                        outline: "none",
                                        backgroundColor: "#FAFAFA",
                                        boxSizing: "border-box",
                                        color: "#0F172A"
                                    }}
                                />
                            </div>
                            <div style={{ display: "flex", gap: 4 }}>
                                {(["ALL", "PENDING", "ACTIVE"] as const).map(f => (
                                    <button key={f} onClick={() => setStatusFilter(f)} style={{
                                        padding: "7px 14px",
                                        fontSize: 11,
                                        fontWeight: 600,
                                        letterSpacing: "0.05em",
                                        borderRadius: 5,
                                        border: "1px solid",
                                        cursor: "pointer",
                                        transition: "all 0.15s",
                                        borderColor: statusFilter === f ? "#0F2A4A" : "#E2E8F0",
                                        backgroundColor: statusFilter === f ? "#0F2A4A" : "transparent",
                                        color: statusFilter === f ? "#fff" : "#64748B",
                                    }}>{f}</button>
                                ))}
                            </div>
                        </div>

                        {/* Section Header */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                            <h2 style={{ fontSize: 14, fontWeight: 600, color: "#0F172A", margin: 0 }}>
                                University Proposals
                            </h2>
                            <span style={{
                                fontSize: 12, color: "#64748B",
                                backgroundColor: "#F1F5F9",
                                border: "1px solid #E2E8F0",
                                borderRadius: 20,
                                padding: "3px 10px",
                                fontWeight: 500
                            }}>
                                {filtered.length} record{filtered.length !== 1 ? "s" : ""}
                            </span>
                        </div>

                        {filtered.length === 0
                            ? <EmptyState />
                            : filtered.map((p, i) => (
                                <ProposalCard
                                    key={i}
                                    p={p}
                                    activeAuth={activeAuth}
                                    loading={loading}
                                    onApprove={approveProposal}
                                    authorities={AUTHORITIES}
                                />
                            ))
                        }
                    </div>

                    {/* Right: Authority Panel */}
                    <div>
                        <div style={{ position: "sticky", top: 120 }}>
                            <p style={{ fontSize: 11, fontWeight: 600, color: "#94A3B8", letterSpacing: "0.1em", marginBottom: 12, marginTop: 0 }}>
                                ACTIVE AUTHORITY
                            </p>
                            <div style={{
                                backgroundColor: "#fff",
                                border: "1px solid #E2E8F0",
                                borderRadius: 8,
                                overflow: "hidden"
                            }}>
                                {/* Color band */}
                                <div style={{ height: 4, backgroundColor: auth.accent }} />

                                <div style={{ padding: 24 }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                                        <div style={{
                                            width: 40, height: 40, borderRadius: 6,
                                            backgroundColor: auth.accent + "18",
                                            display: "flex", alignItems: "center", justifyContent: "center",
                                            flexShrink: 0
                                        }}>
                                            <span style={{ fontSize: 14, fontWeight: 700, color: auth.accent }}>{auth.label.replace("Authority ", "A")}</span>
                                        </div>
                                        <div>
                                            <p style={{ fontSize: 15, fontWeight: 700, margin: 0, color: "#0F172A" }}>
                                                {auth.label}
                                            </p>
                                            <p style={{ fontSize: 11, color: "#64748B", margin: "2px 0 0" }}>
                                                <span style={{
                                                    display: "inline-flex", alignItems: "center", gap: 5,
                                                    fontSize: 12, fontWeight: 600,
                                                    color: "#065F46",
                                                }}>
                                                    <span style={{ width: 6, height: 6, borderRadius: "50%", backgroundColor: "#059669", display: "inline-block" }} />
                                                    Ready to sign
                                                </span>
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Stats */}
                            <div style={{ marginTop: 16, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                                <StatCard
                                    label="Total Proposals"
                                    value={proposals.length}
                                />
                                <StatCard
                                    label="Active University"
                                    value={proposals.filter(p => p.isLive).length}
                                    accent="#065F46"
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
                * { box-sizing: border-box; }
                input::placeholder { color: #94A3B8; }
            `}</style>
        </div>
    );
}

function StatCard({ label, value, accent = "#0F2A4A" }: any) {
    return (
        <div style={{
            backgroundColor: "#fff",
            border: "1px solid #E2E8F0",
            borderRadius: 8,
            padding: "14px 16px",
        }}>
            <p style={{ fontSize: 11, color: "#94A3B8", fontWeight: 600, margin: "0 0 4px", letterSpacing: "0.05em" }}>
                {label.toUpperCase()}
            </p>
            <p style={{ fontSize: 26, fontWeight: 700, margin: 0, color: accent, lineHeight: 1 }}>
                {value}
            </p>
        </div>
    );
}

function ProposalCard({ p, activeAuth, loading, onApprove, authorities }: any) {
    const approvals = p.approvals || [];

    const details = useMemo(() => {
        try { return p.data ? JSON.parse(p.data) : null; }
        catch { return null; }
    }, [p.data]);

    // Approvals come back as addresses on-chain; the portal only needs the
    // count and whether the currently active authority has already signed.
    const totalSigs = approvals.length;
    const isSignedByMe = approvals.some(
        (a: string) => a.trim() === authorities[activeAuth].address
    );
    const isActive = p.isLive === true || p.status === "ACTIVATED";

    const [showIssuers, setShowIssuers] = useState(false);
    const [issuers, setIssuers] = useState<any[]>([]);

    useEffect(() => {
        if (isActive) {
            fetch(`${API_URL}/issuers/${p.address}`)
                .then(r => r.json())
                .then(d => setIssuers(d.issuers || []))
                .catch(console.error);
        }
    }, [isActive, p.address]);

    return (
        <div style={{
            backgroundColor: "#fff",
            border: `1px solid ${isActive ? "#A7F3D0" : "#E2E8F0"}`,
            borderRadius: 8,
            marginBottom: 16,
            overflow: "hidden",
            boxShadow: isActive ? "0 0 0 1px #D1FAE5" : "none"
        }}>
            {/* Status Bar */}
            <div style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                padding: "8px 20px",
                backgroundColor: isActive ? "#ECFDF5" : "#F8FAFC",
                borderBottom: `1px solid ${isActive ? "#D1FAE5" : "#F1F5F9"}`
            }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{
                        display: "inline-block",
                        width: 7, height: 7, borderRadius: "50%",
                        backgroundColor: isActive ? "#059669" : "#F59E0B"
                    }} />
                    <span style={{
                        fontSize: 11, fontWeight: 600, letterSpacing: "0.06em",
                        color: isActive ? "#065F46" : "#92400E"
                    }}>
                        {isActive ? "ACTIVE UNIVERSITY" : "PENDING APPROVAL"}
                    </span>
                </div>
                <span style={{ fontSize: 11, color: "#94A3B8", fontFamily: "monospace" }}>
                    Proposal #{p.id}
                </span>
            </div>

            <div style={{ padding: "20px 20px 0" }}>
                {/* Institution Header */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
                    <div>
                        <h3 style={{
                            fontSize: 18, fontWeight: 700, margin: "0 0 4px",
                            color: "#0F172A", letterSpacing: "-0.2px"
                        }}>
                            {details?.moniker || p.moniker || "Institution"}
                        </h3>
                    </div>

                    {/* Approval Signatures */}
                    <div style={{ textAlign: "right" }}>
                        <p style={{
                            fontSize: 11, margin: 0,
                            color: totalSigs >= 3 ? "#059669" : "#D97706",
                            fontWeight: 600
                        }}>
                            {totalSigs}/3 approvals
                        </p>
                    </div>
                </div>

                {/* Metadata Grid */}
                {details && (
                    <div style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(3, 1fr)",
                        gap: 1,
                        backgroundColor: "#F1F5F9",
                        border: "1px solid #E2E8F0",
                        borderRadius: 6,
                        overflow: "hidden",
                        marginBottom: 16
                    }}>
                        {[
                            { label: "Website", value: details.website },
                            { label: "Accreditation ID", value: details.accreditation_id || "N/A" },
                            { label: "Location", value: details.location || "India" },
                        ].map((item, i) => (
                            <div key={i} style={{ backgroundColor: "#fff", padding: "10px 12px" }}>
                                <p style={{ fontSize: 10, color: "#94A3B8", fontWeight: 600, margin: "0 0 3px", letterSpacing: "0.07em" }}>
                                    {item.label.toUpperCase()}
                                </p>
                                <p style={{
                                    fontSize: 12, fontWeight: 600, margin: 0,
                                    color: item.label === "Website" ? "#1D4ED8" : "#0F172A",
                                    whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis"
                                }}>
                                    {item.value}
                                </p>
                            </div>
                        ))}
                    </div>
                )}

                {/* Action Area */}
                <div style={{ padding: "12px 0", borderTop: "1px solid #F1F5F9" }}>
                    {!isActive ? (
                        <button
                            onClick={() => onApprove(p.id)}
                            disabled={loading || isSignedByMe}
                            style={{
                                width: "100%",
                                padding: "11px 0",
                                fontSize: 13,
                                fontWeight: 600,
                                letterSpacing: "0.04em",
                                borderRadius: 6,
                                border: "none",
                                cursor: isSignedByMe ? "not-allowed" : "pointer",
                                transition: "all 0.15s",
                                backgroundColor: isSignedByMe ? "#F1F5F9" : "#0F2A4A",
                                color: isSignedByMe ? "#94A3B8" : "#fff",
                            }}
                        >
                            {isSignedByMe ? "✓  Approval already submitted" : "Approve"}
                        </button>
                    ) : (
                        <div style={{ display: "flex", gap: 10 }}>
                            <div style={{
                                flex: "0 0 auto",
                                backgroundColor: "#F8FAFC",
                                border: "1px solid #E2E8F0",
                                borderRadius: 6,
                                padding: "10px 20px",
                                textAlign: "center"
                            }}>
                                <p style={{ fontSize: 10, color: "#94A3B8", fontWeight: 600, margin: "0 0 2px" }}>DEPARTMENTS</p>
                                <p style={{ fontSize: 22, fontWeight: 700, margin: 0, color: "#0F172A" }}>{issuers.length}</p>
                            </div>
                            <button
                                onClick={() => setShowIssuers(!showIssuers)}
                                style={{
                                    flex: 1,
                                    padding: "10px 16px",
                                    fontSize: 13, fontWeight: 600,
                                    borderRadius: 6,
                                    border: "1px solid #A7F3D0",
                                    cursor: "pointer",
                                    backgroundColor: "#ECFDF5",
                                    color: "#065F46",
                                    transition: "all 0.15s"
                                }}
                            >
                                {showIssuers ? "Hide Department Registry" : "View Department Registry"}
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Issuer Expand */}
            {showIssuers && (
                <div style={{
                    padding: "16px 20px 20px",
                    backgroundColor: "#FAFAFA",
                    borderTop: "1px solid #E2E8F0",
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 10
                }}>
                    {issuers.map((iss: any, idx: number) => (
                        <div key={idx} style={{
                            backgroundColor: "#fff",
                            border: "1px solid #E2E8F0",
                            borderRadius: 6,
                            padding: 14
                        }}>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                                <span style={{
                                    fontSize: 10, fontWeight: 700, letterSpacing: "0.06em",
                                    color: "#0F2A4A", backgroundColor: "#EFF6FF",
                                    padding: "2px 6px", borderRadius: 3
                                }}>ISSUER</span>
                                <span style={{
                                    width: 8, height: 8, borderRadius: "50%",
                                    backgroundColor: iss.active ? "#059669" : "#EF4444",
                                    display: "inline-block", alignSelf: "center"
                                }} />
                            </div>
                            <p style={{ fontSize: 12, fontWeight: 600, color: "#0F172A", margin: "0 0 6px" }}>
                                {iss.domain || "Academic Department"}
                            </p>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

function EmptyState() {
    return (
        <div style={{
            backgroundColor: "#fff",
            border: "1px dashed #CBD5E1",
            borderRadius: 8,
            padding: "64px 32px",
            textAlign: "center"
        }}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#CBD5E1" strokeWidth="1.5" style={{ margin: "0 auto 12px", display: "block" }}>
                <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p style={{ fontSize: 13, color: "#94A3B8", margin: "0 0 4px", fontWeight: 500 }}>No proposals found</p>
            <p style={{ fontSize: 12, color: "#CBD5E1", margin: 0 }}>Waiting for data from the network</p>
        </div>
    );
}

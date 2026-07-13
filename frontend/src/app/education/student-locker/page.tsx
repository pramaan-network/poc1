"use client";
import { API_URL } from "@/src/lib/config";

import { useEffect, useState } from "react";
import { Html5QrcodeScanner } from "html5-qrcode";
import jsQR from "jsqr";
import { useAuthSession } from "@/src/lib/auth/useAuthSession";
import { AuthShell, type AuthConfig } from "@/src/lib/auth/AuthShell";
import { ProfileDialog, ProfileButton } from "@/src/lib/auth/ProfileDialog";

// Shared-auth configuration for the Student Locker (USER role). Citizens keep
// their own registration business fields; authentication itself is shared.
const STUDENT_AUTH: AuthConfig = {
  role: "USER",
  registerTitle: "Create your citizen account",
  registerLede: "Access and manage your documents securely. You'll receive a one-time recovery phrase at the end.",
  brand: {
    productName: "PRAMAAN",
    portalName: "Citizen Document Portal",
    headline: {
      login: "Your documents, in one secure place.",
      register: "Create your secure document locker.",
    },
    text: "Hold your academic and property records securely, share them with confidence, and control who can verify them.",
    bullets: [
      "Keep all your verified documents in one place",
      "Approve verification requests with a single tap",
      "Transfer ownership of eligible records securely",
    ],
  },
  fields: [
    { name: "fullName", label: "Full name", placeholder: "As printed on your documents", section: "Your details", colSpan: true },
    { name: "email", label: "Email", type: "email", placeholder: "you@example.com", section: "Your details", colSpan: true },
    { name: "phone", label: "Phone number", placeholder: "e.g. +91 98765 43210", section: "Your details", colSpan: true },
  ],
};


type TimelineEvent = {
  from: string;
  to: string;
  txhash: string;
  type: "ISSUED" | "TRANSFER";
};

type PreviousDoc = {
  id: string;
  from: string;
  to: string;
  transferTx: string;
  issueTx?: string;
  domain?: string;
  metadata?: any;
};

export default function UserPage() {
  const { session, ready, onAuthenticated, signOut } = useAuthSession("user_session");
  const [documents, setDocuments] = useState<any[]>([]);
  const [selectedTx, setSelectedTx] = useState<any>(null);
  const [showTx, setShowTx] = useState(false);
  const [activeTransfer, setActiveTransfer] = useState<string | null>(null);
  const [newOwnerMap, setNewOwnerMap] = useState<{ [key: string]: string }>({});
  const [historyMap, setHistoryMap] = useState<{ [key: string]: TimelineEvent[] }>({});
  const [previousDocs, setPreviousDocs] = useState<PreviousDoc[]>([]);
  const [activeSector, setActiveSector] = useState<"education" | "land_property">("education");
  const [expandedArchive, setExpandedArchive] = useState<string | null>(null);
  const [scanMode, setScanMode] = useState<"camera" | "upload" | null>(null);
  const [request, setRequest] = useState<any>(null);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [activeTab, setActiveTab] = useState<"requests" | "notifications">("requests");
  const [history, setHistory] = useState([]);
  const [verificationNote, setVerificationNote] = useState("");
  const [showProfile, setShowProfile] = useState(false);

  useEffect(() => {
    if (!session) return;
    fetch(`${API_URL}/users/documents/${session.accountRef}`)
      .then(r => r.json())
      .then(d => setDocuments(d.documents || []));
    fetch(`${API_URL}/users/previously-owned/${session.accountRef}`)
      .then(r => r.json())
      .then(d => setPreviousDocs(d.documents || []));
  }, [session]);

  useEffect(() => {
    if (!session) return;

    const fetchRequests = async () => {
      try {
        const res = await fetch(
          `${API_URL}/verification/pending/${session.accountRef}`
        );
        const data = await res.json();
        setPendingRequests(data.requests || []);
      } catch (err) {
        console.error("Failed to fetch requests", err);
      }
    };

    fetchRequests();

    // 🔁 optional polling
    const interval = setInterval(fetchRequests, 5000);

    return () => clearInterval(interval);
  }, [session]);

  useEffect(() => {
    if (!documents.length) return;
    documents.forEach(doc => {
      fetch(`${API_URL}/documents/full-history/${doc.id}`)
        .then(r => r.json())
        .then(d => setHistoryMap(prev => ({ ...prev, [doc.id]: d.timeline || [] })));
    });
  }, [documents]);

  useEffect(() => {
    if (scanMode !== "camera") return;

    const scanner = new Html5QrcodeScanner(
      "qr-reader",
      { fps: 10, qrbox: 250 },
      false
    );
    scanner.render(
      (decodedText) => {
        try {
          const parsed = JSON.parse(decodedText);
          setRequest(parsed);
          setScanMode(null);
          scanner.clear();
        } catch {
          alert("Invalid QR");
        }
      },
      () => { }
    );

    return () => {
      scanner.clear().catch(() => { });
    };
  }, [scanMode]);

  useEffect(() => {
    if (!session) return;

    fetch(`${API_URL}/verification/history/${session.accountRef}`)
      .then(r => r.json())
      .then(d => setHistory(d.history || []));
  }, [session]);

  const openTx = async (hash: string) => {
    const res = await fetch(`${API_URL}/tx/${hash}`);
    const data = await res.json();
    setSelectedTx(data);
    setShowTx(true);
  };

  const handleLogout = () => signOut();

  const filteredDocs = documents.filter(d => d.domain === activeSector);

  const handleImageScan = async (e: any) => {
    const file = e.target.files[0];
    if (!file) return;

    const img = new Image();
    img.src = URL.createObjectURL(file);

    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      canvas.width = img.width;
      canvas.height = img.height;

      ctx?.drawImage(img, 0, 0);

      const imageData = ctx?.getImageData(0, 0, canvas.width, canvas.height);
      if (!imageData) return;

      const code = jsQR(imageData.data, canvas.width, canvas.height);

      if (code) {
        try {
          const parsed = JSON.parse(code.data);
          setRequest(parsed);
          setScanMode(null);
        } catch {
          alert("Invalid QR");
        }
      } else {
        alert("No QR found");
      }
    };
  };

  const signRequest = async () => {
    console.log("🔥 SIGN CLICKED");

    try {
      if (!request) return;

      if (!session) {
        alert("Session missing");
        return;
      }

      // 🔒 ownership check
      if (request.owner !== session.accountRef) {
        alert("❌ You are not the owner");
        return;
      }

      if (!verificationNote.trim()) {
        alert("⚠️ Please enter verification purpose");
        return;
      }

      // 🔥 CALL BACKEND
      const res = await fetch(`${API_URL}/verification/approve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          nonce: request.nonce,
          owner: session.accountRef,
          note: verificationNote,
          token: session.token,
          docId: request.docId,
        })
      });

      const data = await res.json();

      if (data.success) {
        alert("✅ Ownership Approved");
        setRequest(null);
        setVerificationNote("");
      } else {
        alert("❌ Approval failed");
      }

    } catch (err) {
      console.error(err);
      alert("Approval failed");
    }
  };


  // ── SHARED AUTHENTICATION ───────────────────────────────────────────────────
  if (!ready) return <div style={{ minHeight: "100vh", background: "#F6F8FB" }} aria-busy="true" />;
  if (!session) return <AuthShell config={STUDENT_AUTH} onAuthenticated={onAuthenticated} />;

  // ── AUTHENTICATED ─────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#F8F9FA", fontFamily: "'Inter', sans-serif", color: "#0F172A" }}>
      {showProfile && (
        <ProfileDialog
          session={session}
          editableFields={STUDENT_AUTH.fields}
          onClose={() => setShowProfile(false)}
          onExpired={handleLogout}
        />
      )}
      {/* Top bar */}
      <div style={{ backgroundColor: "#0F2A4A", padding: "8px 0", textAlign: "center" }}>
        <p style={{ color: "#94A3B8", fontSize: 11, letterSpacing: "0.12em", margin: 0, fontWeight: 500 }}>
          GOVERNMENT OF INDIA — PRAMAAN NETWORK — CITIZEN DOCUMENT PORTAL
        </p>
      </div>

      {/* Header */}
      <header style={{
        position: "sticky", top: 0, zIndex: 50, backgroundColor: "#fff",
        borderBottom: "1px solid #E2E8F0", boxShadow: "0 1px 3px rgba(0,0,0,0.05)"
      }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 32px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 0" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ width: 40, height: 40, backgroundColor: "#0F2A4A", borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="22" height="22" viewBox="0 0 28 28" fill="none">
                  <circle cx="14" cy="6" r="4" fill="#F59E0B" />
                  <rect x="2" y="22" width="24" height="3" rx="1.5" fill="#CBD5E1" />
                  <rect x="5" y="12" width="3" height="10" rx="1" fill="#CBD5E1" />
                  <rect x="12.5" y="10" width="3" height="12" rx="1" fill="#CBD5E1" />
                  <rect x="20" y="12" width="3" height="10" rx="1" fill="#CBD5E1" />
                </svg>
              </div>
              <div>
                <p style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>My Documents</p>
                <p style={{ fontSize: 11, color: "#64748B", margin: 0, fontFamily: "monospace" }}>{session.accountRef.slice(0, 30)}...</p>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>

              <div style={{ marginBottom: 20 }}>
                <button onClick={() => setScanMode("camera")}>
                  Scan QR (Camera)
                </button>

                <button onClick={() => setScanMode("upload")} style={{ marginLeft: 10 }}>
                  Upload QR Image
                </button>
              </div>

              {/* Sector tabs */}
              <div style={{ display: "flex", border: "1px solid #E2E8F0", borderRadius: 6, overflow: "hidden", backgroundColor: "#F8FAFC" }}>
                <button onClick={() => setActiveSector("education")} style={{
                  padding: "7px 16px", fontSize: 12, fontWeight: 600, border: "none",
                  borderRight: "1px solid #E2E8F0", cursor: "pointer",
                  backgroundColor: activeSector === "education" ? "#0F2A4A" : "transparent",
                  color: activeSector === "education" ? "#fff" : "#64748B"
                }}>Academic</button>
                <button onClick={() => setActiveSector("land_property")} style={{
                  padding: "7px 16px", fontSize: 12, fontWeight: 600, border: "none",
                  cursor: "pointer",
                  backgroundColor: activeSector === "land_property" ? "#92400E" : "transparent",
                  color: activeSector === "land_property" ? "#fff" : "#64748B"
                }}>Property</button>
              </div>

              <div style={{ position: "relative" }}>
                <button
                  onClick={() => setShowNotifications(!showNotifications)}
                  style={{
                    position: "relative",
                    padding: "7px 10px",
                    border: "1px solid #E2E8F0",
                    borderRadius: 6,
                    backgroundColor: "#fff",
                    cursor: "pointer"
                  }}
                >
                  🔔

                  {pendingRequests.length > 0 && (
                    <span style={{
                      position: "absolute",
                      top: -4,
                      right: -4,
                      backgroundColor: "red",
                      color: "#fff",
                      fontSize: 10,
                      padding: "2px 6px",
                      borderRadius: "50%"
                    }}>
                      {pendingRequests.length}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div style={{
                    position: "absolute",
                    top: 40,
                    right: 0,
                    width: 320,
                    background: "#fff",
                    border: "1px solid #E2E8F0",
                    borderRadius: 8,
                    boxShadow: "0 10px 30px rgba(0,0,0,0.1)",
                    zIndex: 100
                  }}>

                    {/* Tabs */}
                    <div style={{
                      display: "flex",
                      borderBottom: "1px solid #E2E8F0"
                    }}>
                      <button onClick={() => setActiveTab("requests")}
                        style={{
                          flex: 1,
                          padding: 10,
                          fontWeight: 600,
                          background: activeTab === "requests" ? "#F1F5F9" : "transparent"
                        }}>
                        Requests
                      </button>

                      <button onClick={() => setActiveTab("notifications")}
                        style={{
                          flex: 1,
                          padding: 10,
                          fontWeight: 600,
                          background: activeTab === "notifications" ? "#F1F5F9" : "transparent"
                        }}>
                        Notifications
                      </button>
                    </div>

                    {/* Content */}
                    <div style={{ maxHeight: 300, overflowY: "auto", padding: 10 }}>

                      {/* REQUESTS */}
                      {activeTab === "requests" && (
                        pendingRequests.length === 0 ? (
                          <p style={{ fontSize: 12, color: "#94A3B8" }}>
                            No pending requests
                          </p>
                        ) : (
                          pendingRequests.map((r, i) => (
                            <div key={i} style={{
                              padding: 10,
                              borderBottom: "1px solid #F1F5F9"
                            }}>
                              <p style={{ fontSize: 12, fontWeight: 600 }}>
                                Doc: {r.docId}
                              </p>

                              <button
                                onClick={() => {
                                  setRequest(r);
                                  setShowNotifications(false);
                                }}
                                style={{
                                  marginTop: 6,
                                  fontSize: 11,
                                  background: "#0F2A4A",
                                  color: "#fff",
                                  padding: "4px 8px",
                                  borderRadius: 4
                                }}
                              >
                                Review
                              </button>
                            </div>
                          ))
                        )
                      )}

                      {/* NOTIFICATIONS */}
                      {activeTab === "notifications" && (
                        <p style={{ fontSize: 12, color: "#94A3B8" }}>
                          No notifications yet
                        </p>
                      )}

                    </div>
                  </div>
                )}

                <ProfileButton onClick={() => setShowProfile(true)} />

                <button onClick={handleLogout} style={{
                  padding: "7px 14px", fontSize: 12, fontWeight: 600,
                  border: "1px solid #E2E8F0", borderRadius: 6,
                  backgroundColor: "transparent", color: "#64748B", cursor: "pointer"
                }}>Sign Out</button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {scanMode && (
        <div style={{
          position: "fixed",
          inset: 0,
          backgroundColor: "rgba(0,0,0,0.8)",
          zIndex: 100,
          display: "flex",
          alignItems: "center",
          justifyContent: "center"
        }}>
          <div style={{
            background: "#fff",
            padding: 20,
            borderRadius: 8,
            width: 350,
            textAlign: "center"
          }}>

            <p style={{ fontWeight: 700, marginBottom: 10 }}>
              {scanMode === "camera" ? "Scan QR" : "Upload QR"}
            </p>

            {/* CAMERA */}
            {scanMode === "camera" && (
              <div id="qr-reader" />
            )}

            {/* UPLOAD */}
            {scanMode === "upload" && (
              <input type="file" accept="image/*" onChange={handleImageScan} />
            )}

            <button
              onClick={() => setScanMode(null)}
              style={{ marginTop: 10 }}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {request && (
        <div style={{
          marginBottom: 20,
          padding: 16,
          border: "1px solid #E2E8F0",
          borderRadius: 6,
          background: "#F8FAFC"
        }}>
          <p style={{ fontWeight: 700 }}>Verification Request</p>

          <p style={{ fontSize: 12 }}>
            Document: <b>{request.docId}</b>
          </p>

          <p style={{ fontSize: 10, color: "#64748B" }}>
            Request ID: {request.nonce.slice(0, 10)}...
          </p>

          <textarea
            maxLength={50} // 🔥 LIMIT
            placeholder="Enter reason (max 50 chars)"
            value={verificationNote}
            onChange={(e) => setVerificationNote(e.target.value)}
            style={{
              marginTop: 10,
              width: "100%",
              padding: 8,
              fontSize: 12,
              border: "1px solid #E2E8F0",
              borderRadius: 6
            }}
          />

          <button
            onClick={signRequest}
            style={{
              marginTop: 10,
              padding: "8px 16px",
              backgroundColor: "#065F46",
              color: "#fff",
              border: "none",
              borderRadius: 6,
              cursor: "pointer"
            }}
          >
            APPROVE & SIGN
          </button>
        </div>
      )}

      <main style={{ maxWidth: 1200, margin: "0 auto", padding: "28px 32px" }}>

        {/* Document count */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <p style={{ ...sectionLabel, margin: 0 }}>
            {activeSector === "education" ? "Academic Certificates" : "Property Records"}
          </p>
          <span style={{
            fontSize: 12, color: "#64748B", backgroundColor: "#F1F5F9",
            border: "1px solid #E2E8F0", borderRadius: 20, padding: "3px 10px", fontWeight: 500
          }}>
            {filteredDocs.length} record{filteredDocs.length !== 1 ? "s" : ""}
          </span>
        </div>

        {/* Document cards */}
        {filteredDocs.length === 0 ? (
          <div style={{
            backgroundColor: "#fff", border: "1px dashed #CBD5E1",
            borderRadius: 8, padding: "64px 32px", textAlign: "center", marginBottom: 32
          }}>
            <p style={{ fontSize: 13, color: "#94A3B8", margin: "0 0 4px", fontWeight: 500 }}>
              No {activeSector === "education" ? "academic certificates" : "property records"} found
            </p>
            <p style={{ fontSize: 12, color: "#CBD5E1", margin: 0 }}>Documents issued to your address will appear here.</p>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 32 }}>
            {filteredDocs.map((d, i) => {
              const meta = d.metadata || {};
              const isEdu = d.domain === "education";
              const history = historyMap[d.id] || [];
              const accentColor = isEdu ? "#0F2A4A" : "#92400E";
              const accentLight = isEdu ? "#EFF6FF" : "#FFFBEB";
              const accentBorder = isEdu ? "#BFDBFE" : "#FDE68A";

              return (
                <div key={i} style={{
                  backgroundColor: "#fff", border: "1px solid #E2E8F0",
                  borderRadius: 8, overflow: "hidden"
                }}>
                  {/* Card header */}
                  <div style={{
                    backgroundColor: accentColor, padding: "12px 18px",
                    display: "flex", justifyContent: "space-between", alignItems: "center"
                  }}>
                    <div>
                      <p style={{ fontSize: 10, color: "rgba(255,255,255,0.6)", fontWeight: 600, margin: "0 0 2px", letterSpacing: "0.07em" }}>
                        DOCUMENT ID
                      </p>
                      <p style={{ fontSize: 12, fontFamily: "monospace", color: "#fff", fontWeight: 700, margin: 0 }}>{d.id}</p>
                    </div>
                    <span style={{
                      fontSize: 10, fontWeight: 700, color: "#fff",
                      backgroundColor: "rgba(255,255,255,0.15)",
                      border: "1px solid rgba(255,255,255,0.25)",
                      padding: "3px 8px", borderRadius: 4, letterSpacing: "0.05em"
                    }}>
                      {d.status}
                    </span>
                  </div>

                  <div style={{ padding: 20 }}>
                    {/* Type label */}
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                      <div style={{
                        width: 32, height: 32, borderRadius: 6,
                        backgroundColor: accentLight, border: `1px solid ${accentBorder}`,
                        display: "flex", alignItems: "center", justifyContent: "center"
                      }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={accentColor} strokeWidth="2">
                          {isEdu
                            ? <><path d="M22 10v6M2 10l10-5 10 5-10 5z" /><path d="M6 12v5c3 3 9 3 12 0v-5" /></>
                            : <><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></>
                          }
                        </svg>
                      </div>
                      <p style={{ fontSize: 14, fontWeight: 700, margin: 0, color: "#0F172A" }}>
                        {isEdu ? "Academic Certificate" : "Land & Property Record"}
                      </p>
                    </div>

                    {/* Metadata grid */}
                    <div style={{
                      display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1,
                      backgroundColor: "#F1F5F9", border: "1px solid #E2E8F0",
                      borderRadius: 6, overflow: "hidden", marginBottom: 16
                    }}>
                      {Object.entries(meta).slice(1, 5).map(([key, val]) => (
                        <div key={key} style={{ backgroundColor: "#fff", padding: "10px 12px" }}>
                          <p style={{ fontSize: 10, color: "#94A3B8", fontWeight: 600, margin: "0 0 2px", letterSpacing: "0.07em" }}>
                            {key.replace(/_/g, " ").toUpperCase()}
                          </p>
                          <p style={{ fontSize: 12, fontWeight: 600, color: "#0F172A", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {String(val)}
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* Full metadata toggle */}
                    <details style={{ marginBottom: 16 }}>
                      <summary style={{ fontSize: 12, color: "#64748B", fontWeight: 500, cursor: "pointer", userSelect: "none" }}>
                        View all metadata
                      </summary>
                      <div style={{
                        marginTop: 8, padding: 14,
                        backgroundColor: "#0F2A4A", borderRadius: 6,
                        display: "flex", flexDirection: "column", gap: 4
                      }}>
                        {Object.entries(meta).map(([k, v]) => (
                          <div key={k} style={{ display: "flex", gap: 8 }}>
                            <span style={{ fontSize: 10, fontFamily: "monospace", color: "rgba(255,255,255,0.4)", minWidth: 80 }}>{k}:</span>
                            <span style={{ fontSize: 10, fontFamily: "monospace", color: "#60A5FA" }}>{String(v)}</span>
                          </div>
                        ))}
                      </div>
                    </details>

                    {/* Transaction history */}
                    {history.length > 0 && (
                      <div style={{ borderTop: "1px solid #F1F5F9", paddingTop: 16, marginBottom: 16 }}>
                        <p style={{ fontSize: 11, fontWeight: 700, color: "#94A3B8", margin: "0 0 10px", letterSpacing: "0.07em" }}>
                          TRANSACTION HISTORY
                        </p>
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                          {history.map((h, idx) => (
                            <div key={idx} style={{
                              padding: "10px 12px", backgroundColor: "#F8FAFC",
                              border: "1px solid #E2E8F0", borderRadius: 5
                            }}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                                <span style={{
                                  fontSize: 10, fontWeight: 700, letterSpacing: "0.04em",
                                  color: h.type === "ISSUED" ? "#065F46" : "#1D4ED8",
                                  backgroundColor: h.type === "ISSUED" ? "#D1FAE5" : "#DBEAFE",
                                  padding: "2px 6px", borderRadius: 3
                                }}>
                                  {h.type === "ISSUED" ? "Issued" : "Transferred"}
                                </span>
                                <button onClick={() => openTx(h.txhash)} style={{
                                  fontSize: 10, fontFamily: "monospace", color: "#1D4ED8",
                                  background: "none", border: "none", cursor: "pointer", fontWeight: 600
                                }}>
                                  {h.txhash.slice(0, 14)}... ↗
                                </button>
                              </div>
                              <div style={{ fontSize: 10, fontFamily: "monospace", color: "#64748B", display: "flex", flexDirection: "column", gap: 2 }}>
                                <span>From: {h.from.slice(0, 24)}...</span>
                                <span>To: {h.to.slice(0, 24)}...</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Transfer action (property only) */}
                    {!isEdu && (
                      <>
                        <button
                          onClick={() => setActiveTransfer(activeTransfer === d.id ? null : d.id)}
                          style={{
                            width: "100%", padding: "10px 0", fontSize: 13, fontWeight: 600,
                            backgroundColor: activeTransfer === d.id ? "#F1F5F9" : "#92400E",
                            color: activeTransfer === d.id ? "#64748B" : "#fff",
                            border: activeTransfer === d.id ? "1px solid #E2E8F0" : "none",
                            borderRadius: 6, cursor: "pointer"
                          }}>
                          {activeTransfer === d.id ? "Cancel Transfer" : "Transfer Ownership"}
                        </button>

                        {activeTransfer === d.id && (
                          <div style={{ marginTop: 12, padding: 14, backgroundColor: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 6 }}>
                            <label style={labelStyle}>Recipient Address</label>
                            <input
                              placeholder="pramaan1..."
                              style={{ ...inputStyle, marginBottom: 10, fontFamily: "monospace" }}
                              onChange={e => setNewOwnerMap(p => ({ ...p, [d.id]: e.target.value }))}
                            />
                            <button
                              onClick={async () => {
                                const res = await fetch(`${API_URL}/users/transfer`, {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ id: d.id, newOwner: newOwnerMap[d.id], token: session.token }),
                                });
                                const data = await res.json();
                                if (data.success) {
                                  alert("Transfer completed successfully.");
                                  window.location.reload();
                                } else {
                                  alert("Transfer failed. Please try again.");
                                }
                              }}
                              style={{
                                width: "100%", padding: "10px 0", fontSize: 13, fontWeight: 600,
                                backgroundColor: "#065F46", color: "#fff", border: "none",
                                borderRadius: 6, cursor: "pointer"
                              }}>
                              Confirm Transfer
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {history.length > 0 && (
          <div style={{ marginTop: 20 }}>
            <p style={{ fontWeight: 700 }}>Verification History</p>

            {history.map((h: any, i) => (
              <div key={i} style={{
                border: "1px solid #E2E8F0",
                padding: 10,
                marginTop: 8
              }}>
                <p>Doc: {h.docId}</p>
                <p>
                  Verified At: {
                    h.timestamp
                      ? new Date(h.timestamp).toLocaleString()
                      : "Unknown"
                  }
                </p>
                <p style={{ fontSize: 11, color: "#334155" }}>
                  Note: {h.note || "—"}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Previously owned documents */}
        {previousDocs.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <p style={{ ...sectionLabel, margin: 0 }}>Previously Owned</p>
              <div style={{ flex: 1, height: 1, backgroundColor: "#E2E8F0" }} />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {previousDocs.map((h, i) => {
                const isExpanded = expandedArchive === h.id;
                const isEdu = h.domain === "education" || h.id.includes("edu");
                const meta = h.metadata || {};

                return (
                  <div key={i} style={{
                    backgroundColor: "#fff",
                    border: `1px solid ${isExpanded ? "#0F2A4A" : "#E2E8F0"}`,
                    borderRadius: 8, overflow: "hidden"
                  }}>
                    {/* Row header */}
                    <div
                      onClick={() => setExpandedArchive(isExpanded ? null : h.id)}
                      style={{
                        display: "flex", justifyContent: "space-between", alignItems: "center",
                        padding: "14px 20px", cursor: "pointer",
                        backgroundColor: isExpanded ? "#F8FAFC" : "#fff"
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <span style={{
                          fontSize: 10, fontWeight: 700,
                          color: isEdu ? "#0F2A4A" : "#92400E",
                          backgroundColor: isEdu ? "#EFF6FF" : "#FFFBEB",
                          padding: "2px 7px", borderRadius: 3
                        }}>
                          {isEdu ? "Academic" : "Property"}
                        </span>
                        <p style={{ fontSize: 13, fontFamily: "monospace", fontWeight: 600, color: "#0F172A", margin: 0 }}>{h.id}</p>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <button
                          onClick={e => { e.stopPropagation(); openTx(h.transferTx); }}
                          style={{
                            padding: "5px 10px", fontSize: 11, fontWeight: 600,
                            color: "#1D4ED8", backgroundColor: "#EFF6FF",
                            border: "1px solid #BFDBFE", borderRadius: 4, cursor: "pointer"
                          }}>
                          Exit Record ↗
                        </button>
                        {h.issueTx && (
                          <button
                            onClick={e => { e.stopPropagation(); openTx(h.issueTx!); }}
                            style={{
                              padding: "5px 10px", fontSize: 11, fontWeight: 600,
                              color: "#64748B", backgroundColor: "#F8FAFC",
                              border: "1px solid #E2E8F0", borderRadius: 4, cursor: "pointer"
                            }}>
                            Origin ↗
                          </button>
                        )}
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2"
                          style={{ transform: isExpanded ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s" }}>
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </div>
                    </div>

                    {/* Expanded detail */}
                    {isExpanded && (
                      <div style={{ padding: "20px", borderTop: "1px solid #E2E8F0", backgroundColor: "#FAFAFA" }}>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 20 }}>
                          {/* Metadata snapshot */}
                          <div style={{
                            backgroundColor: "#fff", border: "1px solid #E2E8F0",
                            borderRadius: 6, padding: 16
                          }}>
                            <p style={{ ...sectionLabel, margin: "0 0 12px" }}>Document Details</p>
                            {Object.entries(meta).slice(0, 5).map(([k, v]) => (
                              <div key={k} style={{ marginBottom: 8 }}>
                                <p style={{ fontSize: 10, color: "#94A3B8", fontWeight: 600, margin: "0 0 1px", letterSpacing: "0.06em" }}>
                                  {k.replace(/_/g, " ").toUpperCase()}
                                </p>
                                <p style={{ fontSize: 12, fontWeight: 600, color: "#0F172A", margin: 0 }}>{String(v)}</p>
                              </div>
                            ))}
                          </div>

                          {/* Transfer audit trail */}
                          <div>
                            <p style={{ ...sectionLabel, margin: "0 0 14px" }}>Ownership History</p>
                            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                              {/* Issuance */}
                              <div style={{
                                padding: "12px 14px", backgroundColor: "#fff",
                                border: "1px solid #E2E8F0", borderRadius: 6,
                                borderLeft: "3px solid #94A3B8"
                              }}>
                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                                  <span style={{ fontSize: 11, fontWeight: 700, color: "#64748B" }}>Issued</span>
                                  {h.issueTx && (
                                    <button onClick={() => openTx(h.issueTx!)} style={{
                                      fontSize: 10, fontFamily: "monospace", color: "#1D4ED8",
                                      background: "none", border: "none", cursor: "pointer", fontWeight: 600
                                    }}>
                                      {h.issueTx.slice(0, 14)}... ↗
                                    </button>
                                  )}
                                </div>
                                <p style={{ fontSize: 10, fontFamily: "monospace", color: "#94A3B8", margin: 0 }}>
                                  Origin: System Authority
                                </p>
                              </div>

                              {/* Transfer out */}
                              <div style={{
                                padding: "12px 14px", backgroundColor: "#fff",
                                border: "1px solid #BFDBFE", borderRadius: 6,
                                borderLeft: "3px solid #1D4ED8"
                              }}>
                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                                  <span style={{ fontSize: 11, fontWeight: 700, color: "#1D4ED8" }}>Transferred Out</span>
                                  <button onClick={() => openTx(h.transferTx)} style={{
                                    fontSize: 10, fontFamily: "monospace", color: "#1D4ED8",
                                    background: "none", border: "none", cursor: "pointer", fontWeight: 600
                                  }}>
                                    {h.transferTx.slice(0, 14)}... ↗
                                  </button>
                                </div>
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                                  <div>
                                    <p style={{ fontSize: 10, color: "#94A3B8", fontWeight: 600, margin: "0 0 2px" }}>FROM</p>
                                    <p style={{ fontSize: 10, fontFamily: "monospace", color: "#475569", margin: 0, wordBreak: "break-all" }}>{h.from}</p>
                                  </div>
                                  <div>
                                    <p style={{ fontSize: 10, color: "#94A3B8", fontWeight: 600, margin: "0 0 2px" }}>TO</p>
                                    <p style={{ fontSize: 10, fontFamily: "monospace", color: "#1D4ED8", margin: 0, wordBreak: "break-all" }}>{h.to}</p>
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div style={{
                              marginTop: 10, padding: "8px 12px",
                              backgroundColor: "#0F2A4A", borderRadius: 5
                            }}>
                              <p style={{ fontSize: 10, fontFamily: "monospace", color: "#60A5FA", margin: 0, letterSpacing: "0.05em" }}>
                                Archived · Block ref: {h.transferTx.slice(0, 16)}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}


      </main>

      {/* Transaction Detail Modal */}
      {showTx && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 100,
          backgroundColor: "rgba(15, 42, 74, 0.85)",
          display: "flex", alignItems: "center", justifyContent: "center", padding: 24
        }}>
          <div style={{
            backgroundColor: "#fff", borderRadius: 8,
            width: "100%", maxWidth: 680, maxHeight: "85vh",
            display: "flex", flexDirection: "column",
            overflow: "hidden", border: "1px solid #E2E8F0"
          }}>
            <div style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: "16px 24px", borderBottom: "1px solid #E2E8F0", backgroundColor: "#F8FAFC"
            }}>
              <p style={{ fontSize: 15, fontWeight: 700, margin: 0, color: "#0F172A" }}>Transaction Details</p>
              <button onClick={() => setShowTx(false)} style={{
                padding: "6px 14px", fontSize: 12, fontWeight: 600,
                border: "1px solid #E2E8F0", borderRadius: 5,
                backgroundColor: "#fff", color: "#64748B", cursor: "pointer"
              }}>Close</button>
            </div>
            <div style={{ padding: 20, backgroundColor: "#0F2A4A", flex: 1, overflowY: "auto" }}>
              <pre style={{ color: "#60A5FA", fontFamily: "monospace", fontSize: 12, lineHeight: 1.7, margin: 0 }}>
                {JSON.stringify(selectedTx, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}

      <style>{`* { box-sizing: border-box; } input::placeholder { color: #94A3B8; } input:focus { outline: none; border-color: #0F2A4A !important; } details summary { list-style: none; } details summary::-webkit-details-marker { display: none; }`}</style>
    </div>
  );
}

// ── Shared tokens ──────────────────────────────────────────────────────────
const labelStyle: React.CSSProperties = {
  display: "block", fontSize: 11, fontWeight: 600,
  color: "#64748B", marginBottom: 5, letterSpacing: "0.04em"
};

const inputStyle: React.CSSProperties = {
  width: "100%", padding: "9px 12px", fontSize: 13,
  border: "1px solid #E2E8F0", borderRadius: 6,
  backgroundColor: "#FAFAFA", color: "#0F172A",
  transition: "border-color 0.15s", boxSizing: "border-box" as const
};

const sectionLabel: React.CSSProperties = {
  fontSize: 11, fontWeight: 700, color: "#94A3B8",
  letterSpacing: "0.1em", margin: 0, textTransform: "uppercase" as const
};
"use client";

import { useEffect, useState } from "react";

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

type Session = {
  address: string;
  name: string;
};

export default function UserPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [created, setCreated] = useState<any>(null);
  const [selectedTx, setSelectedTx] = useState<any>(null);
  const [showTx, setShowTx] = useState(false);
  const [activeTransfer, setActiveTransfer] = useState<string | null>(null);
  const [newOwnerMap, setNewOwnerMap] = useState<{ [key: string]: string }>({});
  const [historyMap, setHistoryMap] = useState<{ [key: string]: TimelineEvent[] }>({});
  const [previousDocs, setPreviousDocs] = useState<PreviousDoc[]>([]);
  const [activeSector, setActiveSector] = useState<"education" | "land_property">("education");
  const [expandedArchive, setExpandedArchive] = useState<string | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem("user");
    if (stored) setSession(JSON.parse(stored));
  }, []);

  useEffect(() => {
    if (!session) return;
    fetch(`process.env.NEXT_PUBLIC_API/users/documents/${session.address}`)
      .then((r) => r.json())
      .then((d) => setDocuments(d.documents || []));

    fetch(`process.env.NEXT_PUBLIC_API/users/previously-owned/${session.address}`)
      .then((r) => r.json())
      .then((d) => setPreviousDocs(d.documents || []));
  }, [session]);

  useEffect(() => {
    if (!documents.length) return;
    documents.forEach((doc) => {
      fetch(`process.env.NEXT_PUBLIC_API/documents/full-history/${doc.id}`)
        .then((r) => r.json())
        .then((d) => {
          setHistoryMap((prev) => ({ ...prev, [doc.id]: d.timeline || [] }));
        });
    });
  }, [documents]);

  const openTx = async (hash: string) => {
    const res = await fetch(`process.env.NEXT_PUBLIC_API/tx/${hash}`);
    const data = await res.json();
    setSelectedTx(data);
    setShowTx(true);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-10 pb-20 animate-in fade-in duration-700">

      {/* 🏛️ SYSTEM HEADER */}
      <div className="flex flex-col border-b-4 border-[#002147] pb-8 gap-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="bg-[#002147] text-white text-xs px-3 py-1 font-black tracking-widest uppercase">Verified Node</span>
            </div>
            <h1 className="text-3xl font-black text-[#002147] tracking-tighter uppercase leading-none">
              USER_TERMINAL
            </h1>
          </div>

          {session && (
            <div className="bg-white border-2 border-[#002147] p-5 flex items-center gap-8 shadow-[4px_4px_0px_#002147]">
              <div>
                <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Active Identity</p>
                <p className="text-sm font-mono font-bold text-[#002147] break-all">{session.address}</p>
              </div>
              <button
                onClick={() => { localStorage.removeItem("user"); setSession(null); }}
                className="bg-red-50 text-red-600 border border-red-200 px-5 py-2 text-xs font-black uppercase hover:bg-red-600 hover:text-white transition-all whitespace-nowrap"
              >
                Log_Out
              </button>
            </div>
          )}
        </div>

        {session && (
          <div className="flex p-1 bg-slate-100 border-2 border-slate-200 w-fit">
            <button onClick={() => setActiveSector("education")} className={`px-8 py-3 text-xs font-black uppercase tracking-widest transition-all ${activeSector === "education" ? "bg-[#002147] text-white shadow-md" : "text-slate-400"}`}>Academic_Ledger</button>
            <button onClick={() => setActiveSector("land_property")} className={`px-8 py-3 text-xs font-black uppercase tracking-widest transition-all ${activeSector === "land_property" ? "bg-[#B8860B] text-white shadow-md" : "text-slate-400"}`}>Property_Titles</button>
          </div>
        )}
      </div>

      {/* 🔐 AUTHENTICATION GATE (FIXED LOGIN) */}
      {!session && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-7 bg-white border-2 border-[#002147] p-10 shadow-[8px_8px_0px_#E2E8F0]">
            <h2 className="text-xl font-black uppercase tracking-widest text-[#002147] mb-8 flex items-center gap-3">
              <span className="w-8 h-1 bg-[#002147]" /> Secure Access
            </h2>
            <div className="space-y-6">
              <input
                placeholder="USER_NAME"
                className="w-full bg-slate-50 border-2 border-slate-200 p-4 font-bold text-sm outline-none focus:border-[#002147]"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <input
                type="password"
                placeholder="PASSPHRASE"
                className="w-full bg-slate-50 border-2 border-slate-200 p-4 font-bold text-sm outline-none focus:border-[#002147]"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
              />
              <button
                onClick={async () => {
                  const res = await fetch("process.env.NEXT_PUBLIC_API/users/login", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name, passphrase }),
                  });
                  const data = await res.json();
                  if (data.success) {
                    setSession(data);
                    localStorage.setItem("user", JSON.stringify(data));
                  } else {
                    alert("Login failed: Authentication protocol rejected credentials.");
                  }
                }}
                className="w-full bg-[#002147] text-white py-5 font-black uppercase tracking-widest hover:bg-black transition-all shadow-[6px_6px_0px_#CBD5E1]"
              >
                Establish Link
              </button>
            </div>
          </div>

          <div className="md:col-span-5 border-2 border-dashed border-slate-300 p-10 bg-slate-50 flex flex-col justify-center">
            <h3 className="text-sm font-black text-slate-400 uppercase mb-4 tracking-widest italic">Identity Generation</h3>
            <button
              onClick={async () => {
                const res = await fetch("process.env.NEXT_PUBLIC_API/users/create", { method: "POST" });
                const data = await res.json();
                if (data.success) setCreated(data);
              }}
              className="w-full border-2 border-[#002147] text-[#002147] bg-white font-black py-4 uppercase text-xs hover:bg-[#002147] hover:text-white transition-all"
            >
              Generate L1 Keypair
            </button>
            {created && (
              <div className="mt-6 p-4 bg-white border border-emerald-200 animate-in slide-in-from-top-2">
                <div className="text-[10px] font-mono text-emerald-700 space-y-1">
                  <div className="font-bold uppercase">Name: {created.name}</div>
                  <div className="break-all font-bold opacity-60 italic">Addr: {created.address}</div>
                  <div className="font-bold">Pass: {created.passphrase}</div>
                  <div className="text-[9px] mt-2 text-red-500 font-bold border-t border-red-100 pt-2">{created.mnemonic}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 📄 DOCUMENT ASSETS */}
      {session && (
        <div className="space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            {documents.filter(d => d.domain === activeSector).map((d, i) => {
              const meta = d.metadata || {};
              const history = historyMap[d.id] || [];
              const isEdu = d.domain === "education";

              return (
                <div key={i} className={`bg-white border-4 relative transition-all ${isEdu ? 'border-[#002147]' : 'border-[#B8860B]'}`}>
                  <div className={`p-4 text-white flex justify-between items-center ${isEdu ? 'bg-[#002147]' : 'bg-[#B8860B]'}`}>
                    <div className="flex flex-col">
                      <span className="text-[10px] font-black uppercase tracking-widest opacity-80">System Reference ID</span>
                      <span className="font-mono text-sm font-bold tracking-tight">{d.id}</span>
                    </div>
                    <span className="text-xs font-black px-3 py-1 bg-white/20 border border-white/30 uppercase tracking-tighter">Status: {d.status}</span>
                  </div>

                  <div className="p-8 space-y-8">
                    <div className="flex items-center gap-4">
                      <span className="text-5xl">{isEdu ? "🎓" : "🏠"}</span>
                      <h2 className="text-2xl font-black text-[#002147] uppercase italic tracking-tighter">{isEdu ? "Academic Certificate" : "Land & Property Record"}</h2>
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                      {Object.entries(meta).slice(1).map(([key, val]) => (
                        <div key={key} className={`p-4 bg-slate-50 border-l-4 ${isEdu ? 'border-[#002147]' : 'border-[#B8860B]'}`}>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{key.replace('_', ' ')}</p>
                          <p className="text-base font-black text-[#002147] uppercase truncate">{String(val)}</p>
                        </div>
                      ))}
                    </div>

                    <details className="cursor-pointer group">
                      <summary className="text-xs font-black text-slate-500 uppercase tracking-widest hover:text-[#002147] transition-colors">View Complete L1 Metadata</summary>
                      <div className="mt-4 p-5 bg-[#002147] text-[#60a5fa] font-mono text-[10px] leading-relaxed border-2 border-white/10">
                        {Object.entries(meta).map(([k, v]) => (
                          <div key={k} className="py-1 border-b border-white/5 last:border-0"><span className="opacity-50">{k}:</span> {String(v)}</div>
                        ))}
                      </div>
                    </details>

                    <div className="border-t-2 border-slate-100 pt-8">
                      <p className="text-xs font-black text-[#002147] uppercase tracking-widest mb-6 flex items-center gap-2">
                        <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
                        Cryptographic Provenance
                      </p>
                      <div className="space-y-4">
                        {history.map((h, idx) => (
                          <div key={idx} className="p-5 bg-white border-2 border-slate-100 rounded-sm hover:border-blue-200 transition-all">
                            <div className="flex justify-between items-center mb-3">
                              <span className="text-[10px] font-black uppercase text-slate-700">{h.type === "ISSUED" ? "📄 GENESIS_BLOCK" : "🔁 TRANSFER_EVENT"}</span>
                              <button onClick={() => openTx(h.txhash)} className="text-[11px] font-mono text-blue-600 font-black hover:underline underline-offset-4">TX: {h.txhash.slice(0, 16)}...</button>
                            </div>
                            <div className="text-xs font-mono text-slate-500 break-all space-y-1">
                              <p><span className="text-slate-400">FROM:</span> {h.from}</p>
                              <p><span className="text-slate-400">TO:</span> {h.to}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {!isEdu && (
                      <button onClick={() => setActiveTransfer(activeTransfer === d.id ? null : d.id)} className="w-full bg-[#B8860B] text-white py-5 font-black uppercase text-xs tracking-[0.2em] hover:bg-black transition-all shadow-[6px_6px_0px_#fef9c3]">
                        {activeTransfer === d.id ? "Abort Action" : "Initialize Asset Transfer"}
                      </button>
                    )}

                    {activeTransfer === d.id && !isEdu && (
                      <div className="mt-4 p-6 bg-slate-50 border-2 border-dashed border-[#B8860B] animate-in zoom-in-95 duration-300">
                        <input
                          placeholder="Recipient L1 Address"
                          className="w-full border-2 border-[#B8860B] p-3 text-xs font-bold outline-none mb-3"
                          onChange={(e) => setNewOwnerMap(p => ({ ...p, [d.id]: e.target.value }))}
                        />
                        <button
                          onClick={async () => {
                            const res = await fetch("process.env.NEXT_PUBLIC_API/users/transfer", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ id: d.id, newOwner: newOwnerMap[d.id], userName: session.name }),
                            });
                            const data = await res.json();
                            if (data.success) {
                              alert("✅ Asset Broadcast Successful");
                              window.location.reload();
                            } else {
                              alert("❌ Transfer protocol rejected by node.");
                            }
                          }}
                          className="w-full bg-[#00563B] text-white py-3 font-black text-[10px] uppercase tracking-widest"
                        >
                          Confirm & Sign Transaction
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 📂 ARCHIVE: PREVIOUSLY OWNED WITH VERTICAL TIMELINE */}
          {previousDocs.length > 0 && (
            <div className="mt-20 space-y-10">
              <h2 className="text-sm font-black text-slate-400 uppercase tracking-[0.5em] flex items-center gap-4">
                Historical_Archive <div className="h-[2px] flex-1 bg-slate-200" />
              </h2>

              <div className="grid grid-cols-1 gap-6">
                {previousDocs.map((h, i) => {
                  const isExpanded = expandedArchive === h.id;
                  const isEdu = h.domain === "education" || h.id.includes("edu");
                  const meta = h.metadata || {};

                  return (
                    <div
                      key={i}
                      className={`border-2 transition-all bg-white shadow-sm hover:shadow-md ${isExpanded ? 'border-[#002147]' : 'border-slate-200'}`}
                    >
                      <div className="p-6 cursor-pointer" onClick={() => setExpandedArchive(isExpanded ? null : h.id)}>
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                          <div className="flex items-center gap-4">
                            <span className={`text-3xl ${isExpanded ? 'opacity-100' : 'grayscale opacity-50'}`}>{isEdu ? "🎓" : "🏠"}</span>
                            <div>
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Archived {isEdu ? 'Academic' : 'Property'} Reference</p>
                              <p className="font-mono text-lg font-bold text-[#002147] tracking-tighter break-all">{h.id}</p>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-3">
                            <button onClick={(e) => { e.stopPropagation(); openTx(h.transferTx); }} className="px-4 py-2 border-2 border-blue-600 text-blue-600 font-black text-[10px] uppercase hover:bg-blue-600 hover:text-white transition-all">Exit Receipt ↗</button>
                            {h.issueTx && <button onClick={(e) => { e.stopPropagation(); openTx(h.issueTx!); }} className="px-4 py-2 border-2 border-slate-400 text-slate-500 font-black text-[10px] uppercase hover:bg-slate-400 hover:text-white transition-all">Genesis Block ↗</button>}
                          </div>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="p-8 bg-slate-50 border-t-2 border-slate-100 animate-in slide-in-from-top-4 duration-300">
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                            <div className="lg:col-span-4 space-y-6">
                              <div className={`p-6 border-2 bg-white ${isEdu ? 'border-[#002147]/20' : 'border-[#B8860B]/20'}`}>
                                <p className="text-[9px] font-black text-slate-300 uppercase mb-4 tracking-tighter italic">L1 Snapshot Data</p>
                                <div className="space-y-4">
                                  <h4 className="text-sm font-black text-[#002147] uppercase underline decoration-2 underline-offset-4">{isEdu ? "Verified Diploma" : "Property Deed"}</h4>
                                  <div className="space-y-3">
                                    {Object.entries(meta).slice(0, 4).map(([key, val]) => (
                                      <div key={key}>
                                        <p className="text-[8px] font-black text-slate-400 uppercase">{key}</p>
                                        <p className="text-[11px] font-bold text-slate-700 uppercase leading-tight">{String(val)}</p>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="lg:col-span-8 space-y-6">
                              <h4 className="text-xs font-black text-[#002147] uppercase tracking-[0.2em] flex items-center gap-2">
                                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                                Forensic Audit Trail
                              </h4>
                              <div className="relative pl-8 space-y-8 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-200">
                                <div className="relative">
                                  <div className="absolute -left-[25px] w-4 h-4 rounded-full border-4 border-white bg-slate-400 shadow-sm" />
                                  <div className="bg-white p-5 border border-slate-200">
                                    <div className="flex justify-between items-center mb-2">
                                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">01_GENESIS_ISSUANCE</span>
                                      {h.issueTx && <button onClick={() => openTx(h.issueTx!)} className="text-[10px] font-mono text-blue-600 font-bold hover:underline">TX_HASH ↗</button>}
                                    </div>
                                    <p className="text-[11px] font-mono text-slate-500 break-all leading-tight italic">Origin: SYSTEM_GENESIS_AUTHORITY</p>
                                  </div>
                                </div>
                                <div className="relative">
                                  <div className="absolute -left-[25px] w-4 h-4 rounded-full border-4 border-white bg-blue-600 shadow-sm" />
                                  <div className="bg-white p-5 border border-blue-100 shadow-sm">
                                    <div className="flex justify-between items-center mb-4">
                                      <span className="text-[9px] font-black text-blue-600 uppercase tracking-widest">02_OWNERSHIP_EXIT</span>
                                      <button onClick={() => openTx(h.transferTx)} className="text-[10px] font-mono text-blue-600 font-bold hover:underline">TX_HASH ↗</button>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[10px] font-mono border-t border-slate-50 pt-3">
                                      <div><p className="text-slate-400 font-bold uppercase mb-1">Transfer From</p><p className="break-all text-slate-600">{h.from}</p></div>
                                      <div><p className="text-slate-400 font-bold uppercase mb-1">Transfer To</p><p className="break-all text-blue-600 font-bold">{h.to}</p></div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div className="p-3 bg-slate-900 rounded-sm text-center">
                                <p className="text-[8px] font-black text-blue-400 uppercase tracking-[0.4em]">Archived_LOCKED_IN_BLOCK_{h.transferTx.slice(0, 12)}</p>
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
        </div>
      )}

      {/* 🔍 TRANSACTION MODAL */}
      {showTx && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-[#002147]/90 backdrop-blur-md">
          <div className="bg-white border-4 border-[#002147] w-full max-w-3xl max-h-[85vh] flex flex-col shadow-[16px_16px_0px_rgba(0,0,0,0.3)]">
            <div className="p-6 border-b-4 border-slate-100 flex justify-between items-center bg-slate-50">
              <h2 className="text-base font-black text-[#002147] tracking-[0.3em] uppercase italic underline underline-offset-8">Blockchain_Receipt</h2>
              <button onClick={() => setShowTx(false)} className="px-4 py-2 bg-slate-200 font-black text-xs uppercase hover:bg-red-500 hover:text-white">Close_X</button>
            </div>
            <div className="p-10 bg-[#002147] flex-1 overflow-auto">
              <pre className="text-emerald-400 font-mono text-sm leading-relaxed selection:bg-emerald-500/30">
                {JSON.stringify(selectedTx, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
"use client";

import { useEffect, useState } from "react";

export default function IssuerPage() {
  const [session, setSession] = useState<any>(null);
  const [issuerInfo, setIssuerInfo] = useState<any>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState<any>(null);
  const [name, setName] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [selectedTx, setSelectedTx] = useState<any>(null);
  const [showTx, setShowTx] = useState(false);
  const [historyMap, setHistoryMap] = useState<{ [key: string]: any[] }>({});

  const [education, setEducation] = useState({
    owner: "",
    name: "",
    course: "",
    institute: "",
    year: "",
    grade: "",
  });

  const [land_property, setLand_property] = useState({
    owner: "",
    propertyId: "",
    location: "",
    area: "",
    type: "",
  });

  // Logic remains identical to your provided code
  useEffect(() => {
    const stored = localStorage.getItem("issuer");
    if (stored) setSession(JSON.parse(stored));
  }, []);

  useEffect(() => {
    if (!session) return;
    fetch("http://localhost:4000/issuers")
      .then((r) => r.json())
      .then((d) => {
        const found = d.issuers.find((i: any) => i.address === session.address);
        setIssuerInfo(found || null);
      });
  }, [session]);

  useEffect(() => {
    if (!issuerInfo) return;
    fetch(`http://localhost:4000/documents?issuer=${issuerInfo.address}`)
      .then((r) => r.json())
      .then((d) => setDocuments(d.documents || []));
  }, [issuerInfo]);

  useEffect(() => {
    if (!documents.length) return;
    documents.forEach((doc) => {
      fetch(`http://localhost:4000/documents/full-history/${doc.id}`)
        .then((r) => r.json())
        .then((d) => {
          setHistoryMap((prev) => ({ ...prev, [doc.id]: d.timeline || [] }));
        });
    });
  }, [documents]);

  const generateDocId = () => {
    const array = new Uint32Array(1);
    window.crypto.getRandomValues(array);
    const random8Digit = (array[0] % 90000000) + 10000000;
    return `pramaan-${random8Digit}-${Date.now()}`;
  };

  const issue = async () => {
    if (!issuerInfo) return;
    setLoading(true);
    let metadata: any = {};
    let owner = "";
    if (issuerInfo.domain === "education") {
      metadata = education;
      owner = education.owner;
    }
    if (issuerInfo.domain === "land_property") {
      metadata = land_property;
      owner = land_property.owner;
    }
    try {
      const docId = generateDocId();
      const res = await fetch("http://localhost:4000/issuer/docreg", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: docId,
          owner,
          metadata,
          type: issuerInfo.domain === "land_property" ? "land_property" : issuerInfo.domain,
          issuerName: session.name,
          issuerAddress: session.address,
        }),
      });
      const data = await res.json();
      if (data.success) alert(`✅ Document issued\nID: ${docId}`);
      else alert(data.error || "❌ Failed");
    } catch (err) {
      alert("❌ Network / Server error");
    }
    setLoading(false);
  };

  const openTx = async (hash: string) => {
    const res = await fetch(`http://localhost:4000/tx/${hash}`);
    const data = await res.json();
    setSelectedTx(data);
    setShowTx(true);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-10 pb-20 animate-in fade-in duration-700">
      
      {/* 🏛️ HEADER SECTION */}
      <div className="flex flex-col border-b-4 border-[#002147] pb-6 gap-6">
        <div className="flex justify-between items-end">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="bg-[#002147] text-white text-[10px] px-2 py-0.5 font-black tracking-widest uppercase">L2 Gateway Node</span>
              {issuerInfo && <span className="text-[10px] font-mono text-emerald-600 font-bold uppercase animate-pulse">● Connected_Live</span>}
            </div>
            <h1 className="text-3xl font-black text-[#002147] tracking-tighter uppercase leading-none">Issuer_Panel</h1>
          </div>

          {session && (
            <div className="bg-white border-2 border-[#002147] p-3 flex items-center gap-6 shadow-[4px_4px_0px_#002147]">
              <div className="text-right">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Signed Address</p>
                <p className="text-xs font-mono font-bold text-[#002147]">{session.address.slice(0, 20)}...</p>
              </div>
              <button 
                onClick={() => { localStorage.removeItem("issuer"); setSession(null); }}
                className="bg-red-50 text-red-600 border border-red-100 px-3 py-1.5 text-[10px] font-black uppercase hover:bg-red-600 hover:text-white transition-all"
              >
                Disconnect
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        
        {/* LEFT COLUMN: Controls & Forms */}
        <div className="lg:col-span-5 space-y-8">
          
          {/* LOGIN / CREATE */}
          {!session && (
            <div className="bg-white border-2 border-[#002147] p-8 shadow-[8px_8px_0px_#E2E8F0] space-y-6">
              <h2 className="text-xs font-black text-[#002147] uppercase tracking-[0.2em] mb-4">Command Login</h2>
              <div className="space-y-4">
                <input
                  placeholder="Issuer Name"
                  className="w-full bg-slate-50 border-2 border-slate-100 p-4 text-sm font-bold outline-none focus:border-[#002147]"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <input
                  placeholder="Passphrase"
                  type="password"
                  className="w-full bg-slate-50 border-2 border-slate-100 p-4 text-sm font-bold outline-none focus:border-[#002147]"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <button
                    onClick={async () => {
                      const res = await fetch("http://localhost:4000/issuer/login", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ name, passphrase }),
                      });
                      const data = await res.json();
                      if (data.success) { setSession(data); localStorage.setItem("issuer", JSON.stringify(data)); } 
                      else alert("Login failed");
                    }}
                    className="bg-[#002147] text-white py-4 font-black uppercase text-[10px] tracking-widest hover:bg-black transition-all"
                  >
                    Authenticate
                  </button>
                  <button
                    onClick={async () => {
                      const res = await fetch("http://localhost:4000/issuer/create", { method: "POST" });
                      const data = await res.json();
                      if (data.success) setCreated(data);
                    }}
                    className="border-2 border-[#002147] text-[#002147] py-4 font-black uppercase text-[10px] tracking-widest hover:bg-slate-50 transition-all"
                  >
                    Initialize ID
                  </button>
                </div>
              </div>

              {created && (
                <div className="mt-6 p-4 bg-slate-900 border-b-4 border-emerald-500 font-mono text-[10px] space-y-3 text-white">
                  <div><p className="text-slate-500 uppercase">Address:</p><p className="text-emerald-400 font-bold break-all">{created.address}</p></div>
                  <div><p className="text-slate-500 uppercase">Passphrase:</p><p className="text-blue-300 font-bold italic">{created.passphrase}</p></div>
                  <div className="text-[8px] text-slate-400 italic mt-2 opacity-60 uppercase">Save Mnemonic Safely: {created.mnemonic}</div>
                </div>
              )}
            </div>
          )}

          {/* STATUS BLOCK */}
          {session && (
            <div className={`p-6 border-2 shadow-[8px_8px_0px_#f1f5f9] transition-all ${issuerInfo ? 'bg-emerald-50 border-emerald-500' : 'bg-amber-50 border-amber-500'}`}>
              <div className="flex justify-between items-start mb-4">
                 <h2 className={`text-xs font-black uppercase tracking-widest ${issuerInfo ? 'text-emerald-700' : 'text-amber-700'}`}>
                   {issuerInfo ? '✔ Protocol_Link_Verified' : '⚠ Peer_Synchronization_Error'}
                 </h2>
              </div>
              {issuerInfo ? (
                <div className="space-y-1 text-[10px] font-bold text-emerald-800 uppercase tracking-tighter italic">
                  <div>Domain_Jurisdiction: {issuerInfo.domain}</div>
                  <div>Parent_Validator: {issuerInfo.validator.slice(0, 15)}...</div>
                </div>
              ) : (
                <p className="text-[10px] font-bold text-amber-800 uppercase leading-relaxed">
                  Issuer identity broadcasted but not yet authorized by a Validator node. 
                  Please provision this key through the Validator System.
                </p>
              )}
            </div>
          )}

          {/* REGISTRATION FORMS */}
          {issuerInfo && (
            <div className="bg-white border-2 border-[#002147] p-8 shadow-[8px_8px_0px_#F8FAFC] space-y-6 animate-in slide-in-from-left">
              <h2 className="text-lg font-black text-[#002147] italic uppercase flex items-center gap-3">
                <span className="w-2 h-6 bg-[#002147]" />
                Registry_Deployment
              </h2>
              
              <div className="space-y-4">
                {issuerInfo.domain === "education" && (
                  <div className="space-y-3">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 border-b pb-1">Academic Certificate Metadata</p>
                    {["owner", "name", "course", "institute", "year", "grade"].map((field) => (
                      <input 
                        key={field}
                        placeholder={field.toUpperCase()} 
                        className="w-full bg-slate-50 border-2 border-slate-100 p-3 text-sm font-bold outline-none focus:border-[#002147]"
                        onChange={(e) => setEducation({ ...education, [field]: e.target.value })} 
                      />
                    ))}
                  </div>
                )}

                {issuerInfo.domain === "land_property" && (
                  <div className="space-y-3">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 border-b pb-1">Land Asset Metadata</p>
                    {["owner", "propertyId", "location", "area", "type"].map((field) => (
                      <input 
                        key={field}
                        placeholder={field.toUpperCase()} 
                        className="w-full bg-slate-50 border-2 border-slate-100 p-3 text-sm font-bold outline-none focus:border-[#002147]"
                        onChange={(e) => setLand_property({ ...land_property, [field]: e.target.value })} 
                      />
                    ))}
                  </div>
                )}

                <button
                  onClick={issue}
                  disabled={loading}
                  className="w-full bg-[#002147] text-white py-5 font-black uppercase text-xs tracking-widest hover:bg-emerald-600 transition-all shadow-[6px_6px_0px_#CBD5E1] disabled:opacity-50"
                >
                  {loading ? "BROADCASTING_TX..." : "DEPLOY_TO_BLOCKCHAIN"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Ledger History */}
        <div className="lg:col-span-7 space-y-8">
          {issuerInfo && (
            <div className="space-y-6">
              <h2 className="text-xs font-black text-slate-400 uppercase tracking-[0.4em] flex items-center gap-4">
                Issued_Ledger_Entries
                <span className="h-[1px] flex-1 bg-slate-200" />
              </h2>

              <div className="space-y-6">
                {documents.length === 0 ? (
                  <div className="h-40 border-4 border-dashed border-slate-100 flex items-center justify-center grayscale opacity-30">
                    <p className="text-sm font-black uppercase tracking-widest">No Protocol Entries Found</p>
                  </div>
                ) : (
                  documents.map((d, i) => {
                    const timeline = historyMap[d.id] || [];
                    const currentOwner = timeline.length > 0 ? timeline[timeline.length - 1].to : d.owner;
                    let meta: any = {};
                    try { meta = typeof d.metadata === "string" ? JSON.parse(d.metadata) : d.metadata || {}; } catch { meta = {}; }

                    return (
                      <div key={i} className="bg-white border-2 border-[#002147] overflow-hidden shadow-sm group">
                        {/* Entry Header */}
                        <div className="bg-slate-50 p-4 border-b border-slate-100 flex justify-between items-center">
                          <div className="flex flex-col">
                            <span className="text-[8px] font-black text-slate-400 uppercase">System_UID</span>
                            <span className="font-mono text-xs font-bold text-[#002147]">{d.id}</span>
                          </div>
                          <span className={`text-[10px] font-black px-2 py-0.5 uppercase ${d.status === 'ISSUED' ? 'text-emerald-600' : 'text-blue-600'}`}>
                            {d.status}
                          </span>
                        </div>

                        {/* Metadata View */}
                        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                          <div className="space-y-3">
                            <p className="text-[10px] font-black text-slate-400 uppercase mb-2 italic">Entity Metadata</p>
                            {d.domain === "education" ? (
                              <div className="space-y-1 text-xs">
                                <p className="font-black text-[#002147] uppercase leading-none mb-1 tracking-tighter text-sm">🎓 Certificate</p>
                                <p className="text-slate-500 font-bold uppercase text-[10px]">Student: <span className="text-slate-800 italic">{meta.name}</span></p>
                                <p className="text-slate-500 font-bold uppercase text-[10px]">Institute: <span className="text-slate-800 italic">{meta.institute}</span></p>
                                <p className="text-slate-500 font-bold uppercase text-[10px]">Course: <span className="text-slate-800 italic">{meta.course}</span></p>
                              </div>
                            ) : (
                              <div className="space-y-1 text-xs">
                                <p className="font-black text-[#002147] uppercase leading-none mb-1 tracking-tighter text-sm">🏠 Land Record</p>
                                <p className="text-slate-500 font-bold uppercase text-[10px]">Location: <span className="text-slate-800 italic">{meta.location}</span></p>
                                <p className="text-slate-500 font-bold uppercase text-[10px]">Area: <span className="text-slate-800 italic">{meta.area}</span></p>
                              </div>
                            )}
                            <div className="pt-2">
                               <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">L1_Ownership_Key</p>
                               <p className="font-mono text-[10px] text-emerald-600 break-all">{currentOwner}</p>
                            </div>
                          </div>

                          {/* Blockchain Timeline Section */}
                          <div className="space-y-3">
                            <p className="text-[10px] font-black text-slate-400 uppercase mb-2 italic">Blockchain_Timeline</p>
                            <div className="space-y-3 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
                              {timeline.length === 0 ? (
                                <div className="p-4 border-2 border-dashed border-slate-100 rounded text-center font-black text-[9px] text-slate-300 uppercase italic">Awaiting Consensus</div>
                              ) : (
                                timeline.map((t, idx) => (
                                  <div key={idx} className="relative pl-6 border-l-2 border-slate-100 pb-1 last:pb-0">
                                    <div className="absolute -left-[5px] top-1 w-2 h-2 rounded-full bg-[#002147]" />
                                    <p className="text-[9px] font-black text-[#002147] uppercase tracking-tighter">{t.type}</p>
                                    <div 
                                      className="text-[8px] font-mono text-blue-500 truncate cursor-pointer hover:underline hover:text-black transition-all uppercase"
                                      onClick={() => openTx(t.txhash)}
                                    >
                                      TX: {t.txhash.slice(0, 30)}...
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 🧾 TRANSACTION POPUP */}
      {showTx && (
        <div className="fixed inset-0 bg-[#002147]/95 backdrop-blur-md z-[100] flex items-center justify-center p-6 animate-in fade-in zoom-in-95 duration-300">
          <div className="bg-white border-4 border-white w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-6 border-b-2 border-slate-100 bg-slate-50 flex justify-between items-center">
              <div>
                <h2 className="text-sm font-black text-[#002147] uppercase tracking-[0.3em]">Protocol_Audit_Trace</h2>
                <p className="text-[9px] font-mono font-bold text-slate-400 mt-1 uppercase italic tracking-tighter">Hash_Verified_Security</p>
              </div>
              <button
                onClick={() => setShowTx(false)}
                className="px-6 py-2 bg-[#002147] text-white font-black text-[10px] uppercase hover:bg-red-600 transition-all"
              >
                Close_Trace
              </button>
            </div>
            <div className="p-8 flex-1 overflow-auto bg-white">
              <pre className="text-[11px] font-mono text-[#002147] bg-slate-50 p-6 border border-slate-100 whitespace-pre-wrap break-all leading-relaxed">
                {JSON.stringify(selectedTx, null, 4)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
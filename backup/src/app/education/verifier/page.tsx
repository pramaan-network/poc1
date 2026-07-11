"use client";

import { useState, useEffect } from "react";
import { QRCodeCanvas } from "qrcode.react";

export default function VerifierPage() {
  const [input, setInput] = useState("");
  const [result, setResult] = useState<any>(null);
  const [auditTrail, setAuditTrail] = useState<any[]>([]); // New state for history
  const [loading, setLoading] = useState(false);
  const [selectedTx, setSelectedTx] = useState<any>(null);
  const [showTx, setShowTx] = useState(false);
  const [qrData, setQrData] = useState("");
  const [showQR, setShowQR] = useState(false);
  const [currentRequest, setCurrentRequest] = useState<any>(null);
  const [verified, setVerified] = useState(false);
  const domain = result?.document?.domain?.toLowerCase() || "";
  const metadata = result?.valid ? result.document.metadata || {} : {};
  const isLand = domain === "land_property" || !!metadata.propertyId;
  const isEdu = (domain === "education" || !!metadata.course) && !isLand;

  const verify = async () => {
    if (!input) return;
    setLoading(true);
    setResult(null);
    setAuditTrail([]);

    try {
      // 1. Primary Verification
      const res = await fetch(`process.env.NEXT_PUBLIC_API/verify/${input}`);
      const data = await res.json();

      if (data?.valid && data?.document) {
        setResult(data);
        // 2. Immediate Forensic Audit: Fetch full lifecycle history
        const historyRes = await fetch(`process.env.NEXT_PUBLIC_API/documents/full-history/${data.document.id}`);
        const historyData = await historyRes.json();
        setAuditTrail(historyData.timeline || []);
      } else {
        setResult({ valid: false, error: "Record not found in Sovereign Ledger" });
      }
    } catch (e) {
      setResult({ valid: false, error: "Protocol Communication Error" });
    }
    setLoading(false);
  };
  useEffect(() => {
    if (!currentRequest) return;

    const interval = setInterval(async () => {
      try {
        const now = Date.now();

        // ⛔ STOP if expired
        if (now > currentRequest.timestamp + currentRequest.expiresIn) {
          console.log("⏳ Request expired");
          clearInterval(interval);
          return;
        }

        const res = await fetch(
          `process.env.NEXT_PUBLIC_API/verification/status/${currentRequest.nonce}`
        );

        const data = await res.json();

        if (data.verified) {
          setVerified(true);
          clearInterval(interval);
        }
      } catch (err) {
        console.error("Polling error", err);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [currentRequest]);

  const openTx = async (hash: string) => {
    const res = await fetch(`process.env.NEXT_PUBLIC_API/tx/${hash}`);
    const data = await res.json();
    setSelectedTx(data);
    setShowTx(true);
  };

  const generateRequest = async () => {
    if (!result?.document) return;

    const request = {
      type: "VERIFY_REQUEST",
      docId: result.document.id,
      owner: result.document.owner,
      verifier: "VERIFIER_PORTAL",
      nonce: crypto.randomUUID(),
      timestamp: Date.now(),
      expiresIn: 60000
    };

    setQrData(JSON.stringify(request));
    setShowQR(true);

    // 🔥 STORE CURRENT REQUEST
    setCurrentRequest(request);
    setVerified(false);

    try {
      await fetch("process.env.NEXT_PUBLIC_API/verification/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(request)
      });
    } catch (err) {
      console.error("Failed to store request", err);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-10 pb-20 animate-in fade-in duration-700">

      {/* 🏛️ TERMINAL HEADER */}
      <div className="text-center space-y-2 border-b-2 border-[#002147] pb-8">
        <h1 className="text-2xl font-black text-[#002147] tracking-tighter uppercase leading-none">
          PRAMAAN_VERIFIER
        </h1>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.3em] mt-2">
          Forensic L1 Audit Terminal
        </p>
      </div>

      {/* 🔍 INPUT TERMINAL */}
      <div className="flex flex-col md:flex-row shadow-[6px_6px_0px_#E2E8F0] border-2 border-[#002147]">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="ENTER SOVEREIGN REF_ID (UID)"
          className="flex-1 bg-white px-6 py-4 text-sm font-bold uppercase tracking-widest outline-none"
        />
        <button
          onClick={verify}
          disabled={loading}
          className="bg-[#002147] text-white px-10 py-4 font-black uppercase tracking-widest hover:bg-black transition-all disabled:opacity-50"
        >
          {loading ? "SEARCHING..." : "VALIDATE"}
        </button>
      </div>

      {/* 📜 DYNAMIC VERIFICATION RESULT */}
      {result && (
        <div className={`border-4 animate-in zoom-in-95 duration-300 ${!result.valid ? 'border-red-600' : isLand ? 'border-[#B8860B]' : 'border-[#002147]'
          }`}>

          {result.valid ? (
            <div className="bg-white">
              {/* STATUS BAR */}
              <div className={`p-5 flex items-center justify-between text-white ${isLand ? 'bg-[#B8860B]' : 'bg-[#002147]'}`}>
                <div className="flex items-center gap-4">
                  <span className="text-2xl">{isLand ? "🏠" : "🎓"}</span>
                  <div className="flex flex-col">
                    <span className="text-[9px] font-black uppercase tracking-widest opacity-80">Sector Identification</span>
                    <span className="text-base font-black uppercase italic tracking-tighter">
                      {isLand ? "Land Property Title" : isEdu ? "Academic Credential" : "Registry Record"}
                    </span>
                  </div>
                </div>
                <div className="text-right border-l border-white/20 pl-4">
                  <p className="text-[8px] font-black uppercase opacity-60">Block_Status</p>
                  <p className="text-[10px] font-bold uppercase italic">Verified_Immutably</p>
                </div>
              </div>

              <div className="p-8 space-y-12">
                {/* 👤 REGISTERED HOLDER */}
                <div className="flex flex-col items-center text-center px-4">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Current Legal Holder</p>
                  <h2 className={`text-xl font-mono font-bold break-all leading-tight max-w-full px-4 py-2 rounded border-b-2 ${isLand ? 'text-[#B8860B] border-[#B8860B]/20 bg-[#B8860B]/5' : 'text-[#002147] border-[#002147]/20 bg-[#002147]/5'
                    }`}>
                    {metadata.name || result.document.owner || "L1_ASSET_HOLDER"}
                  </h2>
                </div>

                {/* 🛡️ THE AUDIT TRAIL (CHRONOLOGICAL TIMELINE) */}
                <div className="space-y-6">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] flex items-center gap-3">
                    <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                    Cryptographic_Audit_Trail
                  </p>

                  <div className="relative pl-8 space-y-8 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-100">
                    {auditTrail.length > 0 ? (
                      auditTrail.map((event, idx) => (
                        <div key={idx} className="relative group">
                          {/* Point */}
                          <div className={`absolute -left-[25px] w-4 h-4 rounded-full border-4 border-white shadow-sm transition-colors ${event.type === 'ISSUED' ? 'bg-slate-400' : 'bg-blue-600'
                            }`} />

                          <div className="bg-slate-50 p-4 border border-slate-200 group-hover:border-[#002147]/20 transition-all">
                            <div className="flex justify-between items-center mb-2">
                              <span className="text-[9px] font-black text-[#002147] uppercase tracking-widest">
                                {event.type === 'ISSUED' ? '01_GENESIS_ISSUANCE' : `0${idx + 1}_OWNERSHIP_TRANSFER`}
                              </span>
                              <button onClick={() => openTx(event.txhash)} className="text-[10px] font-mono text-blue-600 font-bold hover:underline">TX_RECEIPT ↗</button>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[10px] font-mono">
                              <div><p className="text-slate-400 font-bold uppercase mb-0.5">Origin</p><p className="break-all text-slate-600">{event.from}</p></div>
                              <div><p className="text-slate-400 font-bold uppercase mb-0.5">Recipient</p><p className="break-all text-slate-600 font-bold">{event.to}</p></div>
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-[10px] text-slate-400 italic">Sequencing blockchain events...</div>
                    )}
                  </div>
                </div>

                {/* DYNAMIC METADATA GRID */}
                <div className="bg-white border border-slate-200 overflow-hidden">
                  {/* Header Bar for Mapping */}
                  <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 flex justify-between items-center">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">
                      Current_State_Mapping
                    </span>
                    <span className="text-[9px] font-mono text-slate-400">
                      HASH_VERIFIED_DATA
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {Object.entries(metadata).map(([key, val]) => (
                      <div key={key} className="grid grid-cols-12 group hover:bg-slate-50/50 transition-colors">
                        {/* Label Column */}
                        <div className="col-span-4 bg-slate-50/30 px-4 py-3 border-r border-slate-100 flex items-center">
                          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">
                            {key.replace('_', ' ')}
                          </p>
                        </div>

                        {/* Value Column */}
                        <div className="col-span-8 px-4 py-3 flex items-center">
                          <p className={`text-[11px] font-bold uppercase tracking-tight break-all ${key === 'owner' ? 'font-mono text-blue-600' : 'text-slate-800'
                            }`}>
                            {String(val)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Footer Security Seal */}
                  <div className="p-2 bg-slate-50/80 border-t border-slate-200 flex justify-center">
                    <div className="flex gap-1">
                      {[...Array(12)].map((_, i) => (
                        <div key={i} className="w-1 h-1 bg-slate-200 rounded-full" />
                      ))}
                    </div>
                  </div>
                </div>

                {/* ACTION SECTION */}
                <div className="flex flex-col items-center gap-4 mt-6">
                  <button
                    onClick={generateRequest}
                    className="bg-green-600 text-white px-6 py-3 font-bold"
                  >
                    REQUEST OWNERSHIP PROOF
                  </button>

                  {showQR && (
                    <div className="mt-4 text-center">
                      <p className="text-xs font-bold mb-2">SCAN TO APPROVE</p>
                      <QRCodeCanvas value={qrData} size={220} />
                    </div>
                  )}

                  {currentRequest && (
                    <p className="text-[10px] text-slate-400 mt-2">
                      Request ID: {currentRequest.nonce.slice(0, 10)}...
                    </p>
                  )}

                  {currentRequest && !verified && (
                    <p className="text-xs text-yellow-600 font-bold mt-2">
                      Waiting for user approval...
                    </p>
                  )}

                  {verified && (
                    <div className="mt-4 text-center border-2 border-green-600 p-4 bg-green-50">
                      <p className="text-green-700 font-black text-lg">
                        ✅ OWNERSHIP VERIFIED
                      </p>
                    </div>
                  )}
                </div>


                {/* FOOTER REF */}
                <div className="flex flex-col md:flex-row justify-between items-center gap-4 text-[9px] font-black uppercase text-slate-400 tracking-widest">
                  <span>Ref_ID: {result.document.id}</span>
                  <span>MetaRealm Technologies // Pramaan L1</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white p-20 text-center space-y-4">
              <div className="text-5xl">🚫</div>
              <h2 className="text-xl font-black text-red-600 uppercase italic tracking-tighter">Validation_Failure</h2>
              <p className="text-[10px] font-bold text-slate-400 max-w-xs mx-auto uppercase leading-relaxed">The ID provided could not be matched against any valid block in the consensus ledger.</p>
              <button onClick={() => setResult(null)} className="text-[10px] font-black text-slate-300 uppercase underline hover:text-red-500 transition-colors">Abort & Reset</button>
            </div>
          )}
        </div>
      )}

      {/* 🔍 TRANSACTION MODAL */}
      {showTx && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#002147]/90 backdrop-blur-md">
          <div className="bg-white border-2 border-[#002147] w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl">
            <div className="p-4 border-b flex justify-between items-center bg-slate-50">
              <h2 className="text-xs font-black text-[#002147] uppercase tracking-widest italic flex items-center gap-2">
                <span className="w-2 h-2 bg-[#002147] rounded-full" /> Block_Metadata_Audit
              </h2>
              <button onClick={() => setShowTx(false)} className="px-3 py-1 bg-slate-200 font-black text-[9px] uppercase hover:bg-red-500 hover:text-white transition-all rounded-sm">Close</button>
            </div>
            <div className="p-6 bg-[#002147] flex-1 overflow-auto">
              <pre className="text-blue-300 font-mono text-[11px] leading-relaxed selection:bg-blue-500/30">
                {JSON.stringify(selectedTx, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
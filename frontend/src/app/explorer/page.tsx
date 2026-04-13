"use client";

import { useEffect, useState } from "react";

export default function Explorer() {
  const [data, setData] = useState<any>({});
  const [selected, setSelected] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [time, setTime] = useState(Date.now());
  const [panel, setPanel] = useState<"doc" | "issuer" | "block" | "tx" | "search">("doc");
  const [extra, setExtra] = useState<any>(null);
  const [auditTrail, setAuditTrail] = useState<any[]>([]); // 🔥 Added for document lifecycle
  const [mounted, setMounted] = useState(false);
  const [showInspector, setShowInspector] = useState(false);

  const [issuerFilter, setIssuerFilter] = useState("");
  const [classFilter, setClassFilter] = useState<"ALL" | "SBT" | "NFT">("ALL");

  const fetchAll = async () => {
    try {
      const res = await fetch("http://localhost:4000/explorer/overview");
      const d = await res.json();
      setData(d || {});
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    setMounted(true);
    fetchAll();
    const i = setInterval(fetchAll, 4000);
    const t = setInterval(() => setTime(Date.now()), 1000);
    return () => { clearInterval(i); clearInterval(t); };
  }, []);

  const stats = data.stats || {};
  const analytics = data.analytics || {};
  const tokenStats = analytics.tokenTypeStats || { SBT: 0, NFT: 0 };

  const documents = (data.documents || []).filter((d: any) => {
    const matchesSearch = d.id?.toLowerCase().includes(search.toLowerCase());
    const matchesIssuer = issuerFilter ? d.issuer?.toLowerCase().includes(issuerFilter.toLowerCase()) : true;
    const matchesClass = classFilter === "ALL" ? true : d.token_type === classFilter;
    return matchesSearch && matchesIssuer && matchesClass;
  });

  // 🔥 Open Document with Full Forensic Audit Trail
  const handleDocClick = async (d: any) => {
    setSelected(d);
    setPanel("doc");
    setShowInspector(true);
    setAuditTrail([]); // Reset trail

    try {
      const historyRes = await fetch(`http://localhost:4000/documents/full-history/${d.id}`);
      const historyData = await historyRes.json();
      setAuditTrail(historyData.timeline || []);
    } catch (e) {
      console.error("Forensic history fetch failed", e);
    }
  };

  const openBlock = async (h: number) => {
    try {
      setPanel("block");
      setShowInspector(true);
      setExtra(null);
      const res = await fetch(`http://localhost:4000/block/${h}`);
      const d = await res.json();
      const txList = d.txs && d.txs.length > 0 ? d.txs : (d.block?.data?.txs || []);
      setExtra({ height: h, hash: d.block_id?.hash || "SEALED", time: d.block?.header?.time, txs: txList, isBlock: true });
    } catch (e) { console.error(e); }
  };

  const openTx = async (hash: string) => {
    const res = await fetch(`http://localhost:4000/tx/${hash}`);
    const d = await res.json();
    setExtra(d);
    setPanel("tx");
  };

  if (!mounted) return <div className="h-screen w-screen bg-slate-50 animate-pulse" />;

  const metadata = selected?.metadata || {};
  const isLand = selected?.domain === "land_property" || !!metadata.propertyId;

  return (
    <div className="min-h-screen bg-slate-50 text-[#002147] font-sans pb-20 overflow-x-hidden">
      
      {/* 🟢 FIXED HEADER */}
      <div className="sticky top-0 z-40 bg-white border-b border-slate-200 p-3 flex justify-between items-center px-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="bg-[#002147] text-white p-2 rounded-lg font-black text-xs">P</div>
          <h1 className="text-sm font-black uppercase tracking-tighter">Pramaan <span className="text-blue-600">Intel</span></h1>
        </div>
        <div className="flex gap-4 items-center">
            <div className="hidden md:flex gap-4 border-r pr-4">
                <MiniStat l="Nodes" v={stats.validators} />
                <MiniStat l="Sync" v={analytics.velocity?.avgBlockTime || "4s"} />
            </div>
            <div className="text-[10px] font-mono font-bold tabular-nums opacity-40">{new Date(time).toLocaleTimeString()}</div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto p-4 space-y-6">
        
        {/* 📊 TOP VITALS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatBox l="Gov Bodies" v={stats.authorities} color="border-blue-600" />
            <StatBox l="Total Proofs" v={stats.documents} color="border-emerald-600" />
            <StatBox l="Active Issuers" v={stats.issuers} color="border-indigo-600" />
            <StatBox l="SBT / NFT" v={`${tokenStats.SBT} | ${tokenStats.NFT}`} color="border-slate-400" />
        </div>

        {/* 🔍 FILTER ENGINE */}
        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm space-y-3">
            <input 
                placeholder="Search ID/Owner..." 
                className="w-full bg-slate-50 p-3 rounded-xl text-xs font-bold outline-none border border-transparent focus:border-blue-500 transition-all"
                value={search} onChange={(e) => setSearch(e.target.value)}
            />
            <div className="flex gap-2">
                <input 
                    placeholder="Filter Issuer..." 
                    className="bg-slate-50 px-3 py-2 rounded-lg text-[10px] font-bold outline-none border border-slate-100 flex-1"
                    value={issuerFilter} onChange={(e) => setIssuerFilter(e.target.value)}
                />
                <div className="flex bg-slate-100 p-1 rounded-lg">
                    {["ALL", "SBT", "NFT"].map(c => (
                        <button key={c} onClick={() => setClassFilter(c as any)} className={`px-4 py-1 text-[9px] font-black rounded-md transition-all ${classFilter === c ? 'bg-[#002147] text-white' : 'text-slate-400'}`}>{c}</button>
                    ))}
                </div>
            </div>
        </div>

        {/* 🧱 BLOCK STRIP */}
        <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide snap-x">
          {(data.blocks || []).map((b: any, i: number) => {
            const ageSeconds = Math.floor((time - new Date(b.time).getTime()) / 1000);
            return (
              <div key={i} onClick={() => openBlock(b.height)} className={`min-w-[150px] snap-center bg-white border-2 p-3 rounded-xl cursor-pointer hover:border-blue-500 transition-all ${i === 0 ? 'border-blue-600' : 'border-slate-100'}`}>
                <div className="flex justify-between items-center mb-2">
                    <span className="text-[8px] font-black text-slate-300 uppercase">Block</span>
                    <span className="text-[10px] font-mono font-bold text-blue-600">#{b.height}</span>
                </div>
                <div className="text-[9px] font-black text-[#002147]">{b.tx_count || 0} TX</div>
                <div className="text-[8px] font-mono text-slate-400 mt-1">{ageSeconds}s ago</div>
              </div>
            );
          })}
        </div>

        {/* 📄 DOCUMENT REGISTRY */}
        <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-400 italic">Sovereign_Document_Registry</h2>
                <span className="text-[9px] font-bold bg-blue-50 text-blue-600 px-2 rounded-md">{documents.length} entries</span>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead className="text-[9px] uppercase font-black text-slate-400 bg-white">
                        <tr>
                            <th className="p-4 border-b">Asset Profile</th>
                            <th className="p-4 border-b">Class</th>
                            <th className="p-4 border-b text-right">Age</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                        {documents.slice(0, 30).map((d: any, i: number) => {
                            const isNew = mounted && (time - (d.timestamp * 1000)) < 15000;
                            return (
                                <tr key={i} onClick={() => handleDocClick(d)} className={`hover:bg-blue-50/30 cursor-pointer transition-all duration-1000 ${isNew ? 'bg-emerald-50/50 border-l-4 border-emerald-500' : ''}`}>
                                    <td className="p-4">
                                        <div className="text-xs font-black text-slate-700">{d.id}</div>
                                        <div className="text-[9px] uppercase text-slate-400 font-bold">{d.type}</div>
                                    </td>
                                    <td className="p-4">
                                        <span className={`text-[8px] font-black px-2 py-0.5 rounded ${d.token_type === 'SBT' ? 'bg-blue-100 text-blue-700' : 'bg-indigo-100 text-indigo-700'}`}>{d.token_type}</span>
                                    </td>
                                    <td className="p-4 text-right font-mono text-[10px] text-slate-400">
                                        {Math.floor((time - (d.timestamp * 1000 || Date.now())) / 1000)}s
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
      </div>

      {/* 🛡️ FORENSIC DRAWER (Detailed Document/Block View) */}
      {showInspector && (
        <div className="fixed inset-y-0 right-0 w-full md:w-[480px] bg-white shadow-[-20px_0_50px_rgba(0,0,0,0.15)] z-50 animate-in slide-in-from-right duration-300 border-l border-slate-200">
          <div className="flex flex-col h-full overflow-hidden">
            <div className="p-4 border-b flex justify-between items-center bg-[#002147] text-white">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] italic">L1_Forensic_Inspection</span>
              <button onClick={() => setShowInspector(false)} className="text-[10px] font-black bg-white/10 px-4 py-1.5 rounded-lg hover:bg-red-500 transition-all">CLOSE_X</button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-10 scrollbar-hide">
              {panel === "doc" && selected && (
                <div className="space-y-10 animate-in zoom-in-95">
                  {/* DOCUMENT IDENTITY CARD */}
                  <div className={`border-4 p-6 ${isLand ? 'border-[#B8860B] bg-[#B8860B]/5' : 'border-[#002147] bg-[#002147]/5'}`}>
                    <div className="flex justify-between items-start mb-6">
                      <span className="text-3xl">{isLand ? "🏠" : "🎓"}</span>
                      <div className="text-right">
                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Protocol Status</p>
                        <p className="text-[10px] font-black text-emerald-600 uppercase italic">Valid_On_Chain</p>
                      </div>
                    </div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Asset Reference UID</p>
                    <h3 className="text-lg font-mono font-bold break-all leading-tight text-slate-800">{selected.id}</h3>
                  </div>

                  {/* 🛡️ CHRONOLOGICAL AUDIT TRAIL */}
                  <div className="space-y-6">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] flex items-center gap-3">
                      <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
                      Lifecycle_History
                    </p>
                    <div className="relative pl-6 space-y-6 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-100">
                      {auditTrail.map((event, idx) => (
                        <div key={idx} className="relative group">
                          <div className={`absolute -left-[23px] w-3 h-3 rounded-full border-2 border-white ${event.type === 'ISSUED' ? 'bg-slate-400' : 'bg-blue-600'}`} />
                          <div className="bg-slate-50 p-3 border border-slate-100">
                            <div className="flex justify-between items-center mb-1">
                              <span className="text-[8px] font-black text-slate-500 uppercase">{event.type === 'ISSUED' ? 'Genesis issuance' : 'Ownership Shift'}</span>
                              <button onClick={() => openTx(event.txhash)} className="text-[8px] font-mono text-blue-500 font-bold">RECEIPT ↗</button>
                            </div>
                            <div className="text-[9px] font-mono text-slate-600 break-all truncate">TO: {event.to}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 📊 DYNAMIC METADATA GRID */}
                  <div className="space-y-4">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em]">Deciphered_State</p>
                    <div className="border border-slate-100 divide-y divide-slate-100 rounded-xl overflow-hidden">
                        {Object.entries(metadata).map(([k, v]) => (
                            <div key={k} className="grid grid-cols-3 hover:bg-slate-50 transition-colors">
                                <div className="bg-slate-50/50 p-3 border-r border-slate-100 text-[9px] font-black text-slate-400 uppercase flex items-center">{k.replace('_', ' ')}</div>
                                <div className="col-span-2 p-3 text-[11px] font-bold text-slate-700 truncate uppercase">{String(v)}</div>
                            </div>
                        ))}
                    </div>
                  </div>
                </div>
              )}

              {/* BLOCK DETAIL VIEW */}
              {panel === "block" && extra && (
                <div className="space-y-8">
                  <div className="border-b-2 border-blue-500 pb-4">
                    <h3 className="text-3xl font-black italic text-slate-800">PAGE #{extra.height}</h3>
                    <p className="text-[10px] font-black text-slate-400 uppercase mt-1">Sealed Blockchain Segment</p>
                  </div>
                  <DataRow l="Consensus_Hash" v={extra.hash} />
                  <div className="space-y-4">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em]">Transaction_Audit</p>
                    {extra.txs.map((tx: any, idx: number) => {
                      const msgType = tx.tx?.body?.messages[0]?.["@type"]?.split('.').pop() || "SYSTEM_EVENT";
                      return (
                        <div key={idx} className="bg-slate-50 border-2 border-slate-200 rounded-2xl overflow-hidden p-4 group hover:border-[#002147] transition-all">
                          <div className="flex justify-between items-center mb-3">
                            <span className="text-[10px] font-black text-[#002147] uppercase">{msgType}</span>
                            <span className="text-[8px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">PASSED</span>
                          </div>
                          <p className="text-[10px] font-mono text-slate-400 break-all">{typeof tx === 'string' ? tx.slice(0, 50) + '...' : tx.txhash}</p>
                          {typeof tx === 'object' && (
                            <button onClick={() => { setExtra(tx); setPanel("tx"); }} className="w-full mt-3 py-2 bg-[#002147] text-white text-[9px] font-black uppercase rounded-lg">Inspect Raw Fingerprint</button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TX DETAIL VIEW */}
              {panel === "tx" && extra && (
                <div className="space-y-6">
                    <div className="p-4 bg-[#002147] text-white rounded-2xl">
                        <p className="text-[8px] font-black text-blue-300 uppercase mb-2">Hash_Digest</p>
                        <p className="text-[10px] font-mono break-all">{extra.txhash || extra.hash}</p>
                    </div>
                    <pre className="p-4 bg-slate-900 text-emerald-400 font-mono text-[10px] overflow-auto max-h-[500px] rounded-xl">
                        {JSON.stringify(extra, null, 2)}
                    </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* --- REUSABLE ATOMS --- */

function StatBox({ l, v, color }: any) {
    return (
        <div className={`bg-white border-b-4 ${color} p-4 rounded-2xl shadow-sm`}>
            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">{l}</p>
            <p className="text-sm font-black text-[#002147] font-mono">{v}</p>
        </div>
    );
}

function MiniStat({ l, v }: any) {
    return (
        <div className="text-right">
            <p className="text-[8px] font-black text-slate-300 uppercase leading-none">{l}</p>
            <p className="text-xs font-black text-slate-700">{v}</p>
        </div>
    );
}

function DataRow({ l, v }: any) {
    return (
        <div className="space-y-1">
            <p className="text-[9px] font-black text-slate-400 uppercase ml-1 tracking-widest">{l}</p>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 font-mono text-[10px] break-all text-slate-600 leading-relaxed shadow-inner">{v}</div>
        </div>
    );
}
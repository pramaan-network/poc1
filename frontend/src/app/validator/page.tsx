"use client";

import { useState, useEffect } from "react";

type TimelineEvent = {
    from: string;
    to: string;
    txhash: string;
    type: "ISSUED" | "TRANSFER";
};

export default function ValidatorSystem() {
    const [created, setCreated] = useState<any>(null);
    const [login, setLogin] = useState({ name: "", passphrase: "" });
    const [validator, setValidator] = useState<any>(null);
    const [domain, setDomain] = useState("education");
    const [validators, setValidators] = useState<any[]>([]);
    const [issuerAddress, setIssuerAddress] = useState("");
    const [issuerDomain, setIssuerDomain] = useState("education");
    const [issuers, setIssuers] = useState<any[]>([]);
    const [selectedIssuer, setSelectedIssuer] = useState<any>(null);
    const [issuerDocs, setIssuerDocs] = useState<any[]>([]);
    const [allProposals, setAllProposals] = useState<any[]>([]);

    const TOTAL_REQUIRED_SIGNATURES = 3;

    // 🛡️ STRICT STATE-GATE LOGIC
    // Find the current user's proposal in the enriched list from the backend
    const validatorEntry = validators.find(v => v.address === validator?.address);
    const myProposal = allProposals.find(p => p.applicant === validator?.address);
    
    const hasApplied = !!myProposal;
    const isApprovedByCouncil = myProposal?.approvals?.length >= TOTAL_REQUIRED_SIGNATURES;
    
    // 🔥 The only source of truth for revealing Admin Tools:
    const isNodeLegallyActivated = validatorEntry?.isLive === true;

    useEffect(() => {
        const saved = localStorage.getItem("validator");
        if (saved) setValidator(JSON.parse(saved));
    }, []);

    useEffect(() => {
        const fetchData = async () => {
            try {
                // Fetch Enriched Validators (includes isLive flag)
                const vRes = await fetch("http://localhost:4000/validators");
                const vData = await vRes.json();
                setValidators(vData.validators || []);

                // Fetch Proposals for pipeline tracking
                const pRes = await fetch("http://localhost:4000/proposals");
                const pData = await pRes.json();
                setAllProposals(pData.proposals || []);
            } catch (e) { console.error("Sync Error:", e); }
        };
        fetchData();
        const interval = setInterval(fetchData, 3000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (validator && isNodeLegallyActivated) {
            fetch(`http://localhost:4000/issuers/${validator.address}`)
                .then((r) => r.json())
                .then((d) => setIssuers(d.issuers || []));
        }
    }, [validator, isNodeLegallyActivated]);

    useEffect(() => {
        if (selectedIssuer) {
            fetch(`http://localhost:4000/documents?issuer=${selectedIssuer.address}`)
                .then((r) => r.json())
                .then((d) => setIssuerDocs(d.documents || []));
        }
    }, [selectedIssuer]);

    const createValidator = async () => {
        const res = await fetch("http://localhost:4000/validator/create", { method: "POST" });
        const data = await res.json();
        if (data.success) setCreated(data);
    };

    const loginValidator = async () => {
        const res = await fetch("http://localhost:4000/validator/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(login),
        });
        const data = await res.json();
        if (data.success) {
            setValidator(data);
            localStorage.setItem("validator", JSON.stringify(data));
        } else alert("Login failed");
    };

    const applyValidator = async () => {
        const res = await fetch("http://localhost:4000/validator/apply", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: validator.name, domain }),
        });
        const data = await res.json();
        if (data.success) alert("✅ Proposal Dispatched");
        else alert("❌ Submission Failed");
    };

    const activateValidator = async (proposalId: string) => {
        try {
            const res = await fetch("http://localhost:4000/validator/activate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: validator.name, proposalId }),
            });
            const data = await res.json();
            if (data.success) alert("🚀 NODE ACTIVATED");
            else alert(`❌ Error: ${data.error}`);
        } catch (e) { alert("❌ Network Error"); }
    };

    const addIssuer = async () => {
        const res = await fetch("http://localhost:4000/validator/add-issuer", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ validatorName: validator.name, issuerAddress, domain: issuerDomain }),
        });
        const data = await res.json();
        if (data.success) alert("✅ Issuer Provisioned");
        else alert(data.error || "❌ Failed");
    };

    const revokeIssuer = async (addr: string) => {
        if (!validator || !window.confirm("Revoke Authority?")) return;
        const res = await fetch("http://localhost:4000/validator/revoke-issuer", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ validatorName: validator.name, issuerAddress: addr }),
        });
        const data = await res.json();
        if (data.success) alert("✅ Access Terminated");
    };

    const logoutValidator = () => {
        localStorage.removeItem("validator");
        setValidator(null);
    };

    return (
        <div className="max-w-6xl mx-auto space-y-8 pb-20 animate-in fade-in duration-700">
            {/* 🏛️ HEADER SECTION */}
            <div className="flex flex-col border-b-4 border-[#002147] pb-6 gap-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <span className="bg-[#002147] text-white text-[10px] px-2 py-0.5 font-black tracking-widest uppercase">Pramaan L1 Node</span>
                            {isNodeLegallyActivated && (
                                <span className="text-[10px] font-mono text-emerald-600 font-bold uppercase animate-pulse border border-emerald-200 px-2">● Live_Validator</span>
                            )}
                        </div>
                        <h1 className="text-3xl font-black text-[#002147] tracking-tighter uppercase leading-none">Validator_System</h1>
                    </div>
                    {validator && (
                        <div className="bg-white border-2 border-[#002147] p-4 flex items-center gap-6 shadow-[4px_4px_0px_#002147]">
                            <div>
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Operator</p>
                                <p className="text-sm font-mono font-bold text-[#002147]">{validator.name}</p>
                            </div>
                            <button onClick={logoutValidator} className="bg-red-50 text-red-600 border border-red-100 px-4 py-1.5 text-xs font-black uppercase hover:bg-red-600 hover:text-white transition-all">Log_Out</button>
                        </div>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* LEFT COLUMN */}
                <div className="lg:col-span-5 space-y-8">
                    {!validator && (
                        <>
                            <div className="bg-white border-2 border-[#002147] p-8 shadow-[8px_8px_0px_#E2E8F0]">
                                <h2 className="text-lg font-black text-[#002147] mb-6 uppercase flex items-center gap-3"><span className="w-8 h-1 bg-[#002147]" /> Create Node</h2>
                                <button onClick={createValidator} className="w-full bg-[#002147] text-white py-5 font-black uppercase text-xs tracking-widest hover:bg-black transition-all">Generate Identity</button>
                                {created && (
                                    <div className="mt-6 p-5 bg-slate-900 border-b-4 border-emerald-500 font-mono text-xs space-y-3 text-white">
                                        <div><p className="text-slate-500 uppercase text-[9px]">Address</p><p className="text-emerald-400 font-bold break-all">{created.address}</p></div>
                                        <div><p className="text-slate-500 uppercase text-[9px]">Mnemonic</p><p className="text-blue-300 italic break-words">{created.mnemonic}</p></div>
                                    </div>
                                )}
                            </div>
                            <div className="bg-white border-2 border-[#002147] p-8 shadow-[8px_8px_0px_#F1F5F9]">
                                <h2 className="text-lg font-black text-[#002147] mb-6 uppercase flex items-center gap-3"><span className="w-8 h-1 bg-[#002147]" /> Node Authentication</h2>
                                <div className="space-y-4">
                                    <input placeholder="VALIDATOR_NAME" className="w-full bg-slate-50 border-2 border-slate-200 p-4 font-bold text-sm outline-none focus:border-[#002147]" onChange={(e) => setLogin({ ...login, name: e.target.value })} />
                                    <input placeholder="PASSPHRASE" type="password" className="w-full bg-slate-50 border-2 border-slate-200 p-4 font-bold text-sm outline-none focus:border-[#002147]" onChange={(e) => setLogin({ ...login, passphrase: e.target.value })} />
                                    <button onClick={loginValidator} className="w-full bg-[#002147] text-white py-5 font-black uppercase text-xs tracking-widest hover:bg-black transition-all">Establish Link</button>
                                </div>
                            </div>
                        </>
                    )}

                    {/* GOVERNANCE PORTAL */}
                    {validator && (
                        <div className="bg-white border-2 border-[#002147] p-8 shadow-[8px_8px_0px_#f8fafc]">
                            <h2 className="text-lg font-black text-[#002147] mb-8 uppercase flex items-center gap-3 italic"><span className="w-2 h-6 bg-[#002147]" /> Governance_Pipeline</h2>
                            
                            {!hasApplied ? (
                                <div className="space-y-6">
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-relaxed">Apply for network validator status.</p>
                                    <select className="w-full bg-slate-50 border-2 border-slate-200 p-4 text-xs font-black uppercase outline-none focus:border-[#002147]" value={domain} onChange={(e) => setDomain(e.target.value)}>
                                        <option value="education">Academic Ledger</option>
                                        <option value="land_property">Land Registry</option>
                                    </select>
                                    <button onClick={applyValidator} className="w-full bg-[#002147] text-white py-5 font-black uppercase text-xs tracking-widest hover:bg-black transition-all">Dispatch Proposal</button>
                                </div>
                            ) : (
                                <div className="space-y-6">
                                    <div className={`p-6 border-2 flex items-center justify-between ${isNodeLegallyActivated ? 'border-emerald-500 bg-emerald-50' : isApprovedByCouncil ? 'border-blue-500 bg-blue-50' : 'border-amber-400 bg-amber-50'}`}>
                                        <div><p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">State</p><p className="text-lg font-black text-slate-800 uppercase italic mt-1">{myProposal.status}</p></div>
                                        <div className="text-right"><p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Consensus</p><p className="text-xl font-mono font-black text-slate-800">{myProposal.approvals?.length || 0}/3</p></div>
                                    </div>
                                    
                                    <div className="p-4 bg-white border border-slate-200 space-y-2">
                                        <p className="text-[9px] font-black text-slate-400 uppercase mb-3 underline underline-offset-4 decoration-blue-500">Audit Signatures:</p>
                                        {myProposal.approvals?.map((addr: string, idx: number) => (
                                            <div key={idx} className="font-mono text-[9px] text-emerald-600 flex items-center gap-2 border-b border-slate-50 pb-1 truncate"><span>✔</span> {addr}</div>
                                        ))}
                                        {Array.from({ length: Math.max(0, 3 - (myProposal.approvals?.length || 0)) }).map((_, i) => (
                                            <div key={i} className="font-mono text-[9px] text-slate-300 flex items-center gap-2 pb-1 opacity-50"><span>○</span> Pending Authority...</div>
                                        ))}
                                    </div>

                                    {/* ACTIVATION BUTTON: Only visible if 3/3 signed and NOT activated */}
                                    {isApprovedByCouncil && !isNodeLegallyActivated && (
                                        <button onClick={() => activateValidator(myProposal.id)} className="w-full bg-blue-600 text-white py-5 font-black uppercase text-xs tracking-widest hover:bg-black animate-pulse shadow-lg">
                                            Execute Activation Sequence
                                        </button>
                                    )}
                                    {isNodeLegallyActivated && (
                                        <div className="p-4 bg-emerald-600 text-white text-center text-xs font-black uppercase tracking-widest italic">Node Sync: Operational</div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* RIGHT COLUMN: REVEAL ONLY AFTER FULL ACTIVATION */}
                <div className="lg:col-span-7 space-y-8">
                    {isNodeLegallyActivated ? (
                        <div className="space-y-8 animate-in slide-in-from-bottom-10 duration-1000">
                            <div className="bg-white border-4 border-[#002147] p-8 shadow-[12px_12px_0px_#F8FAFC]">
                                <h2 className="text-xl font-black text-[#002147] mb-8 uppercase italic flex justify-between items-center tracking-tighter">Manage_Authorities <span className="text-[10px] font-bold bg-[#002147] text-white px-2 py-1 uppercase tracking-widest not-italic">L1 Admin</span></h2>
                                <div className="space-y-6">
                                    <div><label className="text-[10px] font-black text-slate-400 uppercase mb-2 block tracking-widest">Authority Address</label>
                                        <input placeholder="pramaan1..." className="w-full bg-slate-50 border-2 border-slate-200 p-4 font-mono font-bold text-sm outline-none focus:border-[#002147]" onChange={(e) => setIssuerAddress(e.target.value)} /></div>
                                    <div><label className="text-[10px] font-black text-slate-400 uppercase mb-2 block tracking-widest">Jurisdiction</label>
                                        <select className="w-full bg-slate-50 border-2 border-slate-200 p-4 font-black text-xs uppercase outline-none focus:border-[#002147]" value={issuerDomain} onChange={(e) => setIssuerDomain(e.target.value)}>
                                            <option value="education">Education_Authority</option>
                                            <option value="land_property">Land_Registry</option>
                                        </select></div>
                                    <button onClick={addIssuer} className="w-full bg-[#002147] text-white py-5 font-black uppercase text-xs tracking-widest hover:bg-emerald-600">Provision Authority Node</button>
                                </div>
                            </div>
                            <div className="bg-white border-2 border-slate-200 overflow-hidden shadow-sm">
                                <div className="bg-slate-50 p-4 border-b-2 border-slate-100 flex justify-between items-center font-black uppercase text-xs text-[#002147] tracking-widest">Active Authorities <span className="font-mono text-slate-400"># {issuers.length}</span></div>
                                <div className="divide-y divide-slate-100">
                                    {issuers.map((i, idx) => (
                                        <div key={idx} className="p-6 hover:bg-slate-50 transition-all cursor-pointer group" onClick={() => setSelectedIssuer(i)}>
                                            <div className="flex justify-between items-center">
                                                <div><p className="text-[9px] font-black text-slate-400 uppercase mb-1">Key Identifier</p><p className="font-mono text-sm font-bold text-slate-700 break-all">{i.address}</p></div>
                                                <span className={`text-[9px] font-black px-3 py-1 uppercase ${i.active ? 'text-emerald-600 border border-emerald-200' : 'text-red-600 border border-red-200'}`}>{i.active ? "AUTHORIZED" : "REVOKED"}</span>
                                            </div>
                                            <div className="mt-4 flex justify-between items-end">
                                                <p className="text-xs font-black text-[#002147] uppercase italic border-b-2 border-[#002147] tracking-tighter">Domain: {i.domain}</p>
                                                {i.active && <button className="text-[10px] font-black text-red-500 uppercase underline hover:text-red-700" onClick={(e) => { e.stopPropagation(); revokeIssuer(i.address); }}>Terminate Access</button>}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="h-full border-4 border-dashed border-slate-200 flex flex-col items-center justify-center p-20 text-center opacity-40 grayscale transition-opacity">
                            <div className="text-7xl mb-8">🔒</div>
                            <h2 className="text-2xl font-black text-slate-300 uppercase tracking-tighter">Authority Access Locked</h2>
                            <p className="text-[10px] font-bold text-slate-300 uppercase mt-2 tracking-[0.3em]">Activation Sequence Not Finalized</p>
                            <p className="text-[9px] text-slate-400 mt-4 uppercase italic leading-loose max-w-xs mx-auto">Requires full consensus signatures (3/3) and manual activation transaction to unlock admin capabilities.</p>
                        </div>
                    )}
                </div>
            </div>

            {/* ISSUER AUDIT MODAL */}
            {selectedIssuer && (
                <div className="fixed inset-0 z-[110] bg-[#002147]/95 backdrop-blur-md p-6 flex items-center justify-center">
                    <div className="bg-white border-4 border-white w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl">
                        <div className="p-6 border-b-2 border-slate-100 bg-slate-50 flex justify-between items-center">
                            <div><h2 className="text-sm font-black text-[#002147] uppercase tracking-[0.3em]">Authority_Forensic_Audit</h2><p className="text-[10px] font-mono font-bold text-slate-400 mt-1">{selectedIssuer.address}</p></div>
                            <button onClick={() => setSelectedIssuer(null)} className="px-6 py-2 bg-slate-200 font-black text-xs uppercase hover:bg-red-500 hover:text-white transition-all">Close_Terminal</button>
                        </div>
                        <div className="p-8 flex-1 overflow-auto bg-white space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{issuerDocs.map((doc, i) => (
                                <div key={i} className="p-4 bg-slate-50 border-l-4 border-[#002147] flex justify-between items-center group hover:bg-slate-100 transition-all">
                                    <div className="flex flex-col"><span className="text-[8px] font-black text-slate-400 uppercase">System Reference</span><span className="font-mono text-xs font-bold text-[#002147]">{doc.id}</span></div>
                                    <span className="text-[9px] font-black text-blue-600 bg-blue-50 px-2 py-0.5 border border-blue-100 uppercase tracking-widest">{doc.status}</span>
                                </div>
                            ))}</div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
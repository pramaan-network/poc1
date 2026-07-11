"use client";

import { useState, useEffect } from "react";

export default function AuthorityPage() {
    const [created, setCreated] = useState<any>(null);
    const [login, setLogin] = useState({ name: "", passphrase: "" });
    const [authority, setAuthority] = useState<any>(null);
    const [activeValidators, setActiveValidators] = useState<string[]>([]);
    const [proposals, setProposals] = useState<any[]>([]);

    // 🔁 Restore session
    useEffect(() => {
        const saved = localStorage.getItem("authority");
        if (saved) setAuthority(JSON.parse(saved));
    }, []);

    // 🔁 Fetch Real-Time Blockchain State
    useEffect(() => {
        const fetchData = async () => {
            try {
                // Fetch Active Validators (just addresses)
                const vRes = await fetch("process.env.NEXT_PUBLIC_API/validators");
                const vData = await vRes.json();
                setActiveValidators(vData.validators || []);

                // Fetch Proposals (detailed pipeline)
                const pRes = await fetch("process.env.NEXT_PUBLIC_API/proposals");
                const pData = await pRes.json();
                setProposals(pData.proposals || []);
            } catch (e) {
                console.error("Authority Sync Error:", e);
            }
        };

        fetchData();
        const interval = setInterval(fetchData, 3000);
        return () => clearInterval(interval);
    }, []);

    const createAuthority = async () => {
        const res = await fetch("process.env.NEXT_PUBLIC_API/authority/create", { method: "POST" });
        const data = await res.json();
        if (data.success) setCreated(data);
    };

    const loginAuthority = async () => {
        const res = await fetch("process.env.NEXT_PUBLIC_API/authority/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(login),
        });
        const data = await res.json();
        if (data.success) {
            setAuthority(data);
            localStorage.setItem("authority", JSON.stringify(data));
        } else {
            alert("Authentication failed.");
        }
    };

    const approveValidator = async (proposalId: string) => {
        if (!authority) return;
        const res = await fetch("process.env.NEXT_PUBLIC_API/authority/approve", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: authority.name, proposalId }),
        });
        const data = await res.json();
        if (data.success) alert("✅ Node Endorsement Broadcasted");
        else alert("❌ Approval Protocol Error");
    };

    const logout = () => {
        localStorage.removeItem("authority");
        setAuthority(null);
    };

    return (
        <div className="max-w-6xl mx-auto space-y-10 pb-20 animate-in fade-in duration-700">

            {/* 🏛️ SYSTEM HEADER */}
            <div className="flex flex-col border-b-4 border-[#002147] pb-8 gap-8">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <span className="bg-[#002147] text-white text-[10px] px-2 py-0.5 font-black tracking-widest uppercase">Root Authority Node</span>
                        </div>
                        <h1 className="text-3xl font-black text-[#002147] tracking-tighter uppercase leading-none">Governance_Control</h1>
                    </div>

                    {authority && (
                        <div className="bg-white border-2 border-[#002147] p-4 flex items-center gap-6 shadow-[4px_4px_0px_#002147]">
                            <div>
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Master Identity</p>
                                <p className="text-sm font-mono font-bold text-[#002147]">{authority.name}</p>
                            </div>
                            <button onClick={logout} className="bg-red-50 text-red-600 border border-red-200 px-4 py-1.5 text-xs font-black uppercase hover:bg-red-600 hover:text-white transition-all">Log_Out</button>
                        </div>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">

                {/* LEFT COLUMN: Identity Management */}
                <div className="lg:col-span-4 space-y-8">
                    {!authority ? (
                        <>
                            <div className="bg-white border-2 border-[#002147] p-8 shadow-[8px_8px_0px_#E2E8F0]">
                                <h2 className="text-xs font-black text-[#002147] uppercase tracking-[0.2em] mb-6 flex items-center gap-3"><span className="w-1 h-3 bg-[#002147]" /> Key Gen</h2>
                                <button onClick={createAuthority} className="w-full bg-[#002147] text-white py-4 font-black uppercase text-[10px] tracking-widest hover:bg-black transition-all">Generate Authority Keypair</button>
                                {created && (
                                    <div className="mt-6 p-4 bg-slate-900 border-b-4 border-emerald-500 font-mono text-[10px] space-y-3">
                                        <div><p className="text-slate-500 uppercase">Address</p><p className="text-emerald-400 font-bold break-all">{created.address}</p></div>
                                        <div><p className="text-slate-500 uppercase">Mnemonic</p><p className="text-blue-300 italic break-words">{created.mnemonic}</p></div>
                                    </div>
                                )}
                            </div>

                            <div className="bg-white border-2 border-[#002147] p-8 shadow-[8px_8px_0px_#F1F5F9]">
                                <h2 className="text-xs font-black text-[#002147] uppercase tracking-[0.2em] mb-6">Authentication</h2>
                                <div className="space-y-4">
                                    <input placeholder="AUTHORITY_ID" className="w-full bg-slate-50 border-2 border-slate-200 p-4 font-bold text-sm outline-none focus:border-[#002147]" onChange={(e) => setLogin({ ...login, name: e.target.value })} />
                                    <input placeholder="PASSPHRASE" type="password" className="w-full bg-slate-50 border-2 border-slate-200 p-4 font-bold text-sm outline-none focus:border-[#002147]" onChange={(e) => setLogin({ ...login, passphrase: e.target.value })} />
                                    <button onClick={loginAuthority} className="w-full bg-[#002147] text-white py-5 font-black uppercase text-xs tracking-widest hover:bg-black transition-all">Connect</button>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="bg-[#002147] p-8 text-white sticky top-10 border-b-8 border-blue-500 shadow-xl">
                            <div className="text-center space-y-4">
                                <div className="text-4xl">🏛️</div>
                                <h2 className="text-lg font-black uppercase tracking-widest leading-tight border-b border-white/10 pb-4">Session Active</h2>
                                <p className="text-[10px] text-blue-300 uppercase tracking-widest font-bold break-all">ADDR: {authority.address}</p>
                            </div>
                        </div>
                    )}
                </div>

                {/* RIGHT COLUMN: Governance & Endorsement Pipeline */}
                <div className="lg:col-span-8 space-y-8">
                    {authority ? (
                        <div className="space-y-8">
                            <div className="flex items-center gap-4">
                                <h2 className="text-xs font-black uppercase tracking-[0.4em] text-slate-400 whitespace-nowrap">Governance_Pipeline</h2>
                                <div className="h-[1px] w-full bg-slate-200" />
                            </div>

                            <div className="grid grid-cols-1 gap-6">
                                {proposals.length === 0 ? (
                                    <div className="py-20 text-center border-4 border-dashed border-slate-100 uppercase text-xs font-black text-slate-300 tracking-[0.4em]">No Live Proposals</div>
                                ) : (
                                    proposals.map((v, i) => {
                                        // 🔍 Check if current authority has already endorsed this proposal
                                        const hasApproved = v.approvals?.includes(authority.address);
                                        const isPending = v.status === "PENDING";
                                        const isApproved = v.status === "APPROVED";
                                        const isActivated = v.status === "ACTIVATED";

                                        return (
                                            <div key={i} className={`bg-white border-2 transition-all ${hasApproved ? 'border-slate-200 opacity-80' : 'border-[#002147] shadow-[8px_8px_0px_#F8FAFC]'}`}>

                                                <div className={`p-4 flex justify-between items-center text-white ${isPending ? 'bg-[#002147]' : isApproved ? 'bg-blue-600' : 'bg-emerald-600'}`}>
                                                    <div className="flex flex-col">
                                                        <span className="text-[8px] font-black uppercase tracking-widest opacity-60">System_Proposal_UID</span>
                                                        <span className="font-mono text-[10px] font-bold">{v.id}</span>
                                                    </div>
                                                    <span className="text-[9px] font-black px-3 py-1 bg-white/20 uppercase italic">State: {v.status}</span>
                                                </div>

                                                <div className="p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
                                                    <div className="md:col-span-8 space-y-4">
                                                        <div>
                                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Applicant Address</p>
                                                            <p className="font-mono text-sm font-bold text-slate-800 break-all bg-slate-50 p-3 border border-slate-200">{v.applicant}</p>
                                                        </div>
                                                        <div className="flex gap-10">
                                                            <div><p className="text-[9px] font-black text-slate-400 uppercase mb-1">Jurisdiction</p><p className="text-xs font-black uppercase text-[#002147] underline underline-offset-4">{v.domain}</p></div>
                                                            <div><p className="text-[9px] font-black text-slate-400 uppercase mb-1">Consensus</p><p className="text-xs font-black font-mono">{v.approvals?.length || 0} / 3</p></div>
                                                        </div>
                                                    </div>

                                                    <div className="md:col-span-4 flex flex-col justify-center h-full pt-2">
                                                        {isPending && !hasApproved && (
                                                            <button onClick={() => approveValidator(v.id)} className="w-full bg-[#002147] text-white py-4 font-black uppercase text-[10px] tracking-widest hover:bg-black transition-all">Endorse Node</button>
                                                        )}
                                                        {hasApproved && isPending && (
                                                            <div className="text-center p-3 border-2 border-emerald-500 bg-emerald-50 rounded-sm text-[10px] font-black text-emerald-600 uppercase">✔ Already Signed</div>
                                                        )}
                                                        {isApproved && (
                                                            <div className="text-center p-3 border-2 border-blue-500 bg-blue-50 rounded-sm text-[10px] font-black text-blue-600 uppercase">Wait for Activation</div>
                                                        )}
                                                        {isActivated && (
                                                            <div className="text-center p-3 border-2 border-emerald-500 bg-emerald-50 rounded-sm text-[10px] font-black text-emerald-600 uppercase tracking-widest flex items-center justify-center gap-2">
                                                                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" /> Active Node
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="p-3 bg-slate-50 border-t border-slate-100 flex flex-wrap gap-2 items-center">
                                                    <span className="text-[8px] font-black text-slate-400 uppercase">Approved_By:</span>
                                                    {v.approvals?.length > 0 ? v.approvals.map((addr: string, idx: number) => (
                                                        <div key={idx} className="flex items-center gap-1 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                                                            <div className="w-1 h-1 bg-emerald-500 rounded-full" />
                                                            <span className="text-[7px] font-mono text-slate-500">{addr.slice(0, 10)}...</span>
                                                        </div>
                                                    )) : <span className="text-[7px] text-slate-300">No Signatures</span>}
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="h-full border-4 border-dashed border-slate-100 flex flex-col items-center justify-center p-20 text-center bg-slate-50/50 grayscale opacity-40">
                            <div className="text-6xl mb-6">🔒</div>
                            <h2 className="text-2xl font-black text-slate-200 uppercase tracking-tighter">Access Locked</h2>
                            <p className="text-[10px] font-bold text-slate-300 uppercase mt-4">Login required to access the endorse pipeline</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
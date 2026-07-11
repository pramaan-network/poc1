"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function RootPanel() {
  const [data, setData] = useState<any>({
    authorities: [],
    validators: [],
    issuers: [],
    proposals: [],
  });

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 5000); // Auto-refresh every 5s
    return () => clearInterval(interval);
  }, []);

  const fetchAll = async () => {
    try {
      const [a, v, i, p] = await Promise.all([
        fetch("process.env.NEXT_PUBLIC_API/authorities").then((r) => r.json()),
        fetch("process.env.NEXT_PUBLIC_API/validators").then((r) => r.json()),
        fetch("process.env.NEXT_PUBLIC_API/issuers").then((r) => r.json()),
        fetch("process.env.NEXT_PUBLIC_API/proposals").then((r) => r.json()),
      ]);

      setData({
        authorities: a.authorities || [],
        validators: v.validators || [],
        issuers: i.issuers || [],
        proposals: p.proposals || [],
      });
    } catch (e) {
      console.error("Root Sync Error:", e);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-10 pb-20 animate-in fade-in duration-700">

      {/* 🏛️ GLOBAL HEADER */}
      <div className="flex flex-col border-b-4 border-[#002147] pb-8 gap-4">
        <div className="flex justify-between items-end">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-[#002147] text-white text-[10px] px-2 py-0.5 font-black tracking-widest uppercase">System Administrator</span>
              <span className="text-[10px] font-mono text-emerald-600 font-bold uppercase animate-pulse">● Network_Live</span>
            </div>
            <h1 className="text-4xl font-black text-[#002147] tracking-tighter uppercase leading-none">
              Root_Control_Panel
            </h1>
          </div>
          <div className="text-right hidden md:block">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Protocol Version</p>
            <p className="text-sm font-mono font-bold text-[#002147]">PRAMAAN_v1.0.4_L1</p>
          </div>
        </div>
      </div>

      {/* 📊 NETWORK OVERVIEW STATS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Root Authorities" value={data.authorities.length} color="border-blue-600" />
        <StatCard label="Active Validators" value={data.validators.filter((v: any) => v.isLive).length} color="border-emerald-600" />
        <StatCard label="Governance Proposals" value={data.proposals.length} color="border-amber-500" />
        <StatCard label="Licensed Issuers" value={data.issuers.length} color="border-[#002147]" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">

        {/* ================= AUTHORITIES ================= */}
        <Section title="Network Authorities" subtitle="Nodes with Root Governance permissions">
          <Table
            headers={["Address", "Role", "L1 Status"]}
            rows={data.authorities.map((a: any) => [
              <span key={a.address} className="font-mono text-xs break-all">{a.address}</span>,
              <span key="role" className="font-black text-[10px] uppercase text-slate-500">{a.role || "AUTHORITY"}</span>,
              <span key="status" className="text-emerald-600 font-black text-[10px]">VERIFIED</span>,
            ])}
          />
        </Section>

        {/* ================= VALIDATORS ================= */}
        <Section title="Consensus Validators" subtitle="Active nodes securing the education ledger">
          <Table
            headers={["Node Address", "Jurisdiction", "L1 Integrity"]}
            rows={data.validators.filter((v: any) => v.isLive).map((v: any) => [
              <span key={v.address} className="font-mono text-xs break-all">{v.address}</span>,
              <span key="dom" className="font-black text-[10px] uppercase text-blue-800 italic underline decoration-1 underline-offset-4">{v.domain || "N/A"}</span>,
              <div key="sig" className="flex items-center gap-2">
                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                <span className="font-black text-[10px] text-emerald-600 uppercase">Active</span>
              </div>
            ])}
          />
        </Section>

        {/* ================= ISSUERS ================= */}
        <Section title="Provisioned Issuers" subtitle="L2 Entities authorized by L1 Validators">
          <Table
            headers={["Entity ID", "Domain", "Authorized By", "Status"]}
            rows={data.issuers.map((i: any) => [
              <span key={i.address} className="font-mono text-xs break-all">{i.address}</span>,
              <span key="dom" className="font-black text-[10px] uppercase">{i.domain}</span>,
              <span key="val" className="font-mono text-[10px] text-slate-400">{i.validator?.slice(0, 15)}...</span>,
              <span key="active" className={`font-black text-[10px] ${i.active ? 'text-emerald-600' : 'text-red-600'}`}>
                {i.active ? "AUTHORIZED" : "REVOKED"}
              </span>,
            ])}
          />
        </Section>

        {/* ================= PROPOSALS ================= */}
        {/* ================= Proposals ================= */}
        <Section title="Governance Pipeline" subtitle="Lifecycle of Node Application & Activation">
          <Table
            // 1. Added "Applicant Address" to the headers
            headers={["ID", "Applicant Address", "Status", "Consensus"]}
            rows={data.proposals.map((p: any) => [
              <span key={p.id} className="font-mono font-bold text-[#002147]">#{p.id}</span>,

              // 2. Display the actual L1 Address of the pending validator
              <span key="addr" className="font-mono text-[10px] break-all text-slate-600 bg-slate-50 px-2 py-1 border border-slate-100">
                {p.applicant}
              </span>,

              <span key="stat" className={`font-black text-[10px] px-2 py-0.5 border ${p.status === 'ACTIVATED' ? 'bg-emerald-50 border-emerald-200 text-emerald-600' :
                p.status === 'APPROVED' ? 'bg-blue-50 border-blue-200 text-blue-600' :
                  'bg-amber-50 border-amber-200 text-amber-600'
                }`}>
                {p.status}
              </span>,

              // 3. This shows the "0/3" or "1/3" progress
              <div key="app" className="flex items-center gap-2">
                <span className="font-mono font-bold text-xs">{p.approvals?.length || 0} / 3</span>
                {p.status === 'PENDING' && (p.approvals?.length || 0) === 0 && (
                  <span className="text-[8px] font-black text-red-400 animate-pulse uppercase tracking-tighter">New Applicant</span>
                )}
              </div>,
            ])}
          />
        </Section>

      </div>
    </div>
  );
}

/* ================= Styled Components ================= */

function Section({ title, subtitle, children }: any) {
  return (
    <div className="bg-white border-2 border-[#002147] p-6 shadow-[8px_8px_0px_#f1f5f9] flex flex-col h-full">
      <div className="mb-6">
        <h2 className="text-sm font-black text-[#002147] uppercase tracking-[0.2em]">{title}</h2>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 italic">{subtitle}</p>
      </div>
      <div className="flex-1 overflow-auto">
        {children}
      </div>
    </div>
  );
}

function StatCard({ label, value, color }: any) {
  return (
    <div className={`bg-white border-2 ${color} p-4 shadow-sm`}>
      <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
      <p className="text-3xl font-black text-[#002147] font-mono leading-none">{value}</p>
    </div>
  );
}

function Table({ headers, rows }: any) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-slate-50 border-b-2 border-[#002147]">
            {headers.map((h: string) => (
              <th key={h} className="p-3 text-[9px] font-black text-slate-400 uppercase text-left tracking-widest">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={headers.length} className="p-10 text-center text-[10px] font-black text-slate-300 uppercase italic">
                System Registry Empty
              </td>
            </tr>
          ) : (
            rows.map((row: any[], i: number) => (
              <tr key={i} className="hover:bg-slate-50/50 transition-colors group">
                {row.map((cell, j) => (
                  <td key={j} className="p-3 text-sm text-[#002147]">
                    {cell}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
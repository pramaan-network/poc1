"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

// 🌐 CORE PROTOCOL TOOLS
const protocolItems = [
  { name: "Explorer", href: "/explorer/", icon: "⚙" },
  { name: "Verifier", href: "/verifier", icon: "⊞" },
  { name: "Authority", href: "/authority", icon: "⫽" },
  { name: "Root", href: "/root", icon: "⚖" },
  { name: "Validator", href: "/validator", icon: "⌬" },
  { name: "Issuer", href: "/issuer", icon: "⊕" },
  { name: "Users", href: "/users", icon: "⌘" },
];

// 🎓 EDUCATION SECTOR VERTICAL
const educationItems = [
  { name: "MoE Portal", href: "/education/moe-portal", icon: "🏛️" },
  { name: "University Node", href: "/education/university-node", icon: "🎓" },
  { name: "Registrar Console", href: "/education/registrar-console", icon: "📝" },
  { name: "Student Locker", href: "/education/student-locker", icon: "📱" },
  { name: "Verifier", href: "/education/verifier", icon: "⊞" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <aside
      className={`fixed left-0 top-0 h-full z-50 transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] bg-[#002147] shadow-[20px_0_60px_-15px_rgba(0,0,0,0.3)] ${isExpanded ? "w-72" : "w-20"
        }`}
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => setIsExpanded(false)}
    >
      <div className="flex flex-col h-full py-8 overflow-hidden">

        {/* METAREALM BRANDING */}
        <div className="flex items-center px-[18px] mb-12">
          <div className="relative w-11 h-11 shrink-0 rounded-xl bg-white p-1.5 shadow-2xl ring-1 ring-white/20 overflow-hidden">
            <Image
              src="/250x250.png"
              alt="MetaRealm Logo"
              width={44}
              height={44}
              className="object-contain scale-110"
              priority
            />
          </div>

          <div className={`ml-4 flex flex-col transition-all duration-500 ${isExpanded ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-4 pointer-events-none"
            }`}>
            <span className="text-white font-black text-[13px] tracking-tight leading-none uppercase">
              MetaRealm
            </span>
            <span className="text-blue-400 text-[8px] font-bold tracking-[0.2em] mt-1 uppercase">
              Technologies
            </span>
          </div>
        </div>

        {/* NAVIGATION SECTIONS */}
        <nav className="flex-1 px-3 space-y-8 overflow-y-auto scrollbar-hide">

          {/* SECTION 1: PROTOCOL CORE */}
          <div>
            <p className={`text-[9px] font-black text-slate-500 uppercase tracking-[0.3em] mb-4 px-4 transition-opacity duration-300 ${isExpanded ? "opacity-100" : "opacity-0"}`}>
              Protocol_Core
            </p>
            <div className="space-y-1.5">
              {protocolItems.map((item) => (
                <NavLink key={item.href} item={item} isActive={pathname.startsWith(item.href)} isExpanded={isExpanded} />
              ))}
            </div>
          </div>

          {/* SECTION 2: EDUCATION SECTOR */}
          <div>
            <p className={`text-[9px] font-black text-blue-400 uppercase tracking-[0.3em] mb-4 px-4 transition-opacity duration-300 ${isExpanded ? "opacity-100" : "opacity-0"}`}>
              Education_Sector
            </p>
            <div className="space-y-1.5">
              {educationItems.map((item) => (
                <NavLink key={item.href} item={item} isActive={pathname === item.href} isExpanded={isExpanded} />
              ))}
            </div>
          </div>
        </nav>

        {/* SYSTEM STATUS DOCK */}
        <div className="px-4 mt-auto">
          <div className={`p-4 rounded-2xl bg-black/20 border border-white/5 transition-all duration-700 ${isExpanded ? "opacity-100" : "opacity-0 translate-y-4"}`}>
            <div className="flex justify-between items-center mb-1">
              <span className="text-[9px] font-bold text-blue-400 uppercase tracking-widest leading-none">L1 Status</span>
              <span className="text-[8px] font-mono text-emerald-400">ACTIVE</span>
            </div>
            <div className="h-1 w-full bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-blue-500 w-[95%] animate-pulse"></div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}

// 📎 Sub-Component for individual links
function NavLink({ item, isActive, isExpanded }: any) {
  return (
    <Link
      href={item.href}
      className={`flex items-center h-12 rounded-xl transition-all duration-300 relative group ${isActive
        ? "bg-blue-600 text-white shadow-lg shadow-blue-900/40"
        : "text-slate-400 hover:text-white hover:bg-white/5"
        }`}
    >
      <div className="w-14 flex-shrink-0 flex items-center justify-center font-mono text-xl">
        {item.icon}
      </div>

      <span className={`whitespace-nowrap font-semibold text-sm transition-all duration-500 ${isExpanded ? "opacity-100 translate-x-0 w-auto" : "opacity-0 -translate-x-10 w-0"
        }`}>
        {item.name}
      </span>

      {isActive && !isExpanded && (
        <div className="absolute right-0 w-1 h-6 bg-white rounded-l-full" />
      )}
    </Link>
  );
}
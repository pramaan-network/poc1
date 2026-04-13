"use client";

import { useState, useEffect } from "react";

export default function Header() {
  const [isDark, setIsDark] = useState(false);

  // Minimalist logic for demo - in production use next-themes
  const toggleTheme = () => {
    setIsDark(!isDark);
    document.documentElement.classList.toggle("dark");
  };

  return (
    <header className="h-16 border-b border-slate-200 bg-white/50 dark:bg-[#0a0a0a]/50 backdrop-blur-xl sticky top-0 z-40 flex items-center justify-between px-8 ml-20 transition-colors duration-500">
      <div className="flex items-center gap-6">
        <div className="flex flex-col">
          <span className="font-black text-2xl tracking-tighter text-[#002147] dark:text-white leading-none uppercase">
            PRAMAAN
          </span>
          <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-400 mt-1">
            Sovereign Ledger System
          </span>
        </div>
        
        <div className="h-8 w-[1px] bg-slate-200 dark:bg-slate-800 mx-2 hidden sm:block" />
        
        <div className="hidden lg:flex flex-col">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Operator</span>
          <span className="text-[11px] font-semibold text-[#002147] dark:text-blue-400 tracking-tight">
            MetaRealm Technologies Private Limited
          </span>
        </div>
      </div>

      <div className="flex items-center gap-6">
        {/* THE MODE CONTROLLER */}
        <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
          <button 
            onClick={() => isDark && toggleTheme()}
            className={`px-3 py-1 text-[10px] font-bold tracking-widest rounded-md transition-all ${
              !isDark 
              ? "bg-white text-[#002147] shadow-sm ring-1 ring-slate-200" 
              : "text-slate-500 hover:text-slate-300"
            }`}
          >
            LIGHT
          </button>
          <button 
            onClick={() => !isDark && toggleTheme()}
            className={`px-3 py-1 text-[10px] font-bold tracking-widest rounded-md transition-all ${
              isDark 
              ? "bg-blue-600 text-white shadow-lg shadow-blue-900/40" 
              : "text-slate-500 hover:text-slate-700"
            }`}
          >
            DARK
          </button>
        </div>

        {/* STATUS INDICATOR */}
        <div className="px-4 py-1.5 rounded-full border border-emerald-100 dark:border-emerald-900/30 bg-emerald-50/50 dark:bg-emerald-950/20 flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 tracking-tight">L1_SECURE</span>
        </div>
      </div>
    </header>
  );
}
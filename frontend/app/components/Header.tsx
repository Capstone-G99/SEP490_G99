import { useState, useEffect, useRef } from "react";

export function Header() {
  const [searchValue, setSearchValue] = useState("");
  const [isScrolled, setIsScrolled] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 4);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <header
      className={`w-full bg-white border-b border-slate-200/90 sticky top-0 z-50 transition-all duration-200 ${isScrolled ? "shadow-md" : "shadow-sm"
        }`}
    >
      <div className="px-6 py-2.5 flex items-center justify-between gap-4">

        <div className="flex items-center gap-6">

          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0b1329] flex items-center justify-center text-white shadow-sm ring-1 ring-slate-900/10">
              <svg className="w-5 h-5 text-amber-500" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14z" />
                <path d="M6 5v14h3v-5h1v5h4v-5h1v5h3V5H6zm3 8H7V6h2v7zm4 0h-2V6h2v7zm4 0h-2V6h2v7z" opacity="0.9" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="text-base font-extrabold tracking-tight text-slate-900 leading-tight flex items-center gap-1.5">
                PianoBeauty
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/80">
                  PRO
                </span>
              </span>
              <span className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">
                PMIMS Enterprise
              </span>
            </div>
          </div>

          <div className="h-6 w-px bg-slate-200 hidden sm:block" />

          <nav className="hidden md:flex items-center gap-2 text-xs" aria-label="Breadcrumb">
            <button
              type="button"
              className="flex items-center gap-1.5 px-2 py-1 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer font-medium"
            >
              <svg className="w-3.5 h-3.5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="7" height="7" />
                <rect x="14" y="3" width="7" height="7" />
                <rect x="14" y="14" width="7" height="7" />
                <rect x="3" y="14" width="7" height="7" />
              </svg>
              <span>He Thong</span>
            </button>

            <svg className="w-3.5 h-3.5 text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>

            <div className="flex items-center gap-1.5 font-bold text-slate-900 bg-slate-100/90 px-2.5 py-1 rounded-md border border-slate-200/70">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Admin Dashboard</span>
            </div>
          </nav>
        </div>

        <div className="flex-1 max-w-xl mx-4">
          <div className="relative group">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 group-focus-within:text-indigo-600 transition-colors">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </div>
            <input
              ref={inputRef}
              type="text"
              placeholder="Tra cuu ma dan, so serial, audit log, ID tai khoan..."
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              className="w-full pl-9 pr-14 py-2 bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 focus:bg-white transition-all shadow-inner"
            />
            <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none">
              <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-white border border-slate-200 rounded shadow-sm">
                Ctrl K
              </kbd>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">

          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            He thong on dinh
          </div>

          <button
            type="button"
            className="relative w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            aria-label="Thong bao"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white" />
          </button>

          <div className="h-6 w-px bg-slate-200" />

          <div className="flex items-center gap-3 pl-1 group cursor-pointer">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-bold text-slate-900 group-hover:text-indigo-600 transition-colors leading-tight">
                Admin Root
              </div>
              <div className="text-[10px] text-slate-400 font-medium">Super Administrator</div>
            </div>

            <div className="relative">
              <div className="w-9 h-9 rounded-full bg-slate-900 flex items-center justify-center text-white ring-2 ring-slate-200 group-hover:ring-slate-400 transition-all shadow-sm">
                <svg className="w-5 h-5 text-slate-200" viewBox="0 0 24 24" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M7.5 6a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM3.751 20.105a8.25 8.25 0 0116.498 0 .75.75 0 01-.437.695A18.683 18.683 0 0112 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 01-.437-.695z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <span
                className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full ring-2 ring-white"
                title="Dang hoat dong"
              />
            </div>
          </div>

        </div>
      </div>
    </header>
  );
}

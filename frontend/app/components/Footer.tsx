export function Footer() {
  return (
    <footer className="w-full bg-white text-slate-800 border-t border-slate-200">

      <div className="px-6 md:px-8 py-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-y-4 md:gap-x-6 items-start max-w-7xl mx-auto">

          <div className="md:col-span-6 lg:col-span-5 space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded bg-slate-900 text-white flex items-center justify-center text-sm font-bold">
                🎵
              </div>
              <span className="font-extrabold text-base tracking-tight text-slate-900">
                PIANOBEAUTY
              </span>
            </div>
            <p className="text-[11px] text-slate-500 max-w-md leading-relaxed">
              Trung tâm kỹ thuật piano hàng đầu, chuyên cung cấp các giải pháp phục hồi, tân trang và bảo dưỡng nhạc cụ chuyên nghiệp với tiêu chuẩn quốc tế.
            </p>
            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400 tracking-wide">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-500" />
              <span>PMIMS Enterprise — Hệ thống quản lý kỹ thuật</span>
            </div>
          </div>

          <div className="md:col-span-3 lg:col-span-4 space-y-4">
            <h4 className="text-[10px] font-bold text-slate-900 uppercase tracking-widest">
              LIÊN HỆ HỖ TRỢ
            </h4>
            <ul className="space-y-3 text-[11px]">
              <li>
                <a
                  href="tel:+84123456789"
                  className="group flex items-center gap-2 text-slate-500 hover:text-amber-600 transition-colors"
                >
                  <span className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center text-[10px] shrink-0">
                    📞
                  </span>
                  <span className="font-medium text-slate-700 group-hover:text-amber-600 transition-colors">
                    +84 123 456 789
                  </span>
                </a>
              </li>
              <li>
                <a
                  href="mailto:support@pianobeauty.vn"
                  className="group flex items-center gap-2 text-slate-500 hover:text-amber-600 transition-colors"
                >
                  <span className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center text-[10px] shrink-0">
                    ✉️
                  </span>
                  <span className="font-medium text-slate-700 group-hover:text-amber-600 transition-colors">
                    support@pianobeauty.vn
                  </span>
                </a>
              </li>
              <li className="pt-1">
                <span className="text-[10px] text-slate-400 block leading-relaxed">
                  Thời gian làm việc kỹ thuật: 08:00 - 18:00 (Thứ 2 - Thứ 7)
                </span>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 lg:col-span-3 space-y-4">
            <h4 className="text-[10px] font-bold text-slate-900 uppercase tracking-widest">
              HỆ THỐNG
            </h4>
            <ul className="space-y-3 text-[11px]">
              <li>
                <a
                  href="#"
                  className="group inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-900 transition-colors"
                >
                  <svg className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-500 transition-colors shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="underline underline-offset-4 decoration-slate-200 group-hover:decoration-slate-400 transition-colors">
                    Trạng thái máy chủ
                  </span>
                </a>
              </li>
              <li>
                <a
                  href="#"
                  className="group inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-900 transition-colors"
                >
                  <svg className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 transition-colors shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
                  </svg>
                  <span className="underline underline-offset-4 decoration-slate-200 group-hover:decoration-slate-400 transition-colors">
                    Điều khoản sử dụng
                  </span>
                </a>
              </li>
              <li>
                <a
                  href="#"
                  className="group inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-900 transition-colors"
                >
                  <svg className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 transition-colors shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                  </svg>
                  <span className="underline underline-offset-4 decoration-slate-200 group-hover:decoration-slate-400 transition-colors">
                    Chính sách bảo mật
                  </span>
                </a>
              </li>
            </ul>
          </div>

        </div>
      </div>

      <div className="w-full h-px bg-slate-100" />

      <div className="px-6 md:px-8 py-2 bg-white">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[10px] text-slate-400 font-medium tracking-wide">
          <span className="text-center sm:text-left">
            © 2026 PIANOBEAUTY MANAGEMENT SYSTEM. ALL RIGHTS RESERVED.
          </span>
          <div className="flex items-center gap-3 font-mono text-[9px] tracking-wider">
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              v1.0.0
            </span>
            <span className="text-slate-200">|</span>
            <span>PMIMS Enterprise</span>
          </div>
        </div>
      </div>

    </footer>
  );
}

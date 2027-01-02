import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Info,
  Maximize2,
  Minimize2,
  Smartphone,
  Sparkles,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  APP_NAME,
  APP_RELEASE_CHANNEL,
  APP_VERSION,
  CHANGELOG,
  FACEBOOK_MAS_GERY_NAME,
  FACEBOOK_MAS_GERY_URL,
  LATEST_FEATURES_HIGHLIGHT,
} from '../version';
import { useOnlineStatus, usePwaInstall } from '../pwa/usePwaInstall';

interface AppInfoModalProps {
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenWhatsNew?: () => void;
  onClose: () => void;
}

export function AppInfoModal({
  isFullscreen,
  onToggleFullscreen,
  onOpenWhatsNew,
  onClose,
}: AppInfoModalProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePwaInstall();
  const isOnline = useOnlineStatus();
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#030712]/80 backdrop-blur-sm p-3 sm:p-4 pt-safe pb-safe">
      <div className="w-full max-w-xl bg-[#0b1730] border border-[#38bdf8]/25 rounded-2xl p-4 sm:p-6 space-y-4 max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] overflow-y-auto scroll-touch view-enter">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-[#2563eb]/25 border border-[#38bdf8]/50 flex items-center justify-center shrink-0">
              <Info className="w-5 h-5 text-[#38bdf8]" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#38bdf8] uppercase tracking-wide">
                Aplikasi · Info
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-white truncate">
                {APP_NAME}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup informasi aplikasi"
            className="min-w-[42px] min-h-[42px] -mr-1.5 flex items-center justify-center text-slate-400 hover:text-white rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Version + Status + Standalone PWA / Fullscreen Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="bg-[#060d1c] border border-white/10 rounded-xl p-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] text-slate-400">Versi Resmi Terpasang</div>
              <div className="font-mono text-lg font-extrabold text-[#38bdf8] tabular-nums">
                v{APP_VERSION}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-semibold text-slate-200">{APP_RELEASE_CHANNEL}</div>
              <div className="text-[10px] text-slate-400">Semantic Ver.</div>
            </div>
          </div>

          <div className="bg-[#060d1c] border border-white/10 rounded-xl p-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] text-slate-400">Koneksi &amp; Cache Luring</div>
              <div
                className={`text-xs font-bold flex items-center gap-1.5 mt-0.5 ${
                  isOnline ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                <span>{isOnline ? 'Online · PWA Siap' : 'Offline · Cache Aktif'}</span>
              </div>
            </div>
            <span className="text-[10px] font-mono text-slate-400">Android / Web</span>
          </div>
        </div>

        {/* PWA Standalone Install & Fullscreen Row */}
        <div className="bg-white/4 border border-white/10 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-white">
            <Smartphone className="w-4 h-4 text-[#38bdf8] shrink-0" />
            <span>Tampilan Layar Penuh &amp; Aplikasi Mandiri (Tanpa Bar Browser)</span>
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            Pasang sebagai aplikasi PWA di Android atau Desktop untuk membuka simulator dalam mode standalone tanpa address bar, serta tetap dapat dimainkan saat offline.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {isInstalled ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-emerald-300 bg-emerald-950/60 border border-emerald-500/40 rounded-lg">
                <CheckCircle2 className="w-4 h-4" />
                <span>Aplikasi Terpasang (Standalone)</span>
              </div>
            ) : isInstallable ? (
              <button
                onClick={install}
                className="min-h-[40px] px-3.5 py-2 text-xs font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Pasang Aplikasi (Mode Standalone)</span>
              </button>
            ) : isIOS ? (
              <button
                onClick={() => setIosGuideOpen((p) => !p)}
                className="min-h-[40px] px-3.5 py-2 text-xs font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Cara Pasang di iPhone / iPad</span>
              </button>
            ) : (
              <div className="text-[11px] text-slate-400">
                Gunakan menu browser <strong>Instal Aplikasi / Tambahkan ke Layar Utama</strong> untuk mode standalone.
              </div>
            )}

            <button
              onClick={onToggleFullscreen}
              className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-slate-100 bg-white/8 hover:bg-white/15 border border-white/14 rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-4 h-4 shrink-0" />
                  <span>Keluar Layar Penuh</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-4 h-4 shrink-0" />
                  <span>Mode Layar Penuh</span>
                </>
              )}
            </button>
          </div>

          {iosGuideOpen && (
            <div className="text-[11px] text-sky-100 bg-[#060d1c] border border-[#38bdf8]/35 rounded-lg p-2.5 leading-relaxed">
              1. Ketuk ikon <strong>Bagikan (Share)</strong> di Safari.
              <br />
              2. Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong> untuk membuka tanpa bar browser.
            </div>
          )}
        </div>

        {/* Pengembang: Mas Gery */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-300">Pengembang &amp; Komunitas Resmi</div>
          <a
            href={FACEBOOK_MAS_GERY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#1877F2]/45 bg-[#1877F2]/14 hover:bg-[#1877F2]/24 flex items-center justify-between gap-3 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-full bg-[#1877F2] flex items-center justify-center shrink-0">
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="w-4 h-4 text-white"
                  aria-hidden="true"
                >
                  <path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.87.24-1.46 1.5-1.46h1.6V3.95A21.4 21.4 0 0 0 14.27 3.8c-2.3 0-3.88 1.4-3.88 3.98V10H7.7v3h2.69v8h3.11Z" />
                </svg>
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {FACEBOOK_MAS_GERY_NAME}
                </div>
                <div className="text-[10px] text-sky-200/80 truncate">
                  facebook.com/masgeryofficial
                </div>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-sky-200 shrink-0" />
          </a>
        </div>

        {/* Highlights of Latest Version */}
        <div className="space-y-2 border-t border-white/10 pt-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#38bdf8]">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Pembaruan Utama Versi {APP_VERSION}</span>
            </div>
            {onOpenWhatsNew && (
              <button
                onClick={onOpenWhatsNew}
                className="text-[11px] font-semibold text-[#38bdf8] hover:underline cursor-pointer"
              >
                Buka Halaman Pembaruan →
              </button>
            )}
          </div>
          <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-300 leading-relaxed">
            {LATEST_FEATURES_HIGHLIGHT.map((feat, idx) => (
              <li key={idx}>{feat}</li>
            ))}
          </ul>
        </div>

        {/* Full Changelog History */}
        <div className="space-y-2 border-t border-white/10 pt-3">
          <div className="text-xs font-bold text-slate-300">Riwayat Rilis (Changelog)</div>
          <div className="space-y-2.5 bg-[#060d1c] border border-white/10 rounded-xl p-3 max-h-56 overflow-y-auto scroll-touch">
            {CHANGELOG.map((entry) => (
              <div
                key={entry.version}
                className="space-y-1 pb-2.5 last:pb-0 border-b last:border-b-0 border-white/8"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono font-bold text-[#38bdf8] tabular-nums">
                    v{entry.version} · {entry.type}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500 shrink-0">
                    {entry.date}
                  </span>
                </div>
                <div className="text-[11px] font-semibold text-white leading-snug">
                  {entry.title}
                </div>
                <ul className="list-disc pl-4 space-y-0.5 text-[10px] text-slate-300 leading-relaxed">
                  {entry.changes.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 text-sm font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-xl cursor-pointer"
        >
          Tutup Info Aplikasi
        </button>
      </div>
    </div>
  );
}

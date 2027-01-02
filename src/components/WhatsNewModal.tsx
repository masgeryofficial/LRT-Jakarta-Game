import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Play,
  Sparkles,
  TrainFront,
  X,
} from 'lucide-react';
import {
  APP_NAME,
  APP_RELEASE_CHANNEL,
  APP_VERSION,
  CHANGELOG,
  LATEST_FEATURES_HIGHLIGHT,
} from '../version';
import { VISUAL_ASSETS } from '../game/data/visuals';

interface WhatsNewModalProps {
  onClose: () => void;
  onStartNow?: () => void;
}

export function WhatsNewModal({ onClose, onStartNow }: WhatsNewModalProps) {
  const [historyOpen, setHistoryOpen] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#030712]/82 backdrop-blur-sm p-3 sm:p-4 pt-safe pb-safe">
      <div className="w-full max-w-xl bg-[#0b1730] border border-[#38bdf8]/25 rounded-2xl overflow-hidden shadow-2xl max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex flex-col view-enter">
        {/* Hero Banner */}
        <div className="relative h-40 sm:h-48 shrink-0 bg-[#060d1c] overflow-hidden">
          <img
            src={VISUAL_ASSETS.heroSkyline}
            alt="LRT Jakarta & Jabodebek v1.1.4"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(6,13,28,0.28) 0%, rgba(11,23,48,0.72) 60%, rgba(11,23,48,1) 100%)',
            }}
          />
          <button
            onClick={onClose}
            aria-label="Tutup pusat pembaruan"
            className="absolute top-3 right-3 min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg bg-[#060d1c]/80 hover:bg-[#060d1c] border border-white/15 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#38bdf8] tracking-wide">
                {APP_RELEASE_CHANNEL} · v{APP_VERSION}
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-white leading-tight truncate">
                {APP_NAME}
              </h2>
            </div>
            <span className="font-mono text-xs font-bold text-white bg-[#2563eb] px-2.5 py-1 rounded-md shrink-0 tabular-nums">
              v{APP_VERSION}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto scroll-touch flex-1 min-h-0">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-[#060d1c]/80 border border-white/10">
            <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#0f2144] shrink-0 flex items-center justify-center">
              <img
                src={VISUAL_ASSETS.cabDriver}
                alt="Kabin Masinis LRT Modern"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <TrainFront className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                <span>Pembaruan Besar Resmi v{APP_VERSION}</span>
              </div>
              <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                UI/UX baru Navy-Electric Blue, seluruh misi Karier dibuka sejak awal, koridor Lin Bekasi 14 stasiun, dan Mode Jadwal Perjalanan.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#38bdf8]">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Yang Baru di Versi {APP_VERSION}</span>
            </div>
            <div className="space-y-2">
              {LATEST_FEATURES_HIGHLIGHT.map((item, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-slate-200 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Expandable Full Changelog */}
          <div className="border-t border-white/10 pt-3 space-y-2">
            <button
              type="button"
              onClick={() => setHistoryOpen((p) => !p)}
              aria-expanded={historyOpen}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-between text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <span>Riwayat Pembaruan Lengkap (v1.0.0 – v{APP_VERSION})</span>
              {historyOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {historyOpen && (
              <div className="space-y-3 bg-[#060d1c] border border-white/10 rounded-xl p-3 max-h-52 overflow-y-auto scroll-touch">
                {CHANGELOG.map((entry) => (
                  <div
                    key={entry.version}
                    className="space-y-1 pb-2.5 last:pb-0 border-b last:border-b-0 border-white/10"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono font-bold text-[#38bdf8] tabular-nums">
                        v{entry.version} · {entry.type}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">{entry.date}</span>
                    </div>
                    <div className="text-xs font-semibold text-white">{entry.title}</div>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-300 leading-relaxed">
                      {entry.changes.map((c, ci) => (
                        <li key={ci}>{c}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-white/10 bg-[#060d1c]/70 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          {onStartNow && (
            <button
              onClick={() => {
                onClose();
                onStartNow();
              }}
              className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>Mulai Perjalanan Sekarang</span>
            </button>
          )}
          <button
            onClick={onClose}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-slate-200 text-sm font-semibold cursor-pointer transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

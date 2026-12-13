'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Crosshair,
  Hospital,
  MapPin,
  Search,
  Sparkles,
  X,
} from 'lucide-react';

interface TutorialModalProps {
  open: boolean;
  onClose: (dontShowAgain: boolean) => void;
}

const STEPS = [
  {
    id: 'search',
    badge: 'Langkah 1 dari 4',
    title: 'Cari Desa & Filter Kecamatan',
    desc: 'Ketik nama desa, faskes, atau kecamatan di kolom pencarian lalu tekan Enter untuk langsung mengarahkan kamera peta ke zonanya, atau gunakan dropdown filter kecamatan.',
    accent: 'emerald',
  },
  {
    id: 'layers',
    badge: 'Langkah 2 dari 4',
    title: 'Atur Layer & Peta Dasar',
    desc: 'Nyalakan atau matikan layer Faskes, Zona Terjangkau 2 km, dan Blank Spot di sidebar. Ganti tampilan peta dasar (Esri Light, OpenStreetMap, Esri Street, Satelit) di pojok kanan atas.',
    accent: 'sky',
  },
  {
    id: 'inspect',
    badge: 'Langkah 3 dari 4',
    title: 'Inspeksi Wilayah & Faskes Terdekat',
    desc: 'Saat simulasi nonaktif, arahkan kursor untuk tooltip cepat atau klik poligon desa untuk melihat status jangkauan, luas (ha), serta garis jarak ke faskes terdekat.',
    accent: 'rose',
  },
  {
    id: 'simulate',
    badge: 'Langkah 4 dari 4',
    title: 'Simulasi Uji Radius 2 km (Multi-Titik)',
    desc: 'Aktifkan tombol Uji Radius 2 km, lalu klik satu atau beberapa titik di area oranye Blank Spot untuk mensimulasikan Puskesmas baru dan memantau pengurangan sisa Blank Spot secara real-time.',
    accent: 'indigo',
  },
] as const;

function StepVisual({ stepIndex }: { stepIndex: number }) {
  if (stepIndex === 0) {
    return (
      <div className="relative flex h-44 w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-white to-slate-50 p-4">
        <div className="w-full max-w-xs space-y-2">
          <div className="flex items-center justify-between rounded-lg border border-emerald-300 bg-white px-3 py-2 shadow-xs">
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <Search className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              <span className="font-medium">KEDUNGPANDAN</span>
              <span className="inline-block h-3.5 w-0.5 animate-pulse bg-emerald-600" />
            </div>
            <kbd className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
              Enter ↵
            </kbd>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-xs shadow-xs transition-all">
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 animate-bounce text-emerald-600" aria-hidden="true" />
              <div>
                <p className="font-bold text-slate-800">KEDUNGPANDAN</p>
                <p className="text-[10px] text-slate-500">Kec. JABON • 524,88 ha</p>
              </div>
            </div>
            <span className="rounded-full border border-emerald-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
              Terjangkau
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (stepIndex === 1) {
    return (
      <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-xl border border-sky-200/80 bg-gradient-to-br from-sky-50 via-white to-slate-50 p-4">
        <div className="w-full max-w-xs space-y-2">
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
              <span>Fasilitas Kesehatan</span>
            </div>
            <span className="inline-flex h-4 w-7 items-center rounded-full bg-emerald-600 p-0.5">
              <span className="h-3 w-3 translate-x-3 rounded-full bg-white transition-transform" />
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <span className="h-2.5 w-2.5 rounded-sm border border-emerald-600 bg-emerald-500/30" />
              <span>Zona Jangkauan 2 km</span>
            </div>
            <span className="inline-flex h-4 w-7 items-center rounded-full bg-emerald-600 p-0.5">
              <span className="h-3 w-3 translate-x-3 rounded-full bg-white transition-transform" />
            </span>
          </div>
          <div className="flex items-center justify-center gap-1 rounded-full border border-slate-200 bg-white p-1 text-[10px] font-semibold shadow-xs">
            <span className="rounded-full bg-slate-900 px-2.5 py-1 text-white">Esri Light</span>
            <span className="px-2 py-1 text-slate-500">OSM</span>
            <span className="px-2 py-1 text-slate-500">Street</span>
            <span className="px-2 py-1 text-slate-500">Satelit</span>
          </div>
        </div>
      </div>
    );
  }

  if (stepIndex === 2) {
    return (
      <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-xl border border-rose-200/80 bg-gradient-to-br from-rose-50 via-white to-amber-50/40 p-4">
        <div className="relative flex w-full max-w-xs items-center justify-between px-3">
          <div className="z-10 rounded-xl border border-amber-200 bg-white px-3 py-2 text-center shadow-xs">
            <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
              Blank Spot
            </span>
            <p className="mt-1 text-xs font-bold text-slate-800">Desa Bulang</p>
          </div>

          <div className="relative mx-2 flex-1">
            <div className="border-t-2 border-dashed border-rose-500" />
            <span className="absolute -top-5 left-1/2 -translate-x-1/2 rounded-full border border-rose-200 bg-white px-2 py-0.5 text-[10px] font-bold text-rose-600 shadow-xs tabular-nums">
              2,34 km
            </span>
          </div>

          <div className="z-10 flex flex-col items-center rounded-xl border border-rose-200 bg-white px-3 py-2 shadow-xs">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-white shadow-xs">
              <Hospital className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
            <p className="mt-1 text-[10px] font-bold text-slate-800">Puskesmas</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-44 w-full items-center justify-between gap-4 overflow-hidden rounded-xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50 via-white to-amber-50/40 px-6 py-4">
      <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
        <span className="absolute h-24 w-24 animate-ping rounded-full bg-indigo-400/25" />
        <span className="absolute h-24 w-24 rounded-full border-2 border-dashed border-indigo-500 bg-indigo-500/15" />
        <span className="relative flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-indigo-600 text-white shadow-sm">
          <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>

      <div className="flex-1 space-y-2">
        <div className="rounded-lg border border-indigo-200 bg-white px-3 py-2 shadow-xs">
          <p className="text-[10px] font-semibold text-indigo-600 uppercase">
            Efek Simulasi 2 km
          </p>
          <div className="mt-1 flex items-baseline justify-between text-xs">
            <span className="text-slate-600">Blank Spot Terbantu</span>
            <span className="font-bold text-emerald-600 tabular-nums">+5 desa</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between text-xs">
            <span className="text-slate-600">Sisa Belum Terjangkau</span>
            <span className="font-bold text-amber-600 tabular-nums">44 / 49</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function TutorialModal({ open, onClose }: TutorialModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [step, setStep] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(true);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  const current = STEPS[step];
  const progressPct = ((step + 1) / STEPS.length) * 100;
  const isLast = step === STEPS.length - 1;

  const handleFinish = () => {
    setStep(0);
    onClose(dontShowAgain);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="tutorial-title"
      onCancel={(e) => {
        e.preventDefault();
        handleFinish();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          handleFinish();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' && !isLast) {
          setStep((s) => Math.min(STEPS.length - 1, s + 1));
        } else if (e.key === 'ArrowLeft' && step > 0) {
          setStep((s) => Math.max(0, s - 1));
        }
      }}
      className="m-auto max-h-[90dvh] w-[min(94vw,560px)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-800 shadow-2xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-xs"
    >
      <div className="h-1 w-full bg-slate-100">
        <div
          className="h-full bg-emerald-600 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-emerald-700 uppercase">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            {current.badge}
          </span>
          <h2
            id="tutorial-title"
            className="mt-2 text-lg font-bold text-slate-900"
          >
            {current.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={handleFinish}
          aria-label="Tutup panduan"
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-emerald-600"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="px-6 pb-5">
        <div key={current.id} className="transition-opacity duration-300">
          <StepVisual stepIndex={step} />
          <p className="mt-3.5 text-xs leading-relaxed text-slate-600">
            {current.desc}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-center gap-2">
          {STEPS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStep(idx)}
              aria-label={`Buka ${item.badge}`}
              className={`h-2 rounded-full transition-all duration-300 ${
                idx === step
                  ? 'w-7 bg-slate-900'
                  : 'w-2 bg-slate-300 hover:bg-slate-400'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 select-none">
          <input
            type="checkbox"
            checked={dontShowAgain}
            onChange={(e) => setDontShowAgain(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
          />
          <span>Jangan tampilkan otomatis lagi</span>
        </label>

        <div className="flex items-center gap-2">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sebelumnya</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-800"
            >
              Lewati
            </button>
          )}

          {isLast ? (
            <button
              type="button"
              onClick={handleFinish}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mulai Eksplorasi</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              <span>Lanjut</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}

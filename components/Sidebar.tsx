'use client';

import { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  HelpCircle,
  Hospital,
  Layers,
  MapPin,
  Search,
  Trophy,
  X,
} from 'lucide-react';
import type {
  LayerKey,
  LayerVisibility,
  SearchableFeature,
  SpatialApiResponse,
} from '@/types/spatial';

interface SidebarProps {
  data: SpatialApiResponse;
  layers: LayerVisibility;
  onToggleLayer: (key: LayerKey) => void;
  onSelectFeature: (id: string, category: LayerKey) => void;
  selectedKecamatan: string;
  onSelectKecamatan: (kecamatan: string) => void;
  simStats: { simCount: number; coveredBlankspotCount: number };
  onOpenTutorial: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

type ActiveTab = 'top10' | 'kecamatan';

const CATEGORY_META: Record<
  LayerKey,
  { label: string; badgeClass: string }
> = {
  faskes: {
    label: 'Faskes',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  jangkauan: {
    label: 'Terjangkau',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  blankspot: {
    label: 'Blank Spot',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
};

export default function Sidebar({
  data,
  layers,
  onToggleLayer,
  onSelectFeature,
  selectedKecamatan,
  onSelectKecamatan,
  simStats,
  onOpenTutorial,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<ActiveTab>('top10');
  const top10TabRef = useRef<HTMLButtonElement | null>(null);
  const kecamatanTabRef = useRef<HTMLButtonElement | null>(null);

  const searchableItems = useMemo<SearchableFeature[]>(() => {
    const map = new Map<string, SearchableFeature>();

    for (const f of data.faskes.features) {
      const id = `faskes:${f.properties.namobj}:${f.properties.wadmkc}`;
      if (!map.has(id)) {
        map.set(id, {
          id,
          category: 'faskes',
          namobj: f.properties.namobj,
          wadmkc: f.properties.wadmkc,
        });
      }
    }
    for (const j of data.jangkauan.features) {
      const id = `jangkauan:${j.properties.namobj}:${j.properties.wadmkc}`;
      if (!map.has(id)) {
        map.set(id, {
          id,
          category: 'jangkauan',
          namobj: j.properties.namobj,
          wadmkc: j.properties.wadmkc,
          luas_ha: Number(j.properties.luas_ha),
        });
      }
    }
    for (const b of data.blankspot.features) {
      const id = `blankspot:${b.properties.namobj}:${b.properties.wadmkc}`;
      if (!map.has(id)) {
        map.set(id, {
          id,
          category: 'blankspot',
          namobj: b.properties.namobj,
          wadmkc: b.properties.wadmkc,
        });
      }
    }

    return Array.from(map.values());
  }, [data]);

  const kecamatanList = useMemo(() => {
    const set = new Set<string>();
    for (const f of data.faskes.features) {
      if (f.properties.wadmkc?.trim()) set.add(f.properties.wadmkc.trim());
    }
    for (const j of data.jangkauan.features) {
      if (j.properties.wadmkc?.trim()) set.add(j.properties.wadmkc.trim());
    }
    for (const b of data.blankspot.features) {
      if (b.properties.wadmkc?.trim()) set.add(b.properties.wadmkc.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [data]);

  const kpiCounts = useMemo(() => {
    if (!selectedKecamatan) {
      return {
        faskes: data.faskes.features.length,
        jangkauan: data.jangkauan.features.length,
        blankspot: data.blankspot.features.length,
      };
    }
    return {
      faskes: data.faskes.features.filter(
        (f) => f.properties.wadmkc === selectedKecamatan
      ).length,
      jangkauan: data.jangkauan.features.filter(
        (j) => j.properties.wadmkc === selectedKecamatan
      ).length,
      blankspot: data.blankspot.features.filter(
        (b) => b.properties.wadmkc === selectedKecamatan
      ).length,
    };
  }, [data, selectedKecamatan]);

  const filteredResults = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return [];

    return searchableItems
      .filter(
        (item) =>
          (!selectedKecamatan || item.wadmkc === selectedKecamatan) &&
          (item.namobj.toLowerCase().includes(normalized) ||
            item.wadmkc.toLowerCase().includes(normalized))
      )
      .slice(0, 20);
  }, [query, searchableItems, selectedKecamatan]);

  const maxLuas = useMemo(
    () => Math.max(...data.top10.map((d) => Number(d.luas_ha)), 1),
    [data.top10]
  );

  const maxFaskesKec = useMemo(
    () => Math.max(...data.rekapKecamatan.map((r) => r.jumlah_faskes), 1),
    [data.rekapKecamatan]
  );

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next: ActiveTab = activeTab === 'top10' ? 'kecamatan' : 'top10';
      setActiveTab(next);
      (next === 'top10' ? top10TabRef : kecamatanTabRef).current?.focus();
    }
  };

  const layerControls: {
    key: LayerKey;
    label: string;
    count: number;
    swatch: React.ReactNode;
  }[] = [
    {
      key: 'faskes',
      label: 'Fasilitas Kesehatan (Puskesmas)',
      count: data.faskes.features.length,
      swatch: (
        <span
          className="inline-block h-3 w-3 shrink-0 rounded-full border-2 border-white bg-[#e11d48] ring-1 ring-rose-200"
          aria-hidden="true"
        />
      ),
    },
    {
      key: 'jangkauan',
      label: 'Zona Jangkauan Radius 2 km',
      count: data.jangkauan.features.length,
      swatch: (
        <span
          className="inline-block h-3.5 w-3.5 shrink-0 rounded-sm border border-[#059669] bg-[#10b981]/30"
          aria-hidden="true"
        />
      ),
    },
    {
      key: 'blankspot',
      label: 'Wilayah Blank Spot (> 2 km)',
      count: data.blankspot.features.length,
      swatch: (
        <span
          className="inline-block h-3.5 w-3.5 shrink-0 rounded-sm border border-[#d97706] bg-[#f59e0b]/35"
          aria-hidden="true"
        />
      ),
    },
  ];

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-[1190] bg-slate-900/40 backdrop-blur-[1px] md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        aria-label="Panel kontrol dan analisis spasial"
        className={`fixed inset-y-0 left-0 z-[1200] flex h-dvh w-[min(88vw,360px)] shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-white shadow-xl transition-transform duration-300 md:static md:z-auto md:h-full md:w-[340px] md:translate-x-0 md:shadow-none lg:w-[380px] ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <header className="border-b border-slate-200 px-5 pt-5 pb-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-emerald-700 uppercase">
              <Activity className="h-3 w-3" aria-hidden="true" />
              SISTEM INFORMASI GEOGRAFIS
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenTutorial}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-emerald-600"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Panduan</span>
              </button>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Tutup panel"
                className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-slate-50 p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 md:hidden"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        <h1 className="mt-2.5 text-lg font-bold tracking-tight text-slate-900 leading-snug">
          Analisis Jangkauan Faskes Kabupaten Sidoarjo
        </h1>
        <p className="mt-1 text-xs font-medium text-slate-500">
          Andika Wahyu Wiratama (3125600012) • D4 Teknik Informatika
        </p>
      </header>

      <div className="space-y-5 p-5">
        <section aria-labelledby="search-heading" className="relative">
          <h2 id="search-heading" className="sr-only">
            Pencarian Wilayah dan Faskes
          </h2>
          <label htmlFor="spatial-search" className="sr-only">
            Cari nama desa, kelurahan, faskes, atau kecamatan
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="spatial-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filteredResults.length > 0) {
                  e.preventDefault();
                  const first = filteredResults[0];
                  onSelectFeature(first.id, first.category);
                  setQuery('');
                }
              }}
              placeholder="Cari desa/kelurahan, faskes, atau kecamatan..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-9 pl-9 text-xs text-slate-800 placeholder:text-slate-400 transition-colors focus:border-emerald-500 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/20"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Hapus pencarian"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-emerald-600"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {query.trim().length > 0 && (
            <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-sm">
              {filteredResults.length === 0 ? (
                <p className="px-3 py-3 text-center text-xs text-slate-500">
                  Tidak ada hasil untuk &ldquo;{query}&rdquo;
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {filteredResults.map((item) => {
                    const meta = CATEGORY_META[item.category];
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectFeature(item.id, item.category);
                            setQuery('');
                          }}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-800">
                              {item.namobj}
                            </p>
                            <p className="flex items-center gap-1 truncate text-[11px] text-slate-500">
                              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                              Kec. {item.wadmkc}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          <div className="mt-2.5 flex items-center gap-2">
            <label htmlFor="kecamatan-filter" className="sr-only">
              Filter berdasarkan kecamatan
            </label>
            <select
              id="kecamatan-filter"
              value={selectedKecamatan}
              onChange={(e) => onSelectKecamatan(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors focus:border-emerald-500 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/20"
            >
              <option value="">Semua Kecamatan ({kecamatanList.length})</option>
              {kecamatanList.map((kec) => (
                <option key={kec} value={kec}>
                  Kec. {kec}
                </option>
              ))}
            </select>
            {selectedKecamatan && (
              <button
                type="button"
                onClick={() => onSelectKecamatan('')}
                className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                Reset
              </button>
            )}
          </div>
        </section>

        <section aria-labelledby="kpi-heading">
          <h2 id="kpi-heading" className="sr-only">
            Ringkasan Indikator Utama
          </h2>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-500">Faskes</span>
                <Hospital className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                {kpiCounts.faskes}
                {!selectedKecamatan && simStats.simCount > 0 && (
                  <span className="ml-1 text-xs font-semibold text-indigo-600">
                    +{simStats.simCount}
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500">
                {selectedKecamatan
                  ? `Kec. ${selectedKecamatan}`
                  : simStats.simCount > 0
                    ? 'Termasuk simulasi'
                    : 'Total titik'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-500">Terjangkau</span>
                <CheckCircle2
                  className="h-3.5 w-3.5 text-emerald-600"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1.5 text-xl font-bold text-emerald-600 tabular-nums">
                {!selectedKecamatan && simStats.coveredBlankspotCount > 0
                  ? kpiCounts.jangkauan + simStats.coveredBlankspotCount
                  : kpiCounts.jangkauan}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500">
                {!selectedKecamatan && simStats.coveredBlankspotCount > 0
                  ? `+${simStats.coveredBlankspotCount} dari simulasi`
                  : 'Radius 2 km'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-500">Blank Spot</span>
                <AlertTriangle
                  className="h-3.5 w-3.5 text-amber-600"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1.5 text-xl font-bold text-amber-600 tabular-nums">
                {!selectedKecamatan && simStats.coveredBlankspotCount > 0
                  ? Math.max(
                      0,
                      kpiCounts.blankspot - simStats.coveredBlankspotCount
                    )
                  : kpiCounts.blankspot}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500">
                {!selectedKecamatan && simStats.coveredBlankspotCount > 0
                  ? `Sisa dari ${kpiCounts.blankspot} awal`
                  : '> 2 km'}
              </p>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="layers-heading"
          className="rounded-xl border border-slate-200 bg-white p-3.5"
        >
          <div className="mb-3 flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <h2
              id="layers-heading"
              className="text-xs font-semibold tracking-wide text-slate-700 uppercase"
            >
              Kontrol Layer Peta
            </h2>
          </div>

          <div className="space-y-2.5">
            {layerControls.map((layer) => {
              const checked = layers[layer.key];
              const inputId = `layer-toggle-${layer.key}`;
              return (
                <div
                  key={layer.key}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-slate-50"
                >
                  <label
                    htmlFor={inputId}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5"
                  >
                    {layer.swatch}
                    <span className="truncate text-xs font-medium text-slate-700">
                      {layer.label}
                    </span>
                    <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums">
                      {layer.count}
                    </span>
                  </label>
                  <button
                    id={inputId}
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={`Tampilkan ${layer.label}`}
                    onClick={() => onToggleLayer(layer.key)}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                      checked ? 'bg-emerald-600' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                        checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <section
          aria-labelledby="summary-heading"
          className="rounded-xl border border-slate-200 bg-white"
        >
          <h2 id="summary-heading" className="sr-only">
            Ringkasan Data Spasial
          </h2>
          <div
            role="tablist"
            aria-label="Ringkasan data spasial"
            className="grid grid-cols-2 border-b border-slate-200 bg-slate-50/70 p-1"
          >
            <button
              ref={top10TabRef}
              id="tab-top10"
              type="button"
              role="tab"
              aria-selected={activeTab === 'top10'}
              tabIndex={activeTab === 'top10' ? 0 : -1}
              onClick={() => setActiveTab('top10')}
              onKeyDown={handleTabKeyDown}
              className={`relative flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                activeTab === 'top10'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Trophy className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              <span>Top 10 Desa</span>
            </button>
            <button
              ref={kecamatanTabRef}
              id="tab-kecamatan"
              type="button"
              role="tab"
              aria-selected={activeTab === 'kecamatan'}
              tabIndex={activeTab === 'kecamatan' ? 0 : -1}
              onClick={() => setActiveTab('kecamatan')}
              onKeyDown={handleTabKeyDown}
              className={`relative flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                activeTab === 'kecamatan'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
              <span>Per Kecamatan</span>
            </button>
          </div>

          <div
            role="tabpanel"
            aria-labelledby="tab-top10"
            hidden={activeTab !== 'top10'}
            className="p-3.5"
          >
            <p className="mb-3 text-[11px] text-slate-500">
              Peringkat desa dengan luas wilayah terjangkau radius 2 km tertinggi.
            </p>
            <ol className="space-y-2.5">
              {data.top10.map((desa, idx) => {
                const pct = Math.min(
                  100,
                  Math.max(4, (Number(desa.luas_ha) / maxLuas) * 100)
                );
                const featureId = `jangkauan:${desa.namobj}:${desa.wadmkc}`;
                return (
                  <li key={`${desa.namobj}-${desa.wadmkc}`}>
                    <button
                      type="button"
                      onClick={() => onSelectFeature(featureId, 'jangkauan')}
                      className="group w-full rounded-lg p-1.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald-600"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-[11px] font-bold text-emerald-700 tabular-nums">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-800 group-hover:text-emerald-700">
                              {desa.namobj}
                            </p>
                            <p className="truncate text-[10px] text-slate-500">
                              Kec. {desa.wadmkc}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-semibold text-slate-700 tabular-nums">
                          {Number(desa.luas_ha).toLocaleString('id-ID', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}{' '}
                          <span className="text-[10px] font-normal text-slate-500">
                            ha
                          </span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          <div
            role="tabpanel"
            aria-labelledby="tab-kecamatan"
            hidden={activeTab !== 'kecamatan'}
            className="p-3.5"
          >
            <p className="mb-3 text-[11px] text-slate-500">
              Rekapitulasi jumlah fasilitas kesehatan per kecamatan.
            </p>
            <ul className="space-y-2">
              {data.rekapKecamatan.map((row) => {
                const pct = Math.min(
                  100,
                  Math.max(6, (row.jumlah_faskes / maxFaskesKec) * 100)
                );
                const isSelected = selectedKecamatan === row.kecamatan;
                return (
                  <li key={row.kecamatan}>
                    <button
                      type="button"
                      onClick={() =>
                        onSelectKecamatan(isSelected ? '' : row.kecamatan)
                      }
                      aria-pressed={isSelected}
                      className={`w-full rounded-lg p-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-rose-600 ${
                        isSelected
                          ? 'bg-rose-50 ring-1 ring-rose-200'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`truncate font-medium ${
                            isSelected ? 'text-rose-700 font-semibold' : 'text-slate-700'
                          }`}
                        >
                          {row.kecamatan}
                        </span>
                        <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                          {row.jumlah_faskes}{' '}
                          <span className="text-[10px] font-normal text-slate-500">
                            faskes
                          </span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-rose-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>
    </aside>
    </>
  );
}

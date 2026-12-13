'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import TutorialModal from '@/components/TutorialModal';
import type {
  BasemapId,
  LayerKey,
  LayerVisibility,
  SpatialApiResponse,
} from '@/types/spatial';

const MapCanvas = dynamic(() => import('@/components/MapCanvas'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-50">
      <div className="flex items-center gap-2.5 text-sm font-medium text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-600" aria-hidden="true" />
        <span>Menyiapkan kanvas peta...</span>
      </div>
    </div>
  ),
});

export default function WebGisDashboard() {
  const [data, setData] = useState<SpatialApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [basemap, setBasemap] = useState<BasemapId>('esri-gray');
  const [layers, setLayers] = useState<LayerVisibility>({
    faskes: true,
    jangkauan: true,
    blankspot: true,
  });
  const [selectedKecamatan, setSelectedKecamatan] = useState('');
  const [isTestingRadius, setIsTestingRadius] = useState(false);
  const [simStats, setSimStats] = useState({
    simCount: 0,
    coveredBlankspotCount: 0,
  });
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState<{
    id: string;
    nonce: number;
  } | null>(null);

  const fetchSpatial = useCallback(async (signal?: AbortSignal) => {
    const res = await fetch('/api/spatial', { cache: 'no-store', signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as SpatialApiResponse;
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const json = await fetchSpatial();
      setData(json);
    } catch (err) {
      setError(
        err instanceof Error
          ? `Gagal mengambil data spasial (${err.message})`
          : 'Gagal mengambil data spasial dari server'
      );
    } finally {
      setLoading(false);
    }
  }, [fetchSpatial]);

  useEffect(() => {
    const controller = new AbortController();
    fetchSpatial(controller.signal)
      .then((json) => {
        setData(json);
        setLoading(false);
        try {
          if (localStorage.getItem('webgis_sidoarjo_tutorial_seen') !== '1') {
            setTutorialOpen(true);
          }
        } catch {
          setTutorialOpen(true);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error
            ? `Gagal mengambil data spasial (${err.message})`
            : 'Gagal mengambil data spasial dari server'
        );
        setLoading(false);
      });
    return () => controller.abort();
  }, [fetchSpatial]);

  const handleToggleLayer = useCallback((key: LayerKey) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleSelectFeature = useCallback((id: string, category: LayerKey) => {
    setIsTestingRadius(false);
    setMobileSidebarOpen(false);
    setLayers((prev) => (prev[category] ? prev : { ...prev, [category]: true }));
    setSelectedTarget({ id, nonce: Date.now() });
  }, []);

  const handleSelectKecamatan = useCallback((kecamatan: string) => {
    setSelectedKecamatan(kecamatan);
    setMobileSidebarOpen(false);
  }, []);

  const handleCloseTutorial = useCallback((dontShowAgain: boolean) => {
    setTutorialOpen(false);
    if (dontShowAgain) {
      try {
        localStorage.setItem('webgis_sidoarjo_tutorial_seen', '1');
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white px-8 py-6 shadow-xs">
          <Loader2
            className="h-6 w-6 animate-spin text-emerald-600"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-slate-800">
            Memuat Data Spasial Sidoarjo...
          </p>
          <p className="text-xs text-slate-500">
            Menghubungkan ke PostgreSQL &amp; PostGIS
          </p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs">
          <AlertCircle
            className="mx-auto h-8 w-8 text-rose-600"
            aria-hidden="true"
          />
          <h1 className="mt-3 text-base font-bold text-slate-900">
            Koneksi Database Bermasalah
          </h1>
          <p className="mt-1.5 text-xs text-slate-600">
            {error ?? 'Data spasial tidak tersedia.'}
          </p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Muat Ulang
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-slate-50">
      <Sidebar
        data={data}
        layers={layers}
        onToggleLayer={handleToggleLayer}
        onSelectFeature={handleSelectFeature}
        selectedKecamatan={selectedKecamatan}
        onSelectKecamatan={handleSelectKecamatan}
        simStats={simStats}
        onOpenTutorial={() => {
          setMobileSidebarOpen(false);
          setTutorialOpen(true);
        }}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />
      <main className="relative h-full min-w-0 flex-1">
        <MapCanvas
          data={data}
          layers={layers}
          basemap={basemap}
          onBasemapChange={setBasemap}
          selectedTarget={selectedTarget}
          selectedKecamatan={selectedKecamatan}
          isTestingRadius={isTestingRadius}
          onToggleTestingRadius={() => setIsTestingRadius((prev) => !prev)}
          onSimStatsChange={setSimStats}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />
      </main>
      <TutorialModal open={tutorialOpen} onClose={handleCloseTutorial} />
    </div>
  );
}

'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  Crosshair,
  Info,
  Layers,
  Map as MapIcon,
  Maximize2,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BasemapId,
  BlankspotProperties,
  FaskesProperties,
  JangkauanProperties,
  LayerVisibility,
  SpatialApiResponse,
} from '@/types/spatial';

interface MapCanvasProps {
  data: SpatialApiResponse;
  layers: LayerVisibility;
  basemap: BasemapId;
  onBasemapChange: (basemap: BasemapId) => void;
  selectedTarget: { id: string; nonce: number } | null;
  selectedKecamatan: string;
  isTestingRadius: boolean;
  onToggleTestingRadius: () => void;
  onSimStatsChange: (stats: {
    simCount: number;
    coveredBlankspotCount: number;
  }) => void;
  onOpenMobileSidebar: () => void;
}

const BASEMAPS: Record<
  BasemapId,
  { label: string; url: string; attribution: string }
> = {
  'esri-gray': {
    label: 'Esri Light',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
  osm: {
    label: 'OpenStreetMap',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  'esri-street': {
    label: 'Esri Street',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
  'esri-sat': {
    label: 'Satelit',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatHa(value: number): string {
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatKm(value: number): string {
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isGeometryWithinRadius(
  geometry: GeoJSON.Geometry,
  origin: L.LatLng,
  radiusMeters: number
): boolean {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  const checkRing = (ring: number[][]) => {
    let hit = false;
    for (const [lng, lat] of ring) {
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      if (origin.distanceTo(L.latLng(lat, lng)) <= radiusMeters) {
        hit = true;
      }
    }
    return hit;
  };

  let vertexHit = false;
  if (geometry.type === 'Polygon') {
    vertexHit = geometry.coordinates.some(checkRing);
  } else if (geometry.type === 'MultiPolygon') {
    vertexHit = geometry.coordinates.some((poly) => poly.some(checkRing));
  }
  if (vertexHit) return true;

  if (Number.isFinite(minLat) && Number.isFinite(minLng)) {
    const bounds = L.latLngBounds([minLat, minLng], [maxLat, maxLng]);
    if (bounds.contains(origin)) return true;
    if (origin.distanceTo(bounds.getCenter()) <= radiusMeters) return true;
  }
  return false;
}

function buildPopupHtml(params: {
  title: string;
  kecamatan: string;
  statusLabel: string;
  badgeClasses: string;
  luasHa?: number;
  nearestFaskes?: { name: string; distanceKm: number } | null;
}): string {
  const luasRow =
    typeof params.luasHa === 'number'
      ? `<div class="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
          <span class="text-slate-500">Luas Terjangkau</span>
          <span class="font-semibold text-slate-800 tabular-nums">${formatHa(params.luasHa)} ha</span>
        </div>`
      : '';

  const nearestRow = params.nearestFaskes
    ? `<div class="mt-1.5 pt-1.5 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
        <span class="text-slate-500 shrink-0">Faskes Terdekat</span>
        <span class="font-semibold text-slate-800 text-right truncate">${escapeHtml(params.nearestFaskes.name)} (${formatKm(params.nearestFaskes.distanceKm)} km)</span>
      </div>`
    : '';

  return `
    <div class="p-3.5 bg-white text-slate-800">
      <div class="pr-5">
        <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${params.badgeClasses}">
          ${escapeHtml(params.statusLabel)}
        </span>
        <h3 class="mt-1.5 text-sm font-bold text-slate-900 leading-snug">
          ${escapeHtml(params.title)}
        </h3>
        <p class="mt-0.5 text-xs text-slate-500">
          Kec. ${escapeHtml(params.kecamatan)}
        </p>
      </div>
      ${luasRow}
      ${nearestRow}
    </div>
  `;
}

function buildSimulationPopupHtml(params: {
  simIndex: number;
  simId: number;
  lat: number;
  lng: number;
  blankSpotNames: string[];
  totalDesaCount: number;
  remainingBlankspot: number;
  totalBlankspot: number;
  nearestFaskes: { name: string; distanceKm: number } | null;
}): string {
  const nearestRow = params.nearestFaskes
    ? `<div class="flex items-center justify-between gap-3 text-xs">
        <span class="text-slate-500 shrink-0">Faskes Eksisting Terdekat</span>
        <span class="font-semibold text-slate-800 text-right truncate">${escapeHtml(params.nearestFaskes.name)} (${formatKm(params.nearestFaskes.distanceKm)} km)</span>
      </div>`
    : '';

  const previewNames = params.blankSpotNames.slice(0, 4);
  const extraCount = params.blankSpotNames.length - previewNames.length;
  const blankSpotListHtml =
    previewNames.length > 0
      ? `<p class="text-[11px] text-amber-700 bg-amber-50 border border-amber-200/80 rounded-md px-2 py-1 leading-snug">
          ${previewNames.map(escapeHtml).join(', ')}${extraCount > 0 ? `, +${extraCount} lainnya` : ''}
        </p>`
      : '';

  return `
    <div class="p-3.5 bg-white text-slate-800 min-w-[265px]">
      <div class="pr-5">
        <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
          Simulasi Puskesmas #${params.simIndex} (2 km)
        </span>
        <h3 class="mt-1.5 text-sm font-bold text-slate-900">
          Hasil Uji Jangkauan
        </h3>
        <p class="mt-0.5 text-[11px] text-slate-500 tabular-nums">
          Koordinat: ${params.lat.toFixed(5)}, ${params.lng.toFixed(5)}
        </p>
      </div>
      <div class="mt-2.5 pt-2 border-t border-slate-100 space-y-1.5">
        <div class="flex items-center justify-between text-xs">
          <span class="text-slate-500">Blank Spot Terbantu (Titik Ini)</span>
          <span class="font-bold text-emerald-600 tabular-nums">+${params.blankSpotNames.length} desa</span>
        </div>
        ${blankSpotListHtml}
        <div class="flex items-center justify-between text-xs">
          <span class="text-slate-500">Total Desa dalam Radius 2 km</span>
          <span class="font-bold text-indigo-600 tabular-nums">${params.totalDesaCount} desa</span>
        </div>
        <div class="flex items-center justify-between text-xs">
          <span class="text-slate-500">Sisa Blank Spot (Global)</span>
          <span class="font-bold text-amber-600 tabular-nums">${params.remainingBlankspot} / ${params.totalBlankspot} desa</span>
        </div>
        ${nearestRow}
      </div>
      <button
        type="button"
        data-remove-sim="${params.simId}"
        class="mt-3 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors cursor-pointer"
      >
        Hapus Titik Ini
      </button>
    </div>
  `;
}

export default function MapCanvas({
  data,
  layers,
  basemap,
  onBasemapChange,
  selectedTarget,
  selectedKecamatan,
  isTestingRadius,
  onToggleTestingRadius,
  onSimStatsChange,
  onOpenMobileSidebar,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const faskesGroupRef = useRef<L.GeoJSON<FaskesProperties> | null>(null);
  const jangkauanGroupRef = useRef<L.GeoJSON<JangkauanProperties> | null>(null);
  const blankspotGroupRef = useRef<L.GeoJSON<BlankspotProperties> | null>(null);
  const layerRegistryRef = useRef<Map<string, L.Layer>>(new Map());
  const fullBoundsRef = useRef<L.LatLngBounds | null>(null);
  const connectorLineRef = useRef<L.Polyline | null>(null);
  const simGroupRef = useRef<L.LayerGroup | null>(null);
  const simItemsRef = useRef<
    Map<number, { group: L.LayerGroup; popup: L.Popup; blankspotKeys: string[] }>
  >(new Map());
  const simCounterRef = useRef(0);
  const simPopupRef = useRef<L.Popup | null>(null);

  const [tileError, setTileError] = useState(false);
  const [simCount, setSimCount] = useState(0);
  const [coveredBlankspotCount, setCoveredBlankspotCount] = useState(0);
  const [mobileLegendOpen, setMobileLegendOpen] = useState(false);
  const isTestingRadiusRef = useRef(isTestingRadius);
  const totalBlankspotCount = data.blankspot.features.length;

  const syncSimStats = useMemo(() => {
    return () => {
      const union = new Set<string>();
      for (const item of simItemsRef.current.values()) {
        for (const k of item.blankspotKeys) {
          union.add(k);
        }
      }
      const nextSimCount = simItemsRef.current.size;
      const nextCovered = union.size;
      setSimCount(nextSimCount);
      setCoveredBlankspotCount(nextCovered);
      onSimStatsChange({
        simCount: nextSimCount,
        coveredBlankspotCount: nextCovered,
      });
      return nextCovered;
    };
  }, [onSimStatsChange]);

  const syncSimStatsRef = useRef(syncSimStats);
  useEffect(() => {
    syncSimStatsRef.current = syncSimStats;
  }, [syncSimStats]);

  const faskesPoints = useMemo(() => {
    return data.faskes.features
      .map((f) => {
        if (f.geometry.type !== 'Point') return null;
        const [lng, lat] = f.geometry.coordinates;
        return {
          name: f.properties.namobj,
          kecamatan: f.properties.wadmkc,
          lat,
          lng,
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);
  }, [data.faskes]);

  const findNearestFaskes = useMemo(() => {
    return (lat: number, lng: number) => {
      let best: {
        name: string;
        distanceKm: number;
        lat: number;
        lng: number;
      } | null = null;
      for (const pt of faskesPoints) {
        const dist = haversineKm(lat, lng, pt.lat, pt.lng);
        if (!best || dist < best.distanceKm) {
          best = { name: pt.name, distanceKm: dist, lat: pt.lat, lng: pt.lng };
        }
      }
      return best;
    };
  }, [faskesPoints]);

  useEffect(() => {
    isTestingRadiusRef.current = isTestingRadius;
    if (containerRef.current) {
      containerRef.current.classList.toggle('sim-crosshair', isTestingRadius);
    }
    if (isTestingRadius) {
      mapRef.current?.closePopup();
      blankspotGroupRef.current?.eachLayer((l) => l.closeTooltip());
      jangkauanGroupRef.current?.eachLayer((l) => l.closeTooltip());
      faskesGroupRef.current?.eachLayer((l) => l.closeTooltip());
      if (connectorLineRef.current && mapRef.current) {
        mapRef.current.removeLayer(connectorLineRef.current);
        connectorLineRef.current = null;
      }
    } else if (simGroupRef.current) {
      simGroupRef.current.clearLayers();
      simItemsRef.current.clear();
      simCounterRef.current = 0;
      simPopupRef.current = null;
      setSimCount(0);
      setCoveredBlankspotCount(0);
      onSimStatsChange({ simCount: 0, coveredBlankspotCount: 0 });
    }
  }, [isTestingRadius, onSimStatsChange]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [-7.4478, 112.7183],
      zoom: 11,
      zoomControl: true,
    });

    const simGroup = L.layerGroup().addTo(map);
    simGroupRef.current = simGroup;

    map.on('popupopen', (e) => {
      const isKnownSimPopup =
        e.popup === simPopupRef.current ||
        Array.from(simItemsRef.current.values()).some(
          (item) => item.popup === e.popup
        );
      if (isTestingRadiusRef.current && !isKnownSimPopup) {
        map.closePopup(e.popup);
        return;
      }
      const el = e.popup.getElement();
      const removeBtn = el?.querySelector<HTMLButtonElement>('[data-remove-sim]');
      if (removeBtn) {
        const simId = Number(removeBtn.dataset.removeSim);
        removeBtn.addEventListener(
          'click',
          () => {
            const entry = simItemsRef.current.get(simId);
            if (entry && simGroupRef.current) {
              simGroupRef.current.removeLayer(entry.group);
              simItemsRef.current.delete(simId);
              syncSimStatsRef.current();
            }
            if (simPopupRef.current === e.popup) {
              simPopupRef.current = null;
            }
            map.closePopup(e.popup);
          },
          { once: true }
        );
      }
    });

    map.on('popupclose', () => {
      if (connectorLineRef.current) {
        map.removeLayer(connectorLineRef.current);
        connectorLineRef.current = null;
      }
    });

    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      simGroupRef.current = null;
      simPopupRef.current = null;
      connectorLineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleMapClick = (e: L.LeafletMouseEvent) => {
      if (!isTestingRadiusRef.current || !simGroupRef.current) return;

      const clickLatLng = e.latlng;
      const { lat, lng } = clickLatLng;
      simCounterRef.current += 1;
      const simId = simCounterRef.current;
      const simIndex = simItemsRef.current.size + 1;

      const itemGroup = L.layerGroup().addTo(simGroupRef.current);

      const simCircle = L.circle(clickLatLng, {
        radius: 2000,
        color: '#4f46e5',
        weight: 2,
        dashArray: '6, 5',
        fillColor: '#6366f1',
        fillOpacity: 0.22,
        interactive: false,
      }).addTo(itemGroup);

      const simIcon = L.divIcon({
        className: 'sim-pin',
        iconSize: [26, 26],
        iconAnchor: [13, 13],
        html: `<div style="width:26px;height:26px;border-radius:9999px;background:#4f46e5;color:#fff;border:2.5px solid #fff;box-shadow:0 2px 6px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;">${simIndex}</div>`,
      });

      const simMarker = L.marker(clickLatLng, {
        icon: simIcon,
        zIndexOffset: 1000,
      }).addTo(itemGroup);

      simCircle.bringToFront();

      const bindRemoveAction = (popupInstance: L.Popup) => {
        const el = popupInstance.getElement();
        const removeBtn = el?.querySelector<HTMLButtonElement>('[data-remove-sim]');
        if (removeBtn) {
          removeBtn.addEventListener(
            'click',
            () => {
              simGroupRef.current?.removeLayer(itemGroup);
              simItemsRef.current.delete(simId);
              syncSimStats();
              if (simPopupRef.current === popupInstance) {
                simPopupRef.current = null;
              }
              map.closePopup(popupInstance);
            },
            { once: true }
          );
        }
      };

      const popup = L.popup({ className: 'gis-popup' })
        .setLatLng(clickLatLng)
        .setContent(
          `<div class="p-3.5 bg-white text-slate-800 min-w-[240px]">
            <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Simulasi Puskesmas #${simIndex} (2 km)
            </span>
            <p class="mt-2 text-xs text-slate-600">Menghitung cakupan desa PostGIS...</p>
          </div>`
        );

      simItemsRef.current.set(simId, {
        group: itemGroup,
        popup,
        blankspotKeys: [],
      });
      syncSimStats();
      simPopupRef.current = popup;
      popup.openOn(map);

      simMarker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        simPopupRef.current = popup;
        popup.openOn(map);
        bindRemoveAction(popup);
      });

      fetch(`/api/simulate?lat=${lat}&lng=${lng}&radius=2000`)
        .then(async (res) => {
          if (!res.ok) throw new Error('Simulasi gagal');
          return (await res.json()) as {
            blankspotNames: string[];
            blankspotKeys: string[];
            totalDesaCount: number;
            nearestFaskes: { name: string; distanceKm: number } | null;
          };
        })
        .then((sim) => {
          const entry = simItemsRef.current.get(simId);
          if (!isTestingRadiusRef.current || !entry) return;
          entry.blankspotKeys = sim.blankspotKeys;
          const coveredTotal = syncSimStats();
          popup.setContent(
            buildSimulationPopupHtml({
              simIndex,
              simId,
              lat,
              lng,
              blankSpotNames: sim.blankspotNames,
              totalDesaCount: sim.totalDesaCount,
              remainingBlankspot: Math.max(0, totalBlankspotCount - coveredTotal),
              totalBlankspot: totalBlankspotCount,
              nearestFaskes: sim.nearestFaskes,
            })
          );
          popup.update();
          bindRemoveAction(popup);
        })
        .catch(() => {
          const entry = simItemsRef.current.get(simId);
          if (!isTestingRadiusRef.current || !entry) return;
          const blankSpotKeys = new Set<string>();
          const blankSpotNames: string[] = [];
          const totalDesaKeys = new Set<string>();

          for (const feat of data.blankspot.features) {
            if (isGeometryWithinRadius(feat.geometry, clickLatLng, 2000)) {
              const k = `${feat.properties.namobj}:${feat.properties.wadmkc}`;
              if (!blankSpotKeys.has(k)) {
                blankSpotKeys.add(k);
                blankSpotNames.push(feat.properties.namobj);
              }
              totalDesaKeys.add(k);
            }
          }
          for (const feat of data.jangkauan.features) {
            if (isGeometryWithinRadius(feat.geometry, clickLatLng, 2000)) {
              const k = `${feat.properties.namobj}:${feat.properties.wadmkc}`;
              totalDesaKeys.add(k);
            }
          }
          entry.blankspotKeys = Array.from(blankSpotKeys);
          const coveredTotal = syncSimStats();
          const nearest = findNearestFaskes(lat, lng);
          popup.setContent(
            buildSimulationPopupHtml({
              simIndex,
              simId,
              lat,
              lng,
              blankSpotNames,
              totalDesaCount: totalDesaKeys.size,
              remainingBlankspot: Math.max(0, totalBlankspotCount - coveredTotal),
              totalBlankspot: totalBlankspotCount,
              nearestFaskes: nearest,
            })
          );
          popup.update();
          bindRemoveAction(popup);
        });
    };

    map.on('click', handleMapClick);
    return () => {
      map.off('click', handleMapClick);
    };
  }, [data, findNearestFaskes, syncSimStats, totalBlankspotCount]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    let errorCount = 0;
    const cfg = BASEMAPS[basemap];
    const layer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 19,
    });

    layer.on('tileload', () => {
      errorCount = 0;
      setTileError(false);
    });

    layer.on('tileerror', () => {
      errorCount += 1;
      if (errorCount >= 3) {
        setTileError(true);
      }
    });

    layer.addTo(map);
    layer.bringToBack();
    tileLayerRef.current = layer;
  }, [basemap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const registry = new Map<string, L.Layer>();

    if (blankspotGroupRef.current) map.removeLayer(blankspotGroupRef.current);
    if (jangkauanGroupRef.current) map.removeLayer(jangkauanGroupRef.current);
    if (faskesGroupRef.current) map.removeLayer(faskesGroupRef.current);

    const isKecMatched = (wadmkc: string) =>
      !selectedKecamatan || wadmkc.trim() === selectedKecamatan;

    const drawConnector = (center: L.LatLng) => {
      if (connectorLineRef.current) {
        map.removeLayer(connectorLineRef.current);
        connectorLineRef.current = null;
      }
      const nearest = findNearestFaskes(center.lat, center.lng);
      if (nearest) {
        connectorLineRef.current = L.polyline(
          [
            [center.lat, center.lng],
            [nearest.lat, nearest.lng],
          ],
          {
            color: '#e11d48',
            weight: 1.75,
            dashArray: '5, 5',
            interactive: false,
          }
        ).addTo(map);
      }
      return nearest;
    };

    const blankspotLayer = L.geoJSON<BlankspotProperties>(
      data.blankspot as unknown as GeoJSON.GeoJsonObject,
      {
        style: (feature) => {
          const matched = isKecMatched(feature?.properties.wadmkc ?? '');
          return {
            color: '#d97706',
            weight: matched ? 1.5 : 0.75,
            opacity: matched ? 0.9 : 0.25,
            fillColor: '#f59e0b',
            fillOpacity: matched ? 0.3 : 0.06,
          };
        },
        onEachFeature: (feature, layer) => {
          const { namobj, wadmkc } = feature.properties;
          const key = `blankspot:${namobj}:${wadmkc}`;
          registry.set(key, layer);

          layer.bindTooltip(
            `<div class="text-xs font-semibold text-slate-800">${escapeHtml(namobj)}</div><div class="text-[11px] text-slate-500">Kec. ${escapeHtml(wadmkc)} • Blank Spot</div>`,
            { sticky: true, direction: 'top', opacity: 0.95 }
          );

          const polygon = layer as L.Polygon;
          const center = polygon.getBounds().getCenter();
          const nearest = findNearestFaskes(center.lat, center.lng);

          layer.bindPopup(
            buildPopupHtml({
              title: namobj,
              kecamatan: wadmkc,
              statusLabel: 'Blank Spot',
              badgeClasses: 'bg-amber-50 text-amber-700 border border-amber-200',
              nearestFaskes: nearest,
            }),
            { className: 'gis-popup' }
          );

          layer.on({
            click: () => {
              if (!isTestingRadiusRef.current) {
                drawConnector(center);
              }
            },
            mouseover: (e) => {
              if (isTestingRadiusRef.current) {
                layer.closeTooltip();
                return;
              }
              const target = e.target as L.Path;
              target.setStyle({ weight: 2.5, fillOpacity: 0.45 });
            },
            mouseout: (e) => {
              blankspotLayer.resetStyle(e.target as L.Path);
            },
          });
        },
      }
    );

    const jangkauanLayer = L.geoJSON<JangkauanProperties>(
      data.jangkauan as unknown as GeoJSON.GeoJsonObject,
      {
        style: (feature) => {
          const matched = isKecMatched(feature?.properties.wadmkc ?? '');
          return {
            color: '#059669',
            weight: matched ? 1.25 : 0.75,
            opacity: matched ? 0.85 : 0.25,
            fillColor: '#10b981',
            fillOpacity: matched ? 0.25 : 0.06,
          };
        },
        onEachFeature: (feature, layer) => {
          const { namobj, wadmkc, luas_ha } = feature.properties;
          const key = `jangkauan:${namobj}:${wadmkc}`;
          registry.set(key, layer);

          layer.bindTooltip(
            `<div class="text-xs font-semibold text-slate-800">${escapeHtml(namobj)}</div><div class="text-[11px] text-slate-500">Kec. ${escapeHtml(wadmkc)} • ${formatHa(Number(luas_ha))} ha</div>`,
            { sticky: true, direction: 'top', opacity: 0.95 }
          );

          const polygon = layer as L.Polygon;
          const center = polygon.getBounds().getCenter();
          const nearest = findNearestFaskes(center.lat, center.lng);

          layer.bindPopup(
            buildPopupHtml({
              title: namobj,
              kecamatan: wadmkc,
              statusLabel: 'Terjangkau',
              badgeClasses:
                'bg-emerald-50 text-emerald-700 border border-emerald-200',
              luasHa: Number(luas_ha),
              nearestFaskes: nearest,
            }),
            { className: 'gis-popup' }
          );

          layer.on({
            click: () => {
              if (!isTestingRadiusRef.current) {
                drawConnector(center);
              }
            },
            mouseover: (e) => {
              if (isTestingRadiusRef.current) {
                layer.closeTooltip();
                return;
              }
              const target = e.target as L.Path;
              target.setStyle({ weight: 2.5, fillOpacity: 0.42 });
            },
            mouseout: (e) => {
              jangkauanLayer.resetStyle(e.target as L.Path);
            },
          });
        },
      }
    );

    const faskesLayer = L.geoJSON<FaskesProperties>(
      data.faskes as unknown as GeoJSON.GeoJsonObject,
      {
        pointToLayer: (feature, latlng) => {
          const matched = isKecMatched(feature.properties.wadmkc);
          return L.circleMarker(latlng, {
            radius: matched ? 6 : 4,
            fillColor: '#e11d48',
            color: '#ffffff',
            weight: matched ? 2 : 1,
            opacity: matched ? 1 : 0.35,
            fillOpacity: matched ? 0.95 : 0.3,
          });
        },
        onEachFeature: (feature, layer) => {
          const { namobj, wadmkc } = feature.properties;
          const key = `faskes:${namobj}:${wadmkc}`;
          registry.set(key, layer);

          layer.bindTooltip(
            `<div class="text-xs font-semibold text-slate-800">${escapeHtml(namobj)}</div><div class="text-[11px] text-slate-500">Kec. ${escapeHtml(wadmkc)}</div>`,
            { direction: 'top', offset: [0, -6], opacity: 0.95 }
          );

          layer.bindPopup(
            buildPopupHtml({
              title: namobj,
              kecamatan: wadmkc,
              statusLabel: 'Fasilitas Kesehatan',
              badgeClasses: 'bg-rose-50 text-rose-700 border border-rose-200',
            }),
            { className: 'gis-popup' }
          );

          layer.on({
            mouseover: (e) => {
              if (isTestingRadiusRef.current) {
                layer.closeTooltip();
                return;
              }
              const target = e.target as L.CircleMarker;
              target.setRadius(8);
            },
            mouseout: (e) => {
              const target = e.target as L.CircleMarker;
              target.setRadius(isKecMatched(wadmkc) ? 6 : 4);
            },
          });
        },
      }
    );

    blankspotGroupRef.current = blankspotLayer;
    jangkauanGroupRef.current = jangkauanLayer;
    faskesGroupRef.current = faskesLayer;
    layerRegistryRef.current = registry;

    if (layers.blankspot) blankspotLayer.addTo(map);
    if (layers.jangkauan) jangkauanLayer.addTo(map);
    if (layers.faskes) faskesLayer.addTo(map);

    const allBounds = L.latLngBounds([]);
    if (data.jangkauan.features.length > 0) {
      allBounds.extend(jangkauanLayer.getBounds());
    }
    if (data.blankspot.features.length > 0) {
      allBounds.extend(blankspotLayer.getBounds());
    }
    if (allBounds.isValid()) {
      fullBoundsRef.current = allBounds;
    }

    if (selectedKecamatan) {
      const kecBounds = L.latLngBounds([]);
      jangkauanLayer.eachLayer((lyr) => {
        const feat = (
          lyr as L.GeoJSON & { feature?: { properties: JangkauanProperties } }
        ).feature;
        if (feat?.properties.wadmkc === selectedKecamatan && 'getBounds' in lyr) {
          kecBounds.extend((lyr as L.Polygon).getBounds());
        }
      });
      blankspotLayer.eachLayer((lyr) => {
        const feat = (
          lyr as L.GeoJSON & { feature?: { properties: BlankspotProperties } }
        ).feature;
        if (feat?.properties.wadmkc === selectedKecamatan && 'getBounds' in lyr) {
          kecBounds.extend((lyr as L.Polygon).getBounds());
        }
      });
      if (kecBounds.isValid()) {
        map.flyToBounds(kecBounds, {
          padding: [36, 36],
          maxZoom: 14,
          duration: 0.8,
        });
      }
    } else if (allBounds.isValid()) {
      map.flyToBounds(allBounds, { padding: [24, 24], duration: 0.7 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, selectedKecamatan, findNearestFaskes]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const sync = (group: L.GeoJSON | null, visible: boolean) => {
      if (!group) return;
      const has = map.hasLayer(group);
      if (visible && !has) {
        group.addTo(map);
      } else if (!visible && has) {
        map.removeLayer(group);
      }
    };

    sync(blankspotGroupRef.current, layers.blankspot);
    sync(jangkauanGroupRef.current, layers.jangkauan);
    sync(faskesGroupRef.current, layers.faskes);

    if (
      layers.faskes &&
      faskesGroupRef.current &&
      map.hasLayer(faskesGroupRef.current)
    ) {
      faskesGroupRef.current.bringToFront();
    }
  }, [layers]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedTarget) return;

    const targetLayer = layerRegistryRef.current.get(selectedTarget.id);
    if (!targetLayer) return;

    if (targetLayer instanceof L.CircleMarker) {
      map.flyTo(targetLayer.getLatLng(), 14, { duration: 0.9 });
      setTimeout(() => targetLayer.openPopup(), 350);
    } else if (
      'getBounds' in targetLayer &&
      typeof targetLayer.getBounds === 'function'
    ) {
      const bounds = targetLayer.getBounds();
      if (bounds.isValid()) {
        map.flyToBounds(bounds, {
          padding: [48, 48],
          maxZoom: 14,
          duration: 0.9,
        });
        setTimeout(() => targetLayer.openPopup(), 350);
      }
    }
  }, [selectedTarget]);

  const handleResetView = () => {
    const map = mapRef.current;
    if (!map || !fullBoundsRef.current?.isValid()) return;
    map.flyToBounds(fullBoundsRef.current, { padding: [24, 24], duration: 0.7 });
  };

  const handleClearAllSims = () => {
    simGroupRef.current?.clearLayers();
    simItemsRef.current.clear();
    simCounterRef.current = 0;
    simPopupRef.current = null;
    syncSimStats();
    mapRef.current?.closePopup();
  };

  const remainingBlankspotCount = Math.max(
    0,
    totalBlankspotCount - coveredBlankspotCount
  );

  const hasActiveLegend = layers.faskes || layers.jangkauan || layers.blankspot;

  return (
    <div className="relative h-full w-full">
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="Peta interaktif Kabupaten Sidoarjo"
      />

      <button
        type="button"
        onClick={onOpenMobileSidebar}
        aria-label="Buka panel kontrol dan statistik"
        className="absolute top-3 left-3 z-[1000] inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3 py-2 text-xs font-semibold text-slate-800 shadow-sm backdrop-blur-md transition-colors hover:bg-white md:hidden"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
        <span>Panel</span>
      </button>

      <div
        className="no-scrollbar absolute top-3 right-3 z-[1000] flex max-w-[calc(100vw-116px)] items-center gap-1 overflow-x-auto rounded-full border border-slate-200 bg-white/90 p-1 shadow-sm backdrop-blur-md sm:top-4 sm:right-4 md:max-w-none"
        role="group"
        aria-label="Pilih peta dasar"
      >
        <span className="flex shrink-0 items-center gap-1.5 pl-2 pr-1 text-xs font-medium text-slate-500">
          <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden lg:inline">Basemap</span>
        </span>
        {(Object.keys(BASEMAPS) as BasemapId[]).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTileError(false);
              onBasemapChange(id);
            }}
            aria-pressed={basemap === id}
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 sm:px-3 sm:py-1.5 sm:text-xs ${
              basemap === id
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {BASEMAPS[id].label}
          </button>
        ))}
      </div>

      {isTestingRadius && (
        <div
          role="status"
          className="absolute top-14 left-1/2 z-[1000] flex w-[calc(100%-24px)] -translate-x-1/2 flex-col gap-1 rounded-xl border border-indigo-200 bg-indigo-50/95 px-3.5 py-2 text-[11px] text-indigo-900 shadow-sm backdrop-blur-md sm:top-16 sm:w-[min(92%,580px)] sm:px-4 sm:py-2.5 sm:text-xs"
        >
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
            <span className="leading-snug">
              <strong className="font-semibold">Mode Simulasi Aktif:</strong> Klik
              lokasi mana saja di peta (misalnya area oranye Blank Spot) untuk
              mensimulasikan jangkauan Puskesmas baru radius 2 km.
            </span>
          </div>
          {simCount > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-indigo-200/70 pt-1.5 text-[11px] font-medium tabular-nums">
              <span className="text-indigo-700">
                Titik Simulasi: <strong>{simCount}</strong>
              </span>
              <span className="text-emerald-700">
                Blank Spot Terbantu: <strong>+{coveredBlankspotCount} desa</strong>
              </span>
              <span className="text-amber-700">
                Sisa Belum Terjangkau:{' '}
                <strong>
                  {remainingBlankspotCount} / {totalBlankspotCount} desa
                </strong>
              </span>
            </div>
          )}
        </div>
      )}

      {tileError && (
        <div
          role="status"
          className="absolute top-28 right-3 z-[1000] flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/95 px-3.5 py-2 text-xs text-amber-800 shadow-sm backdrop-blur-md sm:top-16 sm:right-4"
        >
          <AlertTriangle
            className="h-4 w-4 shrink-0 text-amber-600"
            aria-hidden="true"
          />
          <span>Tile basemap gagal dimuat.</span>
          <button
            type="button"
            onClick={() => {
              setTileError(false);
              onBasemapChange(basemap === 'esri-gray' ? 'osm' : 'esri-gray');
            }}
            className="rounded-md bg-amber-600 px-2 py-1 font-semibold text-white hover:bg-amber-700"
          >
            Ganti Basemap
          </button>
        </div>
      )}

      <div className="absolute bottom-6 left-3 z-[1000] flex max-w-[calc(100vw-130px)] flex-wrap items-center gap-1.5 sm:bottom-7 sm:left-4 sm:max-w-none sm:gap-2">
        <button
          type="button"
          onClick={handleResetView}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 shadow-sm backdrop-blur-md transition-colors hover:bg-white hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 sm:px-3.5 sm:py-2 sm:text-xs"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Zoom Sidoarjo</span>
        </button>

        <button
          type="button"
          onClick={onToggleTestingRadius}
          aria-pressed={isTestingRadius}
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold shadow-sm backdrop-blur-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 sm:px-3.5 sm:py-2 sm:text-xs ${
            isTestingRadius
              ? 'border-indigo-600 bg-indigo-600 text-white'
              : 'border-slate-200 bg-white/90 text-slate-700 hover:bg-white hover:text-slate-900'
          }`}
        >
          <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isTestingRadius ? 'Simulasi Aktif' : 'Uji Radius 2 km'}</span>
        </button>

        {isTestingRadius && simCount > 0 && (
          <button
            type="button"
            onClick={handleClearAllSims}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white/95 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 shadow-sm backdrop-blur-md transition-colors hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 sm:px-3.5 sm:py-2 sm:text-xs"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hapus ({simCount})</span>
          </button>
        )}
      </div>

      {hasActiveLegend && (
        <>
          <button
            type="button"
            onClick={() => setMobileLegendOpen((prev) => !prev)}
            aria-expanded={mobileLegendOpen}
            className="absolute right-3 bottom-6 z-[1000] inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-slate-700 shadow-sm backdrop-blur-md sm:hidden"
          >
            <Layers className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>Legenda</span>
          </button>

          <aside
            aria-label="Legenda peta"
            className={`${
              mobileLegendOpen ? 'block' : 'hidden'
            } sm:block absolute right-3 bottom-16 z-[1000] w-56 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur-md sm:right-4 sm:bottom-7 sm:w-60 sm:bg-white/90 sm:p-3.5`}
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-700 uppercase">
                <Layers className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Legenda Layer</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileLegendOpen(false)}
                aria-label="Tutup legenda"
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 sm:hidden"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <ul className="space-y-2 text-xs text-slate-700">
              {layers.faskes && (
                <li className="flex items-center gap-2.5">
                  <span
                    className="inline-block h-3 w-3 shrink-0 rounded-full border-2 border-white bg-[#e11d48] shadow-xs ring-1 ring-rose-200"
                    aria-hidden="true"
                  />
                  <span>Fasilitas Kesehatan (Puskesmas)</span>
                </li>
              )}
              {layers.jangkauan && (
                <li className="flex items-center gap-2.5">
                  <span
                    className="inline-block h-3.5 w-3.5 shrink-0 rounded-sm border border-[#059669] bg-[#10b981]/30"
                    aria-hidden="true"
                  />
                  <span>Zona Jangkauan Radius 2 km</span>
                </li>
              )}
              {layers.blankspot && (
                <li className="flex items-center gap-2.5">
                  <span
                    className="inline-block h-3.5 w-3.5 shrink-0 rounded-sm border border-[#d97706] bg-[#f59e0b]/35"
                    aria-hidden="true"
                  />
                  <span>Wilayah Blank Spot (&gt; 2 km)</span>
                </li>
              )}
            </ul>
          </aside>
        </>
      )}
    </div>
  );
}

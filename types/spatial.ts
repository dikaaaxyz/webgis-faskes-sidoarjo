export interface FaskesProperties {
  namobj: string;
  wadmkc: string;
}

export interface JangkauanProperties {
  namobj: string;
  wadmkc: string;
  luas_ha: number;
}

export interface BlankspotProperties {
  namobj: string;
  wadmkc: string;
}

export interface GeoJsonFeature<P> {
  type: 'Feature';
  geometry: GeoJSON.Geometry;
  properties: P;
}

export interface GeoJsonFeatureCollection<P> {
  type: 'FeatureCollection';
  features: GeoJsonFeature<P>[];
}

export interface Top10Desa {
  namobj: string;
  wadmkc: string;
  luas_ha: number;
}

export interface RekapKecamatan {
  kecamatan: string;
  jumlah_faskes: number;
}

export interface SpatialApiResponse {
  faskes: GeoJsonFeatureCollection<FaskesProperties>;
  jangkauan: GeoJsonFeatureCollection<JangkauanProperties>;
  blankspot: GeoJsonFeatureCollection<BlankspotProperties>;
  top10: Top10Desa[];
  rekapKecamatan: RekapKecamatan[];
}

export type LayerKey = 'faskes' | 'jangkauan' | 'blankspot';

export type LayerVisibility = Record<LayerKey, boolean>;

export type BasemapId = 'esri-gray' | 'osm' | 'esri-street' | 'esri-sat';

export interface SearchableFeature {
  id: string;
  category: LayerKey;
  namobj: string;
  wadmkc: string;
  luas_ha?: number;
}

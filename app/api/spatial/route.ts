import { NextResponse } from "next/server";
import { Pool } from "pg";

const globalForPg = globalThis as unknown as { pgPool?: Pool };

const pool =
  globalForPg.pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: {
      rejectUnauthorized: false,
    },
    options: "-c search_path=public,extensions",
  });

if (process.env.NODE_ENV !== "production") {
  globalForPg.pgPool = pool;
}

export async function GET() {
  try {
    const [faskesRes, jangkauanRes, blankspotRes, top10Res, rekapRes] =
      await Promise.all([
        pool.query(`
          SELECT json_build_object(
            'type', 'FeatureCollection',
            'features', COALESCE(json_agg(json_build_object(
              'type', 'Feature',
              'geometry', ST_AsGeoJSON(ST_Transform(geom, 4326))::json,
              'properties', json_build_object(
                'namobj', namobj,
                'wadmkc', wadmkc
              )
            )), '[]'::json)
          ) AS geojson
          FROM faskes_sidoarjo;
        `),
        pool.query(`
          SELECT json_build_object(
            'type', 'FeatureCollection',
            'features', COALESCE(json_agg(json_build_object(
              'type', 'Feature',
              'geometry', ST_AsGeoJSON(ST_Transform(geom, 4326))::json,
              'properties', json_build_object(
                'namobj', namobj,
                'wadmkc', wadmkc,
                'luas_ha', ROUND(luas_ha::numeric, 2)
              )
            )), '[]'::json)
          ) AS geojson
          FROM desa_terjangkau_2km;
        `),
        pool.query(`
          SELECT json_build_object(
            'type', 'FeatureCollection',
            'features', COALESCE(json_agg(json_build_object(
              'type', 'Feature',
              'geometry', ST_AsGeoJSON(ST_Transform(d.geom, 4326))::json,
              'properties', json_build_object(
                'namobj', d.namobj,
                'wadmkc', d.wadmkc
              )
            )), '[]'::json)
          ) AS geojson
          FROM batas_desa_sidoarjo d
          LEFT JOIN desa_terjangkau_2km t
            ON d.namobj = t.namobj AND d.wadmkc = t.wadmkc
          WHERE t.namobj IS NULL;
        `),
        pool.query(`
          SELECT namobj, wadmkc, ROUND(luas_ha::numeric, 2)::float AS luas_ha
          FROM desa_terjangkau_2km
          ORDER BY luas_ha DESC
          LIMIT 10;
        `),
        pool.query(`
          SELECT wadmkc AS kecamatan, COUNT(*)::int AS jumlah_faskes
          FROM faskes_sidoarjo
          WHERE wadmkc IS NOT NULL AND TRIM(wadmkc) <> ''
          GROUP BY wadmkc
          ORDER BY jumlah_faskes DESC, wadmkc ASC;
        `),
      ]);

    return NextResponse.json({
      faskes: faskesRes.rows[0]?.geojson ?? {
        type: "FeatureCollection",
        features: [],
      },
      jangkauan: jangkauanRes.rows[0]?.geojson ?? {
        type: "FeatureCollection",
        features: [],
      },
      blankspot: blankspotRes.rows[0]?.geojson ?? {
        type: "FeatureCollection",
        features: [],
      },
      top10: top10Res.rows,
      rekapKecamatan: rekapRes.rows,
    });
  } catch (error) {
    console.error("Spatial API error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data spasial dari database" },
      { status: 500 },
    );
  }
}

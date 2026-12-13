import { NextRequest, NextResponse } from "next/server";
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

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const radius = Number(searchParams.get("radius") ?? "2000");

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    !Number.isFinite(radius) ||
    radius <= 0
  ) {
    return NextResponse.json(
      { error: "Parameter koordinat tidak valid" },
      { status: 400 },
    );
  }

  try {
    const [blankspotRes, totalDesaRes, nearestFaskesRes] = await Promise.all([
      pool.query(
        `
        SELECT DISTINCT d.namobj, d.wadmkc
        FROM batas_desa_sidoarjo d
        LEFT JOIN desa_terjangkau_2km t
          ON d.namobj = t.namobj AND d.wadmkc = t.wadmkc
        WHERE t.namobj IS NULL
          AND ST_DWithin(
            ST_Transform(d.geom, 4326)::geography,
            ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
            $3
          )
        ORDER BY d.namobj ASC;
        `,
        [lng, lat, radius],
      ),
      pool.query(
        `
        SELECT DISTINCT namobj, wadmkc
        FROM batas_desa_sidoarjo
        WHERE ST_DWithin(
          ST_Transform(geom, 4326)::geography,
          ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
          $3
        )
        ORDER BY namobj ASC;
        `,
        [lng, lat, radius],
      ),
      pool.query(
        `
        SELECT
          namobj,
          wadmkc,
          ROUND((ST_Distance(
            ST_Transform(geom, 4326)::geography,
            ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
          ) / 1000.0)::numeric, 2)::float AS distance_km
        FROM faskes_sidoarjo
        ORDER BY ST_Transform(geom, 4326)::geography <-> ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
        LIMIT 1;
        `,
        [lng, lat],
      ),
    ]);

    return NextResponse.json({
      blankspotCount: blankspotRes.rows.length,
      blankspotNames: blankspotRes.rows.map((r) => String(r.namobj)),
      blankspotKeys: blankspotRes.rows.map(
        (r) => `${String(r.namobj)}:${String(r.wadmkc)}`,
      ),
      totalDesaCount: totalDesaRes.rows.length,
      nearestFaskes: nearestFaskesRes.rows[0]
        ? {
            name: String(nearestFaskesRes.rows[0].namobj),
            kecamatan: String(nearestFaskesRes.rows[0].wadmkc),
            distanceKm: Number(nearestFaskesRes.rows[0].distance_km),
          }
        : null,
    });
  } catch (error) {
    console.error("Simulate API error:", error);
    return NextResponse.json(
      { error: "Gagal menghitung simulasi jangkauan" },
      { status: 500 },
    );
  }
}

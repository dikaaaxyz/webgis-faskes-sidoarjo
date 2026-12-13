# WebGIS Analisis Jangkauan Faskes Kabupaten Sidoarjo

Aplikasi Sistem Informasi Geografis (WebGIS) interaktif untuk menganalisis jangkauan layanan fasilitas kesehatan (Puskesmas) dengan radius 2 km serta mengidentifikasi wilayah *blank spot* di Kabupaten Sidoarjo.

**Identitas Pembuat:**
- **Nama:** Andika Wahyu Wiratama
- **NRP:** 3125600012
- **Program Studi:** D4 Teknik Informatika

---

## 1. Teknologi yang Digunakan

- **Framework:** Next.js 16 (App Router) & React 19
- **Bahasa:** TypeScript
- **Styling & Ikon:** Tailwind CSS v4 & Lucide React (`lucide-react`)
- **Peta Interaktif:** Leaflet (`leaflet`)
- **Database Spasial:** PostgreSQL + PostGIS (`sig_sidoarjo_uas`) via `pg`

---

## 2. Arsitektur & Struktur File

```text
webgis-faskes-sidoarjo/
├── .env.local                     # Konfigurasi koneksi PostgreSQL (DATABASE_URL)
├── app/
│   ├── api/
│   │   ├── spatial/route.ts       # Endpoint GET data GeoJSON, Top 10, & rekap kecamatan
│   │   └── simulate/route.ts      # Endpoint GET simulasi buffer radius 2 km berbasis PostGIS
│   ├── globals.css                # Styling global, popup Leaflet, & mode crosshair simulasi
│   ├── layout.tsx                 # Konfigurasi font Plus Jakarta Sans & metadata halaman
│   └── page.tsx                   # Halaman utama aplikasi
├── components/
│   ├── WebGisDashboard.tsx        # Komponen utama pengelola state dashboard & peta
│   ├── Sidebar.tsx                # Panel kiri: pencarian, filter, KPI, kontrol layer, & tab
│   ├── MapCanvas.tsx              # Kanvas peta Leaflet, basemap, legenda, & simulasi multi-titik
│   └── TutorialModal.tsx          # Modal panduan interaktif step-by-step saat awal dibuka
└── types/
    └── spatial.ts                 # Definisi tipe TypeScript untuk GeoJSON & data statistik
```

---

## 3. Sumber Data & Endpoint Backend

### A. `GET /api/spatial` (`app/api/spatial/route.ts`)
Mengambil seluruh data spasial dan statistik dari database `sig_sidoarjo_uas` dalam satu permintaan paralel, dengan transformasi koordinat otomatis ke WGS 84 (`ST_Transform(geom, 4326)`):

1. **Layer `faskes` (`faskes_sidoarjo`):** 68 titik lokasi fasilitas kesehatan (`namobj`, `wadmkc`).
2. **Layer `jangkauan` (`desa_terjangkau_2km`):** 358 poligon wilayah desa/kelurahan yang masuk dalam radius jangkauan 2 km beserta luas cakupan (`luas_ha`).
3. **Layer `blankspot` (`batas_desa_sidoarjo` LEFT JOIN `desa_terjangkau_2km`):** 49 poligon wilayah yang belum terjangkau layanan faskes dalam radius 2 km (`> 2 km`).
4. **Top 10 Desa Terjangkau (`top10`):** 10 desa dengan nilai `luas_ha` tertinggi.
5. **Rekapitulasi per Kecamatan (`rekapKecamatan`):** Jumlah fasilitas kesehatan per kecamatan (`17` kecamatan yang memiliki titik faskes).

### B. `GET /api/simulate` (`app/api/simulate/route.ts`)
Menerima parameter `lat`, `lng`, dan `radius` (default `2000` meter) untuk menghitung secara presisi menggunakan `ST_DWithin` dan `ST_Distance` pada tipe `geography`:
- Daftar desa *blank spot* unik (`DISTINCT`) yang masuk dalam radius simulasi.
- Total desa unik dalam radius simulasi.
- Faskes eksisting terdekat beserta jaraknya (`km`).

---

## 4. Fitur Utama Aplikasi

1. **Dashboard KPI Real-Time**
   - Menampilkan total **Faskes** (`68`), **Wilayah Terjangkau 2 km** (`358`), dan **Wilayah Blank Spot** (`49`).
   - Angka KPI otomatis menyesuaikan ketika filter kecamatan dipilih atau saat simulasi **Uji Radius 2 km** aktif (menampilkan penambahan jangkauan dan **sisa desa belum terjangkau**).

2. **Pencarian Cepat & Filter Kecamatan**
   - Kolom pencarian desa/kelurahan, faskes, atau kecamatan (tekan `Enter` atau klik hasil untuk `flyTo`/`flyToBounds` dan membuka popup detail).
   - Dropdown filter kecamatan untuk menyorot wilayah kecamatan tertentu di peta.

3. **Kontrol Layer & 4 Pilihan Basemap**
   - Toggle aktif/nonaktif untuk layer *Fasilitas Kesehatan (Puskesmas)*, *Zona Jangkauan Radius 2 km*, dan *Wilayah Blank Spot (> 2 km)* lengkap dengan legenda dinamis.
   - Pilihan peta dasar bebas API key: **Esri Light** (default), **OpenStreetMap**, **Esri Street**, dan **Satelit (Esri)**.

4. **Inspeksi Wilayah & Faskes Terdekat**
   - Efek hover highlight dan tooltip pada poligon serta titik faskes.
   - Popup detail menampilkan nama desa/faskes, kecamatan, status (*Terjangkau* / *Blank Spot* / *Fasilitas Kesehatan*), luas terjangkau (`ha`), serta estimasi jarak dan garis hubung ke faskes terdekat.

5. **Simulasi Interaktif "Uji Radius 2 km" (Multi-Titik)**
   - Mendukung penempatan lebih dari satu titik simulasi Puskesmas baru secara bersamaan (`Simulasi Puskesmas #1`, `#2`, dst.).
   - Pin simulasi bernomor dapat diklik kembali untuk melihat detail cakupan atau dihapus satu per satu (**Hapus Titik Ini**), maupun dibersihkan sekaligus (**Hapus Semua**).

6. **Panduan Interaktif Step-by-Step**
   - Modal tutorial 4 langkah dengan ilustrasi animasi otomatis muncul pada kunjungan pertama dan dapat dibuka ulang kapan saja melalui tombol **Panduan**.

7. **Desain Responsif Mobile, Tablet, & Desktop**
   - **Mobile (`< 768px`):** Peta tampil layar penuh (`100dvh`) dengan sidebar berbentuk *slide-over drawer* yang dapat dibuka/tutup lewat tombol **Panel**, basemap switcher *scrollable* horizontal agar tidak menabrak kontrol zoom, legenda dapat dilipat (*collapsible*), serta `ResizeObserver` untuk menyesuaikan ukuran peta saat rotasi layar.
   - **Tablet & Desktop (`≥ 768px`):** Tata letak berdampingan (*side-by-side*) antara panel sidebar dan kanvas peta utama.

---

## 5. Cara Menjalankan Aplikasi

1. Pastikan PostgreSQL + PostGIS berjalan dengan database `sig_sidoarjo_uas`.
2. Konfigurasi `.env.local`:
   ```env
   DATABASE_URL=postgresql://postgres:root@localhost:5432/sig_sidoarjo_uas
   ```
3. Instal dependensi dan jalankan server pengembangan:
   ```bash
   npm install
   npm run dev
   ```
4. Buka `http://localhost:3000` di browser.

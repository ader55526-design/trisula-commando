# PRODUCT REQUIREMENT DOCUMENT (PRD)
## TRISULA COMMANDO — Sistem Absensi Selfie, Geofencing & Monitoring Karyawan Tactical

================================================================================
STATUS PRD: TERAPKAN (IMPLEMENTED)
ENGINE: ZettBOT Core v4.1 (by Zettbos)
TANGGAL: 15 November 2026
WORKSPACE: c:\Users\User\.gemini\antigravity-ide\presensiku
================================================================================

## ==============================================================================
## ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)
## ==============================================================================

### 1. Nama Projek & Problem Statement
- **Nama Aplikasi:** TRISULA COMMANDO
- **Problem Statement:**
  Banyak perusahaan dan unit operasional/keamanan menghadapi kendala dalam pencatatan kehadiran yang akurat, rawan titip absen, keterbatasan izin akses kamera pada browser webview HP (karena blokir izin sandbox browser), serta absensi di luar pos/lokasi tugas tanpa keterangan jelas. Selain itu, manajemen membutuhkan dashboard pemantauan langsung (*cockpit monitoring*) harian dan rekap bulanan otomatis yang mudah diakses di laptop maupun HP dengan visualisasi bertema taktis (*Tactical Sci-Fi HUD*) yang profesional dan modern.
- **Solusi TRISULA COMMANDO:**
  Aplikasi Web Absensi & Monitoring terintegrasi Google Apps Script + Google Sheets & Google Drive (100% gratis, tanpa biaya hosting server), dilengkapi verifikasi selfie kamera native HP (anti-blokir browser), deteksi geolokasi interaktif berbasis Leaflet.js dengan batas radius dinamis, manajemen 3 shift kerja ketat tanpa toleransi keterlambatan, pengajuan izin/sakit/cuti bersurat bukti, persetujuan satu pintu oleh Admin, grafik tren kehadiran, dan ekspor laporan instan ke PDF/Spreadsheet.

---

### 2. Peran Pengguna (User Roles) & Hak Akses
1. **Admin / Komandan / HRD:**
   - Login menggunakan User ID & Password/PIN khusus.
   - Hak Akses Penuh:
     * Dashboard Hari Ini: ringkasan hadir, terlambat, belum absen, izin/sakit, alpha + daftar nama personel.
     * Monitoring & Filter: filter tanggal, divisi, status kehadiran, dan pencarian nama.
     * Konfigurasi Lokasi & Geofence: peta interaktif Leaflet.js untuk geser pin koordinat kantor/pos dan setel radius aman (meter).
     * Konfigurasi Jam Shift: setel jam masuk/pulang Shift 1 (06:30–14:30), Shift 2 (14:30–22:30), Shift 3 (22:30–06:30).
     * Approval Izin/Sakit/Cuti: tinjau lampiran foto/surat dan persetujuan 1 klik (Disetujui / Ditolak).
     * Manajemen Karyawan: tambah personel baru, nonaktifkan akun, reset password/PIN.
     * Rekap & Laporan: grafik tren kehadiran/keterlambatan, rekap bulanan otomatis, ekspor ke format PDF siap cetak dan Google Sheets/CSV.
2. **Karyawan / Personel Lapangan:**
   - Login menggunakan ID Karyawan & Password/PIN pribadi.
   - Absensi Masuk & Pulang Harian:
     * Pilih Shift kerja (Shift 1 / 2 / 3).
     * Ambil foto selfie via aplikasi kamera HP native (anti-blokir browser). Foto otomatis diunggah ke Google Drive dan link publik tersimpan di database.
     * Deteksi koordinat GPS otomatis dengan validasi radius Leaflet.js. Jika berada di luar radius lokasi resmi, formulir mewajibkan pengisian alasan dinas luar/pos darurat.
     * Jika absen masuk melebihi batas jam shift (misal lewat 06:30), formulir mewajibkan pengisian alasan keterlambatan.
     * Jika absen pulang dilakukan sebelum jam shift berakhir, sistem otomatis mencatat status "Pulang Cepat".
     * Proteksi 1x Absen Masuk dan 1x Absen Pulang per hari per karyawan (mencegah absen ganda).
   - Form Pengajuan Izin/Sakit/Cuti:
     * Unggah lampiran foto surat dokter/bukti izin langsung ke Google Drive.
     * Tersedia tombol cepat WhatsApp ("Kirim Bukti ke WA Admin") via tautan `wa.me` langsung dari aplikasi.
   - Riwayat Presensi Pribadi: melihat rekap kehadiran, status jam masuk/pulang, dan status approval izin masing-masing.

---

### 3. Arsitektur & Lingkungan Kerja
- **Platform:** Google Apps Script (GAS) Web App + Google Sheets (Database) + Google Drive (File Storage Foto Selfie & Lampiran).
- **Frontend Framework / Styling:**
  * HTML5, Vanilla JavaScript Modern (ES6+), CSS3 kustom dengan estetika **Dark Sci-Fi Tactical Commando HUD** (warna dasar hitam pekat `#0a0b0e`, aksen merah neon/crimson `#ff2a44` & `#dc2626`, panel card cyberpunk bertingkat, tipografi tajam, dan ikon vektor SVG elegan tanpa emoji berlebihan).
  * Peta Interaktif: **Leaflet.js** + OpenStreetMap tiles dengan kustom marker tactical.
  * Visualisasi Data / Chart: **Chart.js** (Line Chart tren kehadiran & keterlambatan, Donut Chart proporsi status kehadiran).
- **Backend Architecture:**
  * Struktur Berkas Standar Google Apps Script:
    1. `code.gs`: Controller API backend (`doGet`, routing, validasi shift, upload file base64 ke Google Drive, otentikasi login, CRUD karyawan, approval izin, rekap data).
    2. `setup.gs`: Database auto-provisioning dan safe migration (membuat tab-tab spreadsheet tanpa underscore, kolom terstandarisasi, indeks stabil, dan data akun Admin inisial).
    3. `index.html`: Antarmuka responsif Mobile-First untuk Personel & Cockpit Dashboard Widescreen untuk Admin Monitoring.
- **Karakteristik Kinerja:**
  * Client-side In-Memory Caching untuk perpindahan tab/menu super cepat (0 detik).
  * Optimistic UI & Auto Cache Invalidation saat submit presensi atau approval.
  * `SpreadsheetApp.flush()` di backend untuk sinkronisasi instan ke Google Sheets.
  * Pembacaan data menggunakan `getDisplayValues()` untuk mengeliminasi distorsi timezone (WIB GMT+7).

---

### 4. Alur Kerja Aplikasi (User Flow)

#### A. Alur Login & Otentikasi:
1. Pengguna membuka Web App -> Disajikan layar login Tactical HUD "TRISULA COMMANDO".
2. Masukkan ID Karyawan/Admin dan Password/PIN.
3. Backend memverifikasi data di sheet `DataKaryawan`.
4. Jika role `Admin`, dialihkan ke **Cockpit Command Center (Dashboard Monitoring)**.
5. Jika role `Karyawan`, dialihkan ke **Personal Commando Portal (Layar Presensi & Izin)**.

#### B. Alur Presensi Masuk (Selfie + Geolokasi + Shift):
1. Karyawan memilih jenis aksi: "Absen Masuk".
2. Karyawan memilih Shift (Shift 1: 06:30–14:30, Shift 2: 14:30–22:30, Shift 3: 22:30–06:30).
3. Browser meminta akses GPS HP -> Menghitung jarak (Haversine) ke koordinat kantor/pos.
4. Jika jarak > radius kantor, muncul peringatan "DI LUAR RADIUS RESMI" dan wajib mengisi kolom alasan.
5. Sistem mengecek jam saat ini terhadap jam shift: jika lewat dari jam mulai shift (misal 06:31 pada Shift 1), otomatis status "Terlambat" dan wajib mengisi kolom alasan keterlambatan. Jika tepat waktu, status "Tepat Waktu".
6. Karyawan menekan tombol "Ambil Foto Selfie" -> Membuka kamera depan native ponsel via `<input type="file" accept="image/*" capture="user">`.
7. Foto dikompresi ringan di browser (base64) dan dikirim ke backend GAS.
8. Backend menyimpan foto ke folder Google Drive "TRISULA_COMMANDO_UPLOADS", mengeset hak akses file viewable, mencatat baris baru ke sheet `LogPresensi`, memanggil `SpreadsheetApp.flush()`, lalu mengembalikan notifikasi sukses beserta link foto.

#### C. Alur Presensi Pulang:
1. Karyawan memilih jenis aksi: "Absen Pulang".
2. Sistem mengecek apakah sudah ada riwayat absen masuk hari ini (jika belum, ditolak dengan pesan "Anda belum absen masuk hari ini").
3. Sistem mengecek apakah sudah pernah absen pulang hari ini (jika sudah, ditolak: "Absen pulang hari ini sudah tercatat").
4. Sistem memverifikasi jam pulang terhadap jam akhir shift. Jika pulang sebelum jam shift (misal sebelum 14:30 pada Shift 1), otomatis status "Pulang Cepat".
5. Ambil foto selfie verifikasi -> Unggah ke Drive -> Perbarui baris presensi hari ini di sheet `LogPresensi`.

#### D. Alur Pengajuan Izin / Sakit / Cuti:
1. Karyawan membuka tab "Pengajuan Izin/Cuti".
2. Memilih tipe: Izin, Sakit, atau Cuti.
3. Mengisi tanggal mulai, tanggal selesai, dan keterangan keperluan.
4. Mengunggah lampiran foto/dokumen (surat dokter / surat tugas) via kamera/galeri.
5. Submit form -> Data tersimpan di sheet `PengajuanIzin` dengan status default `Menunggu Persetujuan`.
6. Tersedia tombol pintas WhatsApp yang otomatis menyusun pesan teks: *"Lapor Komandan, saya [Nama] mengajukan [Izin/Sakit/Cuti] tanggal [...] dengan alasan [...]. Mohon persetujuan."* yang langsung membuka obrolan ke nomor WA Admin.

#### E. Alur Monitoring & Approval Admin:
1. Admin memantau KPI harian: Personel Hadir, Terlambat, Belum Absen, Izin/Sakit, dan Alpha.
2. Terdapat tab "Persetujuan Izin": Admin melihat daftar pengajuan tertunda, klik thumbnail lampiran surat untuk melihat bukti di modal pop-up, lalu menekan tombol **"Setujui"** atau **"Tolak"** dengan 1 klik.
3. Terdapat tab "Peta Lokasi": Admin dapat melihat titik kantor, menggeser pin koordinat Leaflet.js, dan mengubah radius batas presensi secara real-time.
4. Terdapat tab "Rekap & Laporan": Tabel rekapitulasi kehadiran dengan filter multi-kriteria (Rentang Tanggal, Divisi, Personel, Status), tombol Ekspor PDF Berkop Resmi, dan tombol Ekspor Spreadsheet (CSV/Sheet).

---

### 5. Desain Basis Data (Google Sheets Tanpa Underscore)

#### Tab 1: `DataKaryawan`
Menyimpan master data pengguna/personel dan kredensial login.
- Indeks Kolom:
  * Col 0 (`ID`): ID Personel / NIK (contoh: `TC-001`, `TC-002`, `ADM-001`).
  * Col 1 (`Nama`): Nama Lengkap Personel.
  * Col 2 (`Password`): Password/PIN login terenkripsi atau string aman.
  * Col 3 (`Divisi`): Divisi / Kesatuan (contoh: `Pengamanan`, `Operasional`, `Patroli`, `Logistik`, `Admin`).
  * Col 4 (`Jabatan`): Jabatan Personel (contoh: `Komandan Regu`, `Anggota`, `Supervisor`, `Admin`).
  * Col 5 (`NoWhatsApp`): Nomor WhatsApp aktif untuk notifikasi.
  * Col 6 (`Role`): Peran sistem (`Admin` atau `Karyawan`).
  * Col 7 (`Status`): Status keaktifan (`Aktif` atau `Nonaktif`).
  * Col 8 (`CreatedAt`): Waktu pendaftaran akun (`yyyy-MM-dd HH:mm:ss`).

#### Tab 2: `LogPresensi`
Menyimpan rekaman transaksi absensi harian (1 baris per orang per tanggal).
- Indeks Kolom:
  * Col 0 (`LogID`): Nomor transaksi unik (`LOG-YYYYMMDD-XXX`).
  * Col 1 (`Tanggal`): Tanggal presensi (`yyyy-MM-dd`).
  * Col 2 (`KaryawanID`): ID Personel.
  * Col 3 (`Nama`): Nama Personel.
  * Col 4 (`Divisi`): Divisi Personel.
  * Col 5 (`Shift`): Shift terpilih (`Shift 1`, `Shift 2`, `Shift 3`).
  * Col 6 (`JamMasuk`): Waktu absen masuk (`HH:mm:ss`).
  * Col 7 (`FotoMasuk`): URL Google Drive foto selfie masuk.
  * Col 8 (`LokasiMasuk`): Koordinat GPS masuk (`latitude, longitude`).
  * Col 9 (`JarakMasuk`): Jarak dalam meter dari pusat kantor/pos.
  * Col 10 (`StatusMasuk`): `Tepat Waktu` atau `Terlambat`.
  * Col 11 (`AlasanTerlambat`): Alasan jika jam masuk terlambat.
  * Col 12 (`AlasanLuarRadiusMasuk`): Alasan jika absen di luar radius resmi.
  * Col 13 (`JamPulang`): Waktu absen pulang (`HH:mm:ss`).
  * Col 14 (`FotoPulang`): URL Google Drive foto selfie pulang.
  * Col 15 (`LokasiPulang`): Koordinat GPS pulang (`latitude, longitude`).
  * Col 16 (`JarakPulang`): Jarak dalam meter saat pulang.
  * Col 17 (`StatusPulang`): `Selesai Shift` atau `Pulang Cepat`.
  * Col 18 (`AlasanPulangCepat`): Keterangan jika pulang mendahului jadwal shift.
  * Col 19 (`TotalJamKerja`): Durasi jam kerja riil (`Xj Ym`).
  * Col 20 (`StatusApprovalPulang`): Status persetujuan pengawas untuk kepulangan darurat/cepat (`Otomatis Sah`, `Menunggu Persetujuan Pengawas`, `Disetujui`, `Ditolak`).
  * Col 21 (`CatatanPengawasPulang`): Catatan putusan pengawas.
  * Col 22 (`DisetujuiPulangOleh`): Nama pengawas/admin pemutus.
  * Col 23 (`WaktuApprovalPulang`): Timestamp keputusan pengawas.

#### Tab 3: `PengajuanIzin`
Menyimpan berkas permohonan izin, sakit, dan cuti.
- Indeks Kolom:
  * Col 0 (`IzinID`): Kode transaksi unik (`IZN-YYYYMM-XXX`).
  * Col 1 (`TanggalPengajuan`): Waktu pengajuan (`yyyy-MM-dd HH:mm:ss`).
  * Col 2 (`KaryawanID`): ID Personel pemohon.
  * Col 3 (`Nama`): Nama Personel.
  * Col 4 (`Divisi`): Divisi Personel.
  * Col 5 (`JenisIzin`): `Izin`, `Sakit`, atau `Cuti`.
  * Col 6 (`TanggalMulai`): Tanggal awal izin (`yyyy-MM-dd`).
  * Col 7 (`TanggalSelesai`): Tanggal akhir izin (`yyyy-MM-dd`).
  * Col 8 (`JumlahHari`): Durasi dalam hari.
  * Col 9 (`Keterangan`): Rincian keperluan/alasan.
  * Col 10 (`LampiranURL`): URL file surat/bukti di Google Drive.
  * Col 11 (`StatusApproval`): `Menunggu Persetujuan`, `Disetujui`, atau `Ditolak`.
  * Col 12 (`CatatanAdmin`): Catatan dari Admin saat approval.
  * Col 13 (`ApprovedAt`): Waktu persetujuan (`yyyy-MM-dd HH:mm:ss`).

#### Tab 4: `PengaturanSistem`
Menyimpan konfigurasi parameter operasional (dapat diubah Admin kapan saja).
- Kolom: `Kunci` (Key) dan `Nilai` (Value).
- Data Pengaturan:
  * `NamaPerusahaan`: "TRISULA COMMANDO TACTICAL FORCE"
  * `LokasiKantorLat`: -6.200000 (dapat digeser Admin via map)
  * `LokasiKantorLng`: 106.816666
  * `RadiusMeter`: 100
  * `Shift1Mulai`: "06:30" | `Shift1Selesai`: "14:30"
  * `Shift2Mulai`: "14:30" | `Shift2Selesai`: "22:30"
  * `Shift3Mulai`: "22:30" | `Shift3Selesai`: "06:30"
  * `ShiftSekwanMulai`: "07:30" | `ShiftSekwanSelesai`: "16:30"
  * `StandarKerjaLapanganMenit`: `480` (8 jam, dapat diubah Admin)
  * `StandarKerjaSekwanMenit`: `540` (9 jam termasuk istirahat, dapat diubah Admin)
  * `IstirahatMenit`: `60` (waktu istirahat standar, dapat diubah Admin)
  * `NomorWAAdmin`: "6281234567890" (untuk direct WhatsApp link)
  * `DriveFolderID`: ID Folder Google Drive tempat foto tersimpan (disinkronkan dengan `PropertiesService`).

---

### 6. Aturan Validasi & Logika Khusus

1. **Selfie Native Camera Anti-Iframe Block:**
   - Menggunakan tag `<input type="file" accept="image/*" capture="user">` yang langsung memicu aplikasi kamera native smartphone, mem-bypass limitasi blokir sensor browser sandbox Google Apps Script.
2. **Multi-Shift Berurutan (Maksimal 2 Sesi Presensi per Hari):**
   - Satu akun personel diizinkan mengambil hingga maksimal 2 sesi presensi (2 shift / 2x masuk dan 2x pulang) per hari kalender.
   - Sesi 1: Absen Masuk 1 -> Bekerja -> Absen Pulang 1.
   - Sesi 2: Setelah Pulang 1 selesai, tombol terbuka kembali untuk Absen Masuk 2 (Shift Lanjutan) -> Bekerja -> Absen Pulang 2.
   - Validasi: Dilarang Absen Masuk Sesi 2 jika Sesi 1 belum Absen Pulang. Upaya Masuk ke-3 otomatis ditolak sistem (kuota 2 shift habis).
3. **Kalkulasi Shift, Masuk Lebih Awal Bebas & Pulang Sesuai Jam Resmi Shift (v2.6):**
   - **Absen Masuk Bebas Lebih Awal (Unlimited Early Check-In):** Di semua shift, personel bebas melakukan absen masuk kapan saja sebelum jam mulai resmi tanpa batasan jam datang. Kedatangan lebih awal (contoh: Shift 1 jadwal 06:30 datang jam 05:30) tetap berstatus sah dan **"Tepat Waktu"**. Kotak input alasan keterlambatan otomatis disembunyikan/dikosongkan dan backend menolak menyimpan teks alasan jika statusnya tepat waktu.
   - **Keterlambatan Masuk (0-Tolerance):** Status dinyatakan **"Terlambat"** jika waktu absen masuk melewati jam mulai resmi shift:
     * Shift 1: Masuk `> 06:30` -> Terlambat, wajib mengisi alasan.
     * Shift 2: Masuk `> 14:30` -> Terlambat, wajib mengisi alasan.
     * Shift 3: Masuk `> 22:30` -> Terlambat, wajib mengisi alasan.
     * Shift Sekwan: Masuk `> 07:30` -> Terlambat, wajib mengisi alasan.
   - **Absen Pulang Wajib Mengikuti Jam Selesai Resmi Shift Masing-Masing:** Sekalipun personel datang lebih awal, waktu kepulangan tetap wajib menunggu hingga mencapai atau melewati jam selesai resmi shift masing-masing:
     * Shift 1: Wajib pulang `>= 14:30 WIB` (jika pulang 13:30 tetap dihitung Pulang Cepat meski sudah bertugas 8 jam dari 05:30).
     * Shift 2: Wajib pulang `>= 22:30 WIB`.
     * Shift 3: Wajib pulang `>= 06:30 WIB` (lintas hari berikutnya).
     * Shift Sekwan: Wajib pulang `>= 16:30 WIB`.
     Jika pulang sebelum jam selesai resmi shift, status tercatat **"Pulang Cepat (kurang Xj Ym)"** dan wajib mengisi alasan kepulangan lebih awal. Jika telah mencapai/melewati jam selesai resmi shift, status tercatat **"Selesai Shift"** dan alasan pulang cepat otomatis dikosongkan.
   - **Proteksi Durasi Kerja Minimal (< 60 menit):** Durasi kerja riil di bawah 60 menit tetap divonis **"Tidak Valid (Xm)"** dengan label merah peringatan untuk mencegah manipulasi absen masuk-pulang kilat.
   - **Sanitasi Alasan Hantu (Ghost Text Prevention):** Nilai `alasanTerlambat`, `alasanLuarRadius`, dan `alasanPulangCepat` hanya dikirim dan disimpan jika blok peringatan masing-masing sedang aktif. Tabel log Admin menyaring indikator peringatan telat (`row.statusMasuk === 'Terlambat'`) sehingga log data seperti Suparman yang masuk tepat waktu tampil bersih tanpa label telat hantu.
4. **Geofencing Leaflet.js & Formula Haversine:**
   - Jarak dihitung menggunakan formula Haversine antara koordinat perangkat dan koordinat kantor di sheet `PengaturanSistem`.
   - Jika `jarak > RadiusMeter`, kolom alasan luar lokasi wajib diisi sebelum tombol submit dapat ditekan.
5. **Kunci Penomoran Sekuensial (LockService GAS):**
   - Penomoran `LOG-YYYYMMDD-XXX` dan `IZN-YYYYMM-XXX` menggunakan `LockService.getScriptLock()` untuk menjamin ketiadaan tabrakan data saat banyak personel absen serentak pada pergantian shift.
6. **WhatsApp Instant Dispatch Link:**
   - Membuat tautan format `https://wa.me/{nomorAdmin}?text={encodedText}` dengan pesan otomatis berisi nama, jenis izin, tanggal, dan alasan.

---

### 7. Rencana Antarmuka Pengguna (UI/UX)
- **Tema Visual:** Tactical Cockpit / Dark Sci-Fi HUD (latar gelap `#0b0e14`, kartu berbayang merah `#161922` dengan border aksen `#ff2a44` tipis, indikator status glowing LED, tipografi monospaced/sans-serif modern).
- **Halaman Utama Karyawan (Mobile-First View):**
  * Kartu Profil Personel & Status Shift Hari Ini.
  * Jam Digital Realtime & Status GPS (Indikator Akurasi & Jarak ke Markas).
  * Panel Tombol Aksi: "Absen Masuk" dan "Absen Pulang" dengan pratinjau kamera selfie.
  * Tab "Pengajuan Izin/Sakit/Cuti" dengan form upload surat dan tombol WhatsApp.
  * Tab "Riwayat Saya" (daftar riwayat 30 hari terakhir dengan filter status).
- **Halaman Utama Admin (Cockpit Monitoring Widescreen):**
  * Baris Kartu Metrik Ringkasan Hari Ini: Total Personel, Hadir Tepat Waktu, Terlambat, Izin/Sakit, Belum Hadir / Alpha.
  * Grafik Interaktif: Tren Kehadiran Mingguan & Komparasi Keterlambatan (Chart.js).
  * Modul Peta Interaktif Leaflet.js: visualisasi titik markas/pos, lingkaran radius jangkauan, dan drag-and-drop pin untuk ubah lokasi kantor.
  * Modul Approval Izin Cepat: tabel permohonan izin dengan tombol preview surat dan tombol 1-klik "Setujui" / "Tolak".
  * Modul Manajemen Personel: tabel daftar anggota, tombol tambah personel baru, reset password, dan status akun.
  * Modul Rekap & Filter Data: tabel presensi lengkap dengan filter Tanggal, Divisi, Personel, Status, tombol Cetak PDF Berkop, dan Ekspor CSV/Sheet.

---

### 8. Kriteria Pengujian Sistem (Acceptance Criteria)
1. [ ] Akun Admin dan Karyawan dapat login dengan sukses dan diarahkan ke antarmuka yang sesuai.
2. [ ] Karyawan dapat mengambil foto selfie via kamera native HP dan foto sukses terupload ke Google Drive serta linknya tersimpan di database.
3. [ ] Karyawan yang absen di luar radius Leaflet.js diwajibkan mengisi alasan sebelum bisa submit.
4. [ ] Karyawan yang absen lewat dari jam shift otomatis berstatus "Terlambat", menit keterlambatan tercatat, dan wajib mengisi alasan.
5. [ ] Sistem menolak absensi masuk kedua kali atau absensi pulang ganda pada hari yang sama.
6. [ ] Admin dapat mengubah titik lokasi kantor dan radius meter pada peta Leaflet.js dan koordinat baru tersimpan ke database.
7. [ ] Pengajuan izin/sakit/cuti tersimpan lengkap beserta lampiran surat, tombol WhatsApp dapat diklik, dan Admin dapat menyetujui/menolak dengan 1 klik.
8. [ ] Dashboard Admin menampilkan statistik real-time hadir, terlambat, izin, dan alpha dengan akurat.
9. [ ] Rekap bulanan dapat difilter dan diekspor ke PDF siap cetak serta file spreadsheet CSV.

---

## ==============================================================================
## ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)
## ==============================================================================

- **Status Arsitektur Aktif:** Next.js 16.5 (App Router, Turbopack, Vercel Serverless Region `sin1`) + Neon PostgreSQL (`sin1` Singapore) + Drizzle ORM + Base64 Lazy Media Endpoint (`/api/media`). Arsip GAS v2.9 tersimpan di `gas-backup/`.
- **Nama Tabel Database Aktif (PostgreSQL):**
  1. `data_karyawan`
  2. `log_presensi`
  3. `pengajuan_izin`
  4. `pengaduan_disiplin`
  5. `pengaturan_sistem`
  6. `session_tokens`
- **Konfigurasi Shift Berjalan:**
  * Shift 1: 06:30 - 14:30 WIB
  * Shift 2: 14:30 - 22:30 WIB
  * Shift 3: 22:30 - 06:30 WIB (Lintas Hari)
  * Shift Sekwan: 07:30 - 16:30 WIB (Khusus Divisi Sekwan / Staf Kantor)
  * Kuota Shift Harian: Maksimal 2 sesi presensi (2 shift / 2x in-out) per personel per hari.
  * Operasional Presensi: 24 Jam 7 Hari seminggu (24/7 non-stop).
  * Toleransi Keterlambatan: 0 Menit (Ketat, lewat 1 menit wajib alasan).
- **Log Pembaruan Resmi:**
  * 15/11/2026: Inisialisasi spesifikasi PRD v1.0 TRISULA COMMANDO dengan tema Dark Sci-Fi Tactical HUD, approval satu pintu oleh Admin, integrasi kamera selfie native HP, geofence Leaflet.js, tombol cepat WhatsApp, dan ekspor PDF/Sheet.
  * 15/11/2026: Eksekusi kode selesai 100%. Terbuat berkas pondasi: setup.gs, code.gs, dan index.html. Sistem siap diuji coba dan dideploy.
  * 15/11/2026: Rilis v1.1 — Penambahan jadwal kerja khusus Sekwan (07:30 - 16:30 WIB) dan Modul Monitoring & Pengaduan Kedisiplinan Personel (tab database PengaduanDisiplin).
  * 15/11/2026: Rilis v1.2 — Pemasangan Logo Insignia Trisula Resmi di navbar & login, penambahan tombol upload selfie dari galeri/file penyimpanan, dan pembaharuan format URL Google Drive direct CDN (https://lh3.googleusercontent.com/d/{FILE_ID}) anti-gambar rusak.
  * 19/11/2026: Rilis v1.3 — Peta Bebas API Key (OpenStreetMap + Esri Citra Satelit), Tombol GPS Instan Markas Admin, Pencarian Geocoding Alamat Nominatim, Tombol Cepat Radius (50m - 1km), Tombol Kalibrasi GPS Personel, dan Background Taktis Kustom Halaman Login.
  * 22/11/2026: Rilis v1.4 — Kolom Tanggal pada Tabel Log Monitoring Presensi, Multi-Shift (1 nama bisa in-out maks 2x / 2 shift per hari), Operasional Presensi 24/7 Tanpa Henti, dan Komponen Interactive Calendar Grid 1 Bulan (7 kolom Min-Sab, tombol Prev/Next, tombol Hari Ini, highlight tanggal aktif & dot indikator kehadiran).
  * 22/11/2026: Rilis v1.5 — Hotfix Login Robustness & Error Shield: Proteksi baris kosong di sheet DataKaryawan, penanganan status aktif fleksibel/case-insensitive, login multi-identitas (ID/NIK, Nama Lengkap, No WhatsApp), normalisasi Role Admin, dan proteksi anti-freeze antarmuka.
  * 22/11/2026: Rilis v1.6 — Login Diagnostik & UX Upgrade: Banner peringatan inline merah di dalam kartu login (pesan error langsung terlihat tanpa scroll), tombol intip password (ikon mata toggle), diagnostik cerdas server yang menampilkan daftar ID terdaftar jika ID tidak ditemukan, toleransi PIN kosong di spreadsheet, dan penyesuaian tombol uji coba akun riil instansi.
  * 25/11/2026: Rilis v1.7 — Fix Foto Selfie & Optimasi Kecepatan Server: Kompresi foto selfie otomatis via Canvas API (maks 800px, JPEG quality 0.6, ukuran hemat ~50-120KB) agar lolos batas ukuran payload GAS, validasi base64 di uploadBase64ToDrive() dengan logging diagnostik, serta optimasi hitungTrenKehadiran() dari 7x full-loop menjadi single-pass (1x loop) untuk mempercepat loading dashboard Admin secara signifikan.
  * 26/11/2026: Rilis v1.8 — Arsitektur Penyimpanan Foto Google Drive & Database Google Sheet: Isolasi exception sharing publik di uploadBase64ToDrive() agar kegagalan setSharing domain Google Workspace tidak menggagalkan penyimpanan berkas; otomatisasi folder TRISULA_COMMANDO_UPLOADS dan pencatatan DriveFolderID & DriveFolderURL ke sheet PengaturanSistem; menu otomatis Google Sheet onOpen() '⚡ TRISULA COMMANDO' -> '📁 Siapkan / Hubungkan Folder Foto Drive'; pembaruan URL preview Google Drive thumbnail (sz=w1000); modal preview dilengkapi tombol 'BUKA DI GOOGLE DRIVE' dan fallback error handling; penambahan tombol foto Masuk & Pulang di dashboard log presensi.
  * 26/11/2026: Rilis v1.9 — Tactical Hero Section Apel Kesatuan: Implementasi tata letak Split-Grid pada layar login (#viewLogin) dengan integrasi foto apel/briefing personel satuan pengamanan terpadu dalam bingkai tactical HUD, floating badge 'UNIT KESIAPSIAGAAN OPERASIONAL', judul kesatuan berbayang merah neon, dan chips kapabilitas (Multi-Shift 24 Jam, Geofencing Satelit, Biometrik Selfie), serta responsivitas adaptif layar ponsel.
  * 27/11/2026: Rilis v2.0 — Benteng Anti-Kecurangan & Penegakan Minimal 8 Jam Kerja: Deteksi dan vonis otomatis kepulangan prematur/manipulasi; durasi < 60 menit dicap 'Tidak Valid (Xm)' dengan badge merah kecurangan; durasi < 480 menit (< 8 jam kerja atau < 540 menit untuk Sekwan) dicap 'Pulang Cepat (Xj Ym)' dan wajib mengisi alasan kepulangan lebih awal; hapus pengecualian Shift 3 yang keliru; pembaharuan perhitungan keterlambatan dan durasi lintas hari (overnight); pembenahan kolom STATUS tabel log monitoring Admin (menampilkan status ganda Masuk & Pulang serta durasi riil); penambahan badge peringatan dini durasi kerja di layar personel; auto-select shift berdasarkan jam berjalan; serta penguncian shift pulang sesuai shift masuk pada sesi aktif.
  * 27/11/2026: Rilis v2.1 — Arsitektur Penyimpanan Terstruktur Google Drive (5 Sub-Folder Otomatis): Fungsi baru siapkanStrukturFolderDrive() di setup.gs membuat 5 sub-folder secara otomatis (FotoPresensiMasuk, FotoPresensiPulang, SuratIzin, BuktiDisiplin, Arsip) di dalam folder utama TRISULA_COMMANDO_UPLOADS; ID masing-masing sub-folder dicatat ke tab PengaturanSistem (kunci: FolderMasukID, FolderPulangID, FolderSuratID, FolderDisiplinID, FolderArsipID); uploadBase64ToDrive() diperbarui dengan parameter jenisBerkas sehingga setiap foto/dokumen diarahkan ke sub-folder yang tepat secara otomatis; sistem fallback berlapis (sub-folder → folder utama → pencarian nama → auto-setup baru → My Drive Root) menjamin upload tidak pernah gagal; menu Google Sheet '📁 Siapkan / Hubungkan Folder Foto Drive' kini menampilkan seluruh ID sub-folder pada dialog konfirmasi; Safe Migration mendeteksi kunci sub-folder yang hilang dan menginisialisasi ulang secara otomatis saat inisialisasiSistemTrisula() dipanggil.
  * 27/11/2026: Rilis v2.2 — Perbaikan Geofencing GPS & Parser Desimal Presisi: Mengeliminasi pemotongan desimal koordinat akibat locale koma spreadsheet Indonesia (-6,358299 terpotong jadi -6 yang memicu jarak palsu 41 km); sanitasi koma ke titik baku pada getPengaturanObj(), apiUpdateLokasiKantor(), apiSubmitPresensi(), dan hitungJarakKeKantor(); penyimpanan teks format '@' pada cell koordinat di PengaturanSistem; pembaruan default koordinat markas langsung ke titik Cikarang (-6.358299, 107.091335, Radius 50m); penambahan sinkronisasi server-side otomatis pada tombol '🔄 KALIBRASI GPS' personel; serta visual cue tombol simpan di dashboard admin saat pin peta dipindahkan.
  * 27/11/2026: Rilis v2.3 — Integrasi Multi-Shift Lintas Hari & Pengamanan Sesi Presensi: Perbaikan deteksi sesi semalam yang belum pulang untuk Shift 3 (overnight), pemulihan sesi aktif saat login esok paginya, dan penguncian formulir pulang sesuai shift masuk yang sah.
  * 29/11/2026: Rilis v2.4 — Visual Hero Banner Kartun Trisula Security: Integrasi artwork visual kartun resmi Trisula Security ("Profesional, Disiplin dan Loyal") pada layar login sebagai representasi semangat korps kesatuan.
  * 29/11/2026: Rilis v2.5 — Penyempurnaan Tata Letak Hero Section Kartun: Pembersihan layout lama yang bertumpuk, pemosisian responsif banner kartun pada antarmuka desktop dan mobile, serta pemulihan keutuhan visual tactical command.
  * 29/11/2026: Rilis v2.6 — Sinkronisasi Waktu Server WIB & Standarisasi Validasi Shift Baku:
    1. Absen Masuk dibuka bebas lebih awal di semua shift tanpa batasan jam datang (datang kapan saja sebelum jadwal mulai shift tetap sah dan berstatus Tepat Waktu, kotak alasan terlambat dikosongkan).
    2. Absen Pulang wajib mengikuti jam selesai resmi shift masing-masing (Shift 1 >= 14:30, Shift 2 >= 22:30, Shift 3 >= 06:30 H+1, Sekwan >= 16:30) menggantikan perhitungan lama berbasis 8 jam kerja flat dari waktu kedatangan. Pulang lebih awal sebelum jadwal resmi shift dicap 'Pulang Cepat (kurang Xj Ym)' dan wajib mengisi alasan.
    3. Eliminasi Alasan Hantu (Kasus Suparman TKB10008): Pembersihan sisa teks input tersembunyi pada form HP saat ganti shift, pemaksaan nilai kosong di backend code.gs untuk alasanTerlambat jika status Tepat Waktu, serta filter rendering tabel log admin (row.statusMasuk === 'Terlambat') sehingga log data tidak lagi menampilkan teks telat hantu.
    4. Sinkronisasi Jam Server WIB (Asia/Jakarta): Pengiriman serverNowMs dan serverTimeWib dari backend ke client via apiGetInitialData untuk mengeliminasi distorsi waktu jam lokal ponsel personel.
  * 01/12/2026: Rilis v2.7 — Perbaikan UX Status Dinas Aktif (< 1 Jam) & Sinkronisasi Penuh Logika Shift v2.6 di Frontend:
    1. Penggantian banner menuduh 'PERINGATAN KERAS / INDIKASI KECURANGAN' yang muncul seketika setelah Absen Masuk menjadi banner informatif tenang 'STATUS DINAS AKTIF (SEDANG BERTUGAS)' lengkap dengan jadwal pulang resmi shift. Proteksi penolakan absen pulang kilat < 60 menit tetap aktif saat tombol kirim benar-benar ditekan tanpa alasan.
    2. Pemulihan dan sinkronisasi penuh 4 blok v2.6 yang sempat tertinggal pada `index.html` pasca pemulihan file (`initPersonelView`, `updateShiftInfoDisplay`, `submitPresensiAction`, `renderAdminTableLog`) serta pembersihan input tersembunyi `alasanLuarRadius` saat berada di dalam radius resmi.
  * 02/12/2026: Rilis v2.8 — Audit Durasi Kerja Real-Time, State Machine Check-In, Indikator 4 Warna & Persetujuan Pengawas Kepulangan Darurat:
    1. Safe Migration `setup.gs`: Penambahan 4 kolom persetujuan pengawas kepulangan (`StatusApprovalPulang`, `CatatanPengawasPulang`, `DisetujuiPulangOleh`, `WaktuApprovalPulang`) pada `LogPresensi` tanpa menyentuh data lama.
    2. Normalisasi Tanggal & Jam Kebal Locale (`code.gs` & `index.html`): Penambahan `normalisasiTanggalYmd()`, `normalisasiJamHms()`, `parseWaktuWibKeEpochMs()`, dan `hitungDurasiMenitLintasTanggal()` sehingga format `dd/MM/yyyy` maupun pemisah titik (`07.30.00`) tidak lagi menghasilkan `NaN` / `0j 0m` dan mendukung shift melewati tengah malam secara akurat.
    3. State Machine & Error Shield (`initPersonelView` + `updateShiftInfoDisplay` + `submitPresensiAction`): Penanganan eksplisit state `loading` (Abu-abu), `error` + tombol **Coba Lagi** (Merah), `BELUM CHECK-IN` (Abu-abu), belum standar (Kuning: `08 Jam 25 Menit`), dan memenuhi standar (Hijau: `09 Jam 00 Menit` untuk Sekwan / sesuai jam pulang resmi untuk Shift 1/2/3). Tidak lagi menampilkan `0j 0m` atau mewajibkan alasan darurat saat data sedang dimuat atau jaringan terputus.
    4. Modul Persetujuan Pengawas Kepulangan Darurat: API `apiApprovePulangDarurat()` di `code.gs` dan panel persetujuan Pengawas pada tab `APPROVAL IZIN & KEPULANGAN DARURAT` di Cockpit Admin (`index.html`), lengkap dengan badge status approval pada Log Monitoring Admin.
  * 02/12/2026: Rilis v2.9 — Konsolidasi 3 File Utama (`Code.gs`, `index.html`, `Setup.gs`), Keamanan Sesi Server-Side & `PropertiesService`:
    1. Penyatuan & pembersihan workspace GAS tepat menjadi 3 file utama: `Code.gs`, `index.html`, dan `Setup.gs`; menghapus berkas HTML usang (`preview_login.html`, `index.html.bak`), fungsi mati `hitungSelisihMenit()`, dan alias usang `buatFolderPenyimpananDrive()`.
    2. `PropertiesService` & Auto-Create Spreadsheet Standalone (`Setup.gs` & `Code.gs`): `getOrCreateTrisulaSpreadsheet()` menyimpan `SPREADSHEET_ID` dan `DRIVE_FOLDER_ID` ke `ScriptProperties` secara idempoten.
    3. Autentikasi Token Sesi & Validasi Server-Side (`Code.gs` & `index.html`): `apiLogin()` menerbitkan `sessionToken` (`CacheService` + `ScriptProperties`), diverifikasi oleh `verifikasiSesiServer_()` (cek token + status `Aktif` + `Role === "Admin"`) di seluruh API sensitif/Admin, dilengkapi `apiLogout()`, validasi koordinat GPS server-side (`-90..90`, `-180..180`, anti `0,0`), serta penomoran `MAX+1` (`generateSequentialId_()`).
    4. Konfigurasi Dinamis Standar Jam Kerja & Istirahat: Penambahan kunci `StandarKerjaLapanganMenit` (480), `StandarKerjaSekwanMenit` (540), dan `IstirahatMenit` (60) di `PengaturanSistem`, `Setup.gs`, `Code.gs`, dan formulir Pengaturan Shift di Cockpit Admin (`index.html`), plus perhitungan `lemburMenit`.
  * 05/12/2026: Rilis v3.0 — Migrasi Full-Stack Next.js 16 + Neon PostgreSQL (Singapore) + Drizzle ORM + Google Sheets CSV Importer:
    1. Arsipaman file Google Apps Script v2.9 (`Code.gs`, `Setup.gs`, `index.html`, `appsscript.json`) secara utuh ke folder `gas-backup/`.
    2. Pembuatan database **Neon PostgreSQL (`trisula-commando-db`)** di region Singapore (`sin1`) terhubung langsung ke Vercel (`DATABASE_URL`), dengan skema Drizzle ORM (`src/db/schema.ts`): `data_karyawan`, `log_presensi`, `pengajuan_izin`, `pengaduan_disiplin`, `pengaturan_sistem`, dan `session_tokens` + auto-seed idempoten (`src/db/seed.ts`).
    3. Konversi seluruh logika backend (`src/lib/attendance.ts`, `src/lib/auth.ts`, `src/app/api/**`) dan antarmuka Tactical Sci-Fi HUD React/Tailwind (`src/components/**`) termasuk 4 warna durasi kerja, persetujuan pengawas pulang darurat, multi-shift 24/7, geofencing, dan kamera selfie.
    4. Penambahan modul **Import CSV Google Sheets** (`/api/admin/import-csv` & `src/lib/csv.ts`) di tab **Pengaturan & Import CSV** Cockpit Admin untuk memigrasi data dari 5 tab Google Sheets langsung ke Neon PostgreSQL (upsert non-destruktif).
  * 08/12/2026: Rilis v3.1 — Optimasi Performa Menyeluruh (Co-location `sin1`, DB Indexing, Pagination SQL, Lazy Media & Multi-Layer Cache):
    1. **Vercel Region Co-Location (`sin1` Singapore):** Konfigurasi `vercel.json` dan proyek Vercel (`functionDefaultRegions: ["sin1"]`) agar serverless function berjalan satu region dengan Neon DB `trisula-commando-db` (`sin1`), memangkas latency jaringan lintas samudra.
    2. **Database Indexing Neon PostgreSQL (`src/db/schema.ts`):** Penambahan B-tree indexes pada kolom query panas (`idx_log_presensi_tanggal`, `idx_log_presensi_karyawan_tgl`, `idx_log_presensi_approval`, `idx_pengajuan_izin_status`, `idx_pengajuan_izin_dates`, `idx_pengaduan_status`, `idx_session_expires`).
    3. **Lazy Loading Media On-Demand (`src/app/api/media/route.ts`):** Menghapus pengiriman payload string Base64 besar dari endpoint list/tabel (`dashboard`, `rekap`, `pengaduan`, `personel/init`), digantikan flag boolean ringan (`hasFotoMasuk`, `hasFotoPulang`, `hasLampiran`, `hasBuktiFoto`) dan pengambilan gambar on-demand saat modal preview dibuka dengan `Cache-Control: private, max-age=3600` serta cache browser `Map`.
    4. **SQL Pagination, Search & Grouping Server-Side:** Seluruh endpoint daftar (`/api/admin/dashboard`, `/api/admin/rekap`, `/api/admin/karyawan`, `/api/admin/pengaduan`, `/api/personel/init`) kini memakai query SQL `WHERE`, `GROUP BY`, `COUNT`, `LIMIT/OFFSET` (plus opsi `exportAll=1` untuk ekspor CSV rekap) dan komponen UI `PaginationBar.tsx` + debounce pencarian 300ms + `SkeletonRows`.
    5. **Multi-Layer Caching & Code Splitting:** Cache in-memory server TTL 30 detik (`src/lib/auth.ts` dengan `INNER JOIN` tunggal dan `invalidateUserSessionCache`) & TTL 60 detik (`src/lib/config-server.ts` dengan `invalidateConfigCache`), client SWR `Map` cache di `AdminView.tsx`, serta pemisahan bundle via `next/dynamic` di `TrisulaApp.tsx` untuk `PersonelView` dan `AdminView`.
  * 09/12/2026: Rilis v3.1.1 — Hotfix Anti-Flicker Loop & Toast Spam (`TrisulaApp.tsx`, `PersonelView.tsx`, `AdminView.tsx`):
    1. Isolasi jam WIB 1-detik ke komponen terpisah `WibClock` di `TrisulaApp.tsx` serta memoize `handleConfigUpdate` dan `handleAuthExpired` agar callback prop tidak berubah referensi setiap detik.
    2. Deduplikasi notifikasi toast identik dan pembatasan tumpukan maksimal 3 toast aktif di `TrisulaApp.tsx`.
    3. Penghapusan `serverOffsetMs` dan callback parent dari dependency `useEffect`/`useCallback` di `PersonelView.tsx` & `AdminView.tsx` memakai `useRef`, pemisahan kalibrasi GPS ke mount-only guard (`gpsBusyRef` + `bootstrappedSessionRef`), sehingga layar tidak lagi berkedip `MEMUAT DATA PRESENSI` dan notifikasi `Koordinat GPS terkalibrasi.` tidak berulang sendiri.
  * 12/12/2026: Rilis v3.1.2 — Validasi Shift per Divisi, UX Anti-Salah-Sesi & Alat Koreksi Admin (`PersonelView.tsx`, `presensi/route.ts`, `approvals/route.ts`, `AdminView.tsx`, `gas-backup`):
    1. **Kunci Shift Berdasarkan Divisi:** Opsi `Shift Sekwan` disembunyikan sepenuhnya untuk personel Non-Sekwan (`Pengamanan` / `Danru Security`) dan ditolak di server (`/api/presensi` & `gas-backup/Code.gs`), sehingga anggota lapangan tidak dapat lagi masuk sebagai `Shift Sekwan` secara tidak sengaja.
    2. **UX Guard Sesi Aktif / Lupa Pulang:** Menampilkan banner peringatan + tombol 1-klik `LANJUT KE ABSEN PULANG →` saat memilih `ABSEN MASUK` padahal masih ada sesi aktif yang belum pulang, serta tombol `PINDAH KE ABSEN MASUK →` jika memilih `ABSEN PULANG` tanpa sesi aktif.
    3. **Kontrol Admin Monitoring:** Penambahan aksi `Tutup Sesi` (`TUTUP_SESI_ADMIN`) untuk menutup sesi personel yang lupa Absen Pulang dan `Ubah Shift` (`KOREKSI_SHIFT`) di Log Monitoring Presensi (`/api/admin/approvals` + `AdminView.tsx`).


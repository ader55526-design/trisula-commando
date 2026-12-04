# AUDIT ARSITEKTUR & RENCANA RESTRUKTURISASI 3 FILE UTAMA (`Code.gs`, `index.html`, `Setup.gs`) — v2.9
## STATUS: ✅ SELESAI DITERAPKAN & TERVERIFIKASI (v2.9)

---

### A. HASIL AUDIT SOURCE CODE SAAT INI (`code.gs`, `setup.gs`, `index.html`)

Seluruh source code pada workspace aktif telah diaudit lengkap:

1. **Inventaris Berkas Saat Ini:**
   - File utama aktif: `code.gs` (1.909 baris), `setup.gs` (429 baris), `index.html` (4.828 baris / ~579 KB).
   - File `.html`/cadangan lama yang menumpuk di workspace: `preview_login.html`, `index.html.bak`.
   - File pendukung non-GAS: `appsscript.json`, gambar/base64 mentah (`bg-trisula-banner.jpg`, `bg_cartoon_base64.txt`, `logo-trisula.jpg`, dsb.), serta dokumen ZettBOT (`ZettBOT.md`, `prd.md`, `revisi.md`).

2. **Pemetaan Fungsi & Temuan Duplikasi / Kode Mati:**
   - **`code.gs` (32 fungsi):**
     - `hitungSelisihMenit(jamA, jamB)` (baris 1053) **tidak dipakai di mana pun** (kode mati).
     - `buatFolderPenyimpananDrive(ssTarget)` di `setup.gs` (baris 374) hanya alias warisan ke `siapkanStrukturFolderDrive(ssTarget)`.
     - `apiGetRekapPresensi()` (baris 1862) masih membandingkan `row[COL_PRESENSI.TANGGAL]` mentah tanpa `normalisasiTanggalYmd()`.
     - Penomoran `LOG-...` pada `apiSubmitPresensi()` (baris 794) masih memakai `sheetPresensi.getLastRow()`, belum memindai angka terbesar (`MAX + 1`).

3. **Temuan Celah Keamanan & Arsitektur Backend (`code.gs` & `setup.gs`):**
   - **Belum Menggunakan `PropertiesService`:** Koneksi database hanya mengandalkan `SpreadsheetApp.getActiveSpreadsheet()` (`getSheet()` baris 101). Jika project dijalankan sebagai Web App *Standalone* atau dipindahkan, ID Spreadsheet & ID Folder Drive utama perlu disimpan aman di `PropertiesService.getScriptProperties()`.
   - **Belum Ada Auto-Create Spreadsheet Standalone:** `Setup.gs` saat ini baru membuat tab jika sudah terikat ke Spreadsheet (`getActiveSpreadsheet()`), belum otomatis membuat Spreadsheet baru (`SpreadsheetApp.create()`) dan menyimpan ID-nya ke `PropertiesService` jika belum terikat.
   - **Validasi Identitas & Otorisasi Server-Side Lemah:**
     - `apiLogin()` memverifikasi password dengan benar, tetapi `apiSubmitPresensi`, `apiApprovePulangDarurat`, `apiApproveIzin`, `apiManageKaryawan`, `apiUpdateLokasiKantor`, `apiUpdateShiftConfig`, `apiTindakLanjutPengaduan`, dan `apiGetAdminDashboard` belum memverifikasi token sesi (`CacheService` / `PropertiesService`) maupun status akun `Aktif` dan peran `Role === "Admin"` langsung dari `DataKaryawan` di server.
     - Validasi koordinat GPS di `apiSubmitPresensi()` belum menolak koordinat mustahil (`lat < -90 || lat > 90`, `lng < -180 || lng > 180`, atau `0,0` saat perangkat gagal membaca GPS).
   - **Konfigurasi Standar Kerja & Istirahat Belum Terpusat di `PengaturanSistem`:**
     - Saat ini `540` menit (Sekwan 9 jam termasuk istirahat) dan `480` menit (Shift 1/2/3) masih terpasang statis di `getStandarMinimalMenitShift()`, belum memiliki kunci konfigurasi di `PengaturanSistem` (`StandarKerjaSekwanMenit`, `IstirahatMenit`, `StandarKerjaLapanganMenit`) maupun input pengaturan di Cockpit Admin.

4. **Catatan Kendala Output Chat (`index.html` ~579 KB):**
   - Di dalam `index.html` terdapat gambar kartun *base64* sebesar ~374 KB dalam 1 baris CSS (baris 226). Karena batas panjang respons chat tidak memungkinkan mencetak 579 KB teks mentah sekaligus tanpa terpotong:
     - **Solusi 1:** Pertahankan gambar base64 tertanam di `index.html` lokal (`Ctrl+A` -> `Ctrl+C` langsung dari file workspace, yang selalu utuh 100%).
     - **Solusi 2:** Pindahkan gambar banner kartun ke Google Drive (`BackgroundLoginURL`), sehingga ukuran `index.html` menyusut dari ~579 KB menjadi ~200 KB (ringan di editor GAS dan cepat dimuat HP karyawan).

---

### B. RENCANA RESTRUKTURISASI & PENINGKATAN KEAMANAN (v2.9)

1. **Penyatuan & Pembersihan Nama 3 File Utama:**
   - Menstandardisasi penamaan tepat menjadi **`Code.gs`**, **`index.html`**, dan **`Setup.gs`** (serta membersihkan berkas HTML usang `preview_login.html` dan `index.html.bak` bila disetujui).
2. **`Setup.gs` (Instalasi Idempoten + `PropertiesService`):**
   - Mendukung *Bound Script* maupun *Standalone Script*: otomatis mendeteksi atau membuat Spreadsheet baru (`SpreadsheetApp.create("TRISULA COMMANDO - DATABASE PRESENSI")`) lalu menyimpan `SPREADSHEET_ID` & `DRIVE_FOLDER_ID` ke `PropertiesService.getScriptProperties()`.
   - Menambahkan parameter konfigurasi standar kerja & istirahat yang dapat diubah (`StandarKerjaLapanganMenit = 480`, `StandarKerjaSekwanMenit = 540`, `IstirahatMenit = 60`).
   - Menghapus alias usang `buatFolderPenyimpananDrive` dan merapikan menu `onOpen()`.
3. **`Code.gs` (Keamanan Server-Side + `PropertiesService` + Durasi Akurat):**
   - Menghapus fungsi mati `hitungSelisihMenit`.
   - `getSpreadsheetUtama()` & `getSheet()` membaca `PropertiesService` terlebih dahulu sebelum fallback ke `getActiveSpreadsheet()`.
   - Penomoran transaksi `LOG-YYYYMMDD-XXX` aman dengan pemindaian `MAX + 1` di dalam `LockService`.
   - **Keamanan Sesi & Otorisasi Server-Side:**
     - `apiLogin()` menerbitkan `sessionToken` acak server-side (tersimpan di `CacheService` / `PropertiesService` selama 24 jam bersama `userId`, `role`).
     - Menambahkan helper `verifikasiSesiServer(userId, sessionToken, wajibAdmin)` yang memeriksa validitas token + mengecek ulang status `Aktif` dan `Role` di tab `DataKaryawan` pada seluruh API mutasi sensitif & Admin (`apiSubmitPresensi`, `apiSubmitIzin`, `apiSubmitPengaduan`, `apiGetAdminDashboard`, `apiApproveIzin`, `apiApprovePulangDarurat`, `apiTindakLanjutPengaduan`, `apiUpdateLokasiKantor`, `apiUpdateShiftConfig`, `apiManageKaryawan`, `apiGetAllKaryawan`, `apiGetRekapPresensi`), ditambah API `apiLogout(sessionToken)`.
   - Validasi GPS server-side di `apiSubmitPresensi()` (menolak koordinat invalid/kosong `0,0` atau di luar rentang bumi).
   - Standar minimal kerja & waktu istirahat diambil dinamis dari `config` (`PengaturanSistem`) serta `PropertiesService`.
4. **`index.html` (Sinkronisasi Token Sesi & Pengaturan Standar Kerja):**
   - Menyimpan `sessionToken` bersama profil di `localStorage` dan mengirimkannya ke backend pada setiap panggilan API (bila sesi kadaluarsa saat buka aplikasi setelah update, otomatis mengarahkan ke layar login dengan pesan ramah).
   - Menambahkan field konfigurasi standar kerja (Menit Lapangan, Menit Sekwan termasuk istirahat, Menit Istirahat) di panel Pengaturan Admin agar benar-benar dapat dikonfigurasi.
   - Menggunakan seluruh logika durasi akurat lintas tanggal v2.8 & 4 indikator warna.
5. **Pengujian & Panduan Instalasi 8 Poin:**
   - Uji sintaks & alur lengkap di Chrome Headless + verifikasi seluruh fungsi terhubung tanpa duplikasi, lalu serahkan **Panduan Instalasi Lengkap (8 langkah)**.

/**
 * ============================================================================
 * TRISULA COMMANDO — TACTICAL ATTENDANCE & PERSONNEL MONITORING SYSTEM
 * File: Setup.gs
 * Fungsi: Konfigurasi Awal, PropertiesService, Auto-Provisioning Database & Safe Migration
 * Engine: ZettBOT Core v4.1 (by Zettbos) — Versi v2.9
 * ============================================================================
 */

/**
 * Ambil instance ScriptProperties secara terpusat.
 */
function getTrisulaProperties_() {
  return PropertiesService.getScriptProperties();
}

/**
 * Simpan kumpulan pasangan kunci-nilai penting ke ScriptProperties secara aman.
 */
function simpanPropertiSistem_(propsMap) {
  try {
    if (!propsMap || typeof propsMap !== "object") return;
    var props = getTrisulaProperties_();
    var cleanMap = {};
    for (var k in propsMap) {
      if (propsMap.hasOwnProperty(k) && propsMap[k] !== undefined && propsMap[k] !== null) {
        cleanMap[k] = String(propsMap[k]);
      }
    }
    props.setProperties(cleanMap, false);
  } catch (e) {
    Logger.log("Gagal menyimpan ScriptProperties: " + e.message);
  }
}

/**
 * Dapatkan Spreadsheet database aktif (mendukung Bound Script maupun Standalone Web App).
 * ID Spreadsheet disimpan di PropertiesService agar konsisten di semua sesi.
 */
function getOrCreateTrisulaSpreadsheet() {
  var props = getTrisulaProperties_();
  var savedId = props.getProperty("SPREADSHEET_ID");
  var ss = null;

  if (savedId && savedId.trim() !== "") {
    try {
      ss = SpreadsheetApp.openById(savedId.trim());
    } catch (e) {
      Logger.log("SPREADSHEET_ID tersimpan tidak dapat dibuka (" + savedId + "): " + e.message);
      ss = null;
    }
  }

  if (!ss) {
    try {
      ss = SpreadsheetApp.getActiveSpreadsheet();
    } catch (e2) {
      ss = null;
    }
  }

  if (!ss) {
    ss = SpreadsheetApp.create("TRISULA COMMANDO - DATABASE PRESENSI");
    Logger.log("Spreadsheet baru berhasil dibuat secara otomatis: " + ss.getId());
  }

  if (ss) {
    var currentId = ss.getId();
    if (savedId !== currentId) {
      props.setProperty("SPREADSHEET_ID", currentId);
    }
  }

  return ss;
}

/**
 * Instalasi Awal & Safe Migration (Idempoten — aman dijalankan berulang kali tanpa menggandakan data).
 */
function inisialisasiSistemTrisula() {
  var ss = getOrCreateTrisulaSpreadsheet();
  if (!ss) {
    return { success: false, message: "Gagal menghubungkan atau membuat Spreadsheet database." };
  }

  var logHasil = [];
  logHasil.push("Spreadsheet ID aktif: " + ss.getId());

  // 1. Tab DataKaryawan
  var headersKaryawan = [
    "ID", "Nama", "Password", "Divisi", "Jabatan", "NoWhatsApp", "Role", "Status", "CreatedAt"
  ];
  var sheetKaryawan = periksaDanBuatSheet(ss, "DataKaryawan", headersKaryawan, logHasil);

  if (sheetKaryawan.getLastRow() <= 1) {
    var waktuSekarang = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss");
    var defaultKaryawan = [
      ["TC-ADM01", "Komandan Admin", "admin123", "Markas Komando", "Perwira Piket / HRD", "6281234567890", "Admin", "Aktif", waktuSekarang],
      ["TC-001", "Serda Budi Santoso", "123456", "Pengamanan", "Danru Regu Alpha", "6281298765431", "Karyawan", "Aktif", waktuSekarang],
      ["TC-002", "Kopda Dedi Pratama", "123456", "Pengamanan", "Anggota Regu Alpha", "6281298765432", "Karyawan", "Aktif", waktuSekarang],
      ["TC-003", "Praka Eko Wijaya", "123456", "Patroli", "Petugas Patroli Bravo", "6281298765433", "Karyawan", "Aktif", waktuSekarang],
      ["TC-004", "Sertu Rahmat Hidayat", "123456", "Logistik", "Staf Perbekalan", "6281298765434", "Karyawan", "Aktif", waktuSekarang],
      ["TC-005", "Siti Rahmawati, S.E.", "123456", "Sekwan", "Staf Administrasi Sekwan", "6281298765435", "Karyawan", "Aktif", waktuSekarang]
    ];
    sheetKaryawan.getRange(2, 1, defaultKaryawan.length, defaultKaryawan[0].length).setValues(defaultKaryawan);
    logHasil.push("DataKaryawan: 6 akun inisial (Admin + Personel + Sekwan) berhasil ditambahkan.");
  }

  // 2. Tab LogPresensi (24 kolom terstruktur)
  var headersPresensi = [
    "LogID", "Tanggal", "KaryawanID", "Nama", "Divisi", "Shift",
    "JamMasuk", "FotoMasuk", "LokasiMasuk", "JarakMasuk", "StatusMasuk", "AlasanTerlambat", "AlasanLuarRadiusMasuk",
    "JamPulang", "FotoPulang", "LokasiPulang", "JarakPulang", "StatusPulang", "AlasanPulangCepat", "TotalJamKerja",
    "StatusApprovalPulang", "CatatanPengawasPulang", "DisetujuiPulangOleh", "WaktuApprovalPulang"
  ];
  periksaDanBuatSheet(ss, "LogPresensi", headersPresensi, logHasil);

  // 3. Tab PengajuanIzin
  var headersIzin = [
    "IzinID", "TanggalPengajuan", "KaryawanID", "Nama", "Divisi", "JenisIzin",
    "TanggalMulai", "TanggalSelesai", "JumlahHari", "Keterangan", "LampiranURL",
    "StatusApproval", "CatatanAdmin", "ApprovedAt"
  ];
  periksaDanBuatSheet(ss, "PengajuanIzin", headersIzin, logHasil);

  // 4. Tab PengaduanDisiplin
  var headersDisiplin = [
    "AduanID", "TanggalLapor", "PelaporID", "NamaPelapor", "TerlaporID", "NamaTerlapor",
    "DivisiTerlapor", "JenisPelanggaran", "TanggalKejadian", "LokasiKejadian", "Deskripsi",
    "BuktiFotoURL", "StatusInvestigasi", "CatatanSanksi", "DiperiksaOleh", "WaktuTindakLanjut"
  ];
  periksaDanBuatSheet(ss, "PengaduanDisiplin", headersDisiplin, logHasil);

  // 5. Tab PengaturanSistem
  var headersPengaturan = ["Kunci", "Nilai", "Keterangan"];
  var sheetPengaturan = periksaDanBuatSheet(ss, "PengaturanSistem", headersPengaturan, logHasil);

  if (sheetPengaturan.getLastRow() <= 1) {
    var folderRes = siapkanStrukturFolderDrive(ss);
    var defaultPengaturan = [
      ["NamaInstansi", "TRISULA COMMANDO TACTICAL SQUAD", "Nama instansi/perusahaan resmi"],
      ["LokasiKantorLat", "-6.358299", "Garis lintang latitude kantor/pos pusat (Cikarang)"],
      ["LokasiKantorLng", "107.091335", "Garis bujur longitude kantor/pos pusat (Cikarang)"],
      ["RadiusMeter", "50", "Radius absensi aman dalam satuan meter"],
      ["Shift1Mulai", "06:30", "Jam masuk Shift 1 (Pagi Lapangan)"],
      ["Shift1Selesai", "14:30", "Jam pulang Shift 1 (Pagi Lapangan)"],
      ["Shift2Mulai", "14:30", "Jam masuk Shift 2 (Siang/Sore)"],
      ["Shift2Selesai", "22:30", "Jam pulang Shift 2 (Siang/Sore)"],
      ["Shift3Mulai", "22:30", "Jam masuk Shift 3 (Malam)"],
      ["Shift3Selesai", "06:30", "Jam pulang Shift 3 (Malam/Lintas Hari)"],
      ["ShiftSekwanMulai", "07:30", "Jam masuk Shift Khusus Sekwan"],
      ["ShiftSekwanSelesai", "16:30", "Jam pulang Shift Khusus Sekwan"],
      ["StandarKerjaLapanganMenit", "480", "Standar minimal jam kerja shift lapangan dalam menit (480 = 8 jam)"],
      ["StandarKerjaSekwanMenit", "540", "Standar minimal jam kerja Sekwan termasuk istirahat dalam menit (540 = 9 jam)"],
      ["IstirahatMenit", "60", "Durasi waktu istirahat harian dalam menit (default: 60 menit)"],
      ["NomorWAAdmin", "6281234567890", "Nomor WhatsApp admin laporan cepat"],
      ["DriveFolderID", folderRes.folderId || "", "ID folder utama Google Drive penyimpanan berkas"],
      ["DriveFolderURL", folderRes.folderUrl || "", "Link URL folder utama Google Drive"],
      ["FolderMasukID", folderRes.folderMasukId || "", "ID sub-folder foto selfie absen MASUK"],
      ["FolderPulangID", folderRes.folderPulangId || "", "ID sub-folder foto selfie absen PULANG"],
      ["FolderSuratID", folderRes.folderSuratId || "", "ID sub-folder lampiran surat Izin/Sakit/Cuti"],
      ["FolderDisiplinID", folderRes.folderDisiplinId || "", "ID sub-folder bukti foto laporan Kedisiplinan"],
      ["FolderArsipID", folderRes.folderArsipId || "", "ID sub-folder arsip & file cadangan"],
      ["BackgroundLoginURL", "", "URL kustom gambar background login (kosong = bawaan kartun)"],
      ["MaxShiftPerHari", "2", "Batas maksimal sesi shift presensi per hari (default: 2)"]
    ];
    sheetPengaturan.getRange(2, 1, defaultPengaturan.length, defaultPengaturan[0].length).setValues(defaultPengaturan);
    // Pastikan cell koordinat berformat teks '@' agar tidak terpotong koma lokal
    sheetPengaturan.getRange(3, 2, 2, 1).setNumberFormat("@");
    logHasil.push("PengaturanSistem: Parameter sistem, standar kerja (8j/9j + istirahat 60m) & folder Drive terpasang.");
  } else {
    var pDataEksisting = sheetPengaturan.getRange(2, 1, sheetPengaturan.getLastRow() - 1, 2).getDisplayValues();
    var mapValues = {};
    for (var k = 0; k < pDataEksisting.length; k++) {
      if (pDataEksisting[k][0]) mapValues[pDataEksisting[k][0]] = pDataEksisting[k][1];
    }

    var kunciWajib = [
      ["ShiftSekwanMulai", "07:30", "Jam masuk Shift Khusus Sekwan"],
      ["ShiftSekwanSelesai", "16:30", "Jam pulang Shift Khusus Sekwan"],
      ["StandarKerjaLapanganMenit", "480", "Standar minimal jam kerja shift lapangan dalam menit (480 = 8 jam)"],
      ["StandarKerjaSekwanMenit", "540", "Standar minimal jam kerja Sekwan termasuk istirahat dalam menit (540 = 9 jam)"],
      ["IstirahatMenit", "60", "Durasi waktu istirahat harian dalam menit (default: 60 menit)"],
      ["BackgroundLoginURL", "", "URL kustom gambar background login (kosong = bawaan kartun)"],
      ["MaxShiftPerHari", "2", "Batas maksimal sesi shift presensi per hari (default: 2)"]
    ];

    for (var kw = 0; kw < kunciWajib.length; kw++) {
      var namaKunci = kunciWajib[kw][0];
      if (mapValues[namaKunci] === undefined || (namaKunci !== "BackgroundLoginURL" && String(mapValues[namaKunci]).trim() === "")) {
        if (mapValues[namaKunci] === undefined) {
          sheetPengaturan.appendRow(kunciWajib[kw]);
          mapValues[namaKunci] = kunciWajib[kw][1];
          logHasil.push("PengaturanSistem: Kunci '" + namaKunci + "' disinkronisasi.");
        }
      }
    }

    var keysSubFolder = ["DriveFolderID", "FolderMasukID", "FolderPulangID", "FolderSuratID", "FolderDisiplinID", "FolderArsipID"];
    var perluSiapkanFolder = false;
    for (var sf = 0; sf < keysSubFolder.length; sf++) {
      var valSf = mapValues[keysSubFolder[sf]];
      if (!valSf || String(valSf).trim() === "") {
        perluSiapkanFolder = true;
        break;
      }
    }
    if (perluSiapkanFolder) {
      var sfRes = siapkanStrukturFolderDrive(ss);
      logHasil.push("PengaturanSistem: Folder Drive terstruktur disinkronisasi (Utama: " + sfRes.folderId + ").");
    }

    // Koreksi koordinat markas jika terpotong locale koma (-6 / 107) atau masih default lama
    var currLat = mapValues["LokasiKantorLat"] ? String(mapValues["LokasiKantorLat"]).replace(/,/g, ".").trim() : "";
    var currLng = mapValues["LokasiKantorLng"] ? String(mapValues["LokasiKantorLng"]).replace(/,/g, ".").trim() : "";
    if (currLat === "-6.200000" || currLat === "-6" || currLat === "-6.0" || currLat === "" || currLng === "107" || currLng === "107.0") {
      for (var r = 1; r <= pDataEksisting.length; r++) {
        if (pDataEksisting[r - 1][0] === "LokasiKantorLat") {
          sheetPengaturan.getRange(r + 1, 2).setNumberFormat("@").setValue("-6.358299");
        }
        if (pDataEksisting[r - 1][0] === "LokasiKantorLng") {
          sheetPengaturan.getRange(r + 1, 2).setNumberFormat("@").setValue("107.091335");
        }
        if (pDataEksisting[r - 1][0] === "RadiusMeter" && (!mapValues["RadiusMeter"] || mapValues["RadiusMeter"] === "100")) {
          sheetPengaturan.getRange(r + 1, 2).setValue(50);
        }
      }
      logHasil.push("PengaturanSistem: Koordinat markas diselaraskan ke Cikarang (-6.358299, 107.091335).");
    }
  }

  // Simpan ringkasan konfigurasi inti ke PropertiesService
  simpanPropertiSistem_({
    SPREADSHEET_ID: ss.getId(),
    SPREADSHEET_URL: ss.getUrl(),
    SETUP_TERAKHIR: Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss")
  });

  SpreadsheetApp.flush();
  Logger.log("STATUS SETUP: " + logHasil.join(" | "));
  return {
    success: true,
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
    log: logHasil
  };
}

/**
 * Fungsi Pemeriksaan & Perbaikan Konfigurasi (Verifikasi Spreadsheet, Folder Drive, dan PropertiesService).
 */
function periksaDanPerbaikiKonfigurasi() {
  var hasil = inisialisasiSistemTrisula();
  var props = getTrisulaProperties_().getProperties();
  return {
    success: hasil.success,
    spreadsheetId: props.SPREADSHEET_ID || "",
    driveFolderId: props.DRIVE_FOLDER_ID || "",
    log: hasil.log || []
  };
}

/**
 * Helper Safe-Migrate: Periksa tab, buat jika belum ada, dan tambah kolom baru di paling kanan.
 */
function periksaDanBuatSheet(ss, namaSheet, headersDibutuhkan, logHasil) {
  var sheet = ss.getSheetByName(namaSheet);
  if (!sheet) {
    sheet = ss.insertSheet(namaSheet);
    sheet.getRange(1, 1, 1, headersDibutuhkan.length).setValues([headersDibutuhkan]);
    sheet.getRange(1, 1, 1, headersDibutuhkan.length).setBackground("#161a24").setFontColor("#ff2a44").setFontWeight("bold");
    sheet.setFrozenRows(1);
    logHasil.push("Tab '" + namaSheet + "' baru berhasil dibuat.");
    return sheet;
  }

  var kolomSekarang = sheet.getLastColumn();
  if (kolomSekarang === 0) {
    sheet.getRange(1, 1, 1, headersDibutuhkan.length).setValues([headersDibutuhkan]);
    sheet.getRange(1, 1, 1, headersDibutuhkan.length).setBackground("#161a24").setFontColor("#ff2a44").setFontWeight("bold");
    sheet.setFrozenRows(1);
    logHasil.push("Header '" + namaSheet + "' diinisialisasi.");
    return sheet;
  }

  var headersEksisting = sheet.getRange(1, 1, 1, kolomSekarang).getDisplayValues()[0];
  var kolomBaruDitambahkan = 0;

  for (var i = 0; i < headersDibutuhkan.length; i++) {
    var namaHeader = headersDibutuhkan[i];
    if (headersEksisting.indexOf(namaHeader) === -1) {
      kolomSekarang++;
      sheet.getRange(1, kolomSekarang).setValue(namaHeader).setBackground("#161a24").setFontColor("#ff2a44").setFontWeight("bold");
      kolomBaruDitambahkan++;
    }
  }

  if (kolomBaruDitambahkan > 0) {
    logHasil.push("Tab '" + namaSheet + "': " + kolomBaruDitambahkan + " kolom baru ditambahkan di kanan.");
  } else {
    logHasil.push("Tab '" + namaSheet + "': Skema sudah mutakhir.");
  }

  return sheet;
}

/**
 * Membuat struktur folder Google Drive terorganisir (TRISULA_COMMANDO_UPLOADS + 5 Sub-Folder)
 * dan menyimpannya ke tab PengaturanSistem serta PropertiesService.
 */
function siapkanStrukturFolderDrive(ssTarget) {
  var ss = ssTarget || getOrCreateTrisulaSpreadsheet();
  if (!ss) {
    return { success: false, message: "Spreadsheet tidak ditemukan.", folderId: "", folderUrl: "" };
  }

  var namaFolderUtama = "TRISULA_COMMANDO_UPLOADS";
  var subFolderDefs = [
    { key: "FotoPresensiMasuk",  label: "FotoPresensiMasuk" },
    { key: "FotoPresensiPulang", label: "FotoPresensiPulang" },
    { key: "SuratIzin",          label: "SuratIzin" },
    { key: "BuktiDisiplin",      label: "BuktiDisiplin" },
    { key: "Arsip",              label: "Arsip" }
  ];

  var folderUtama = null;
  var savedDriveId = getTrisulaProperties_().getProperty("DRIVE_FOLDER_ID");
  if (savedDriveId && savedDriveId.trim() !== "") {
    try {
      folderUtama = DriveApp.getFolderById(savedDriveId.trim());
    } catch (eSaved) {
      folderUtama = null;
    }
  }

  if (!folderUtama) {
    try {
      var itr = DriveApp.getFoldersByName(namaFolderUtama);
      if (itr.hasNext()) folderUtama = itr.next();
    } catch (e) {
      Logger.log("Cari folder utama error: " + e.message);
    }
  }

  if (!folderUtama) {
    try {
      var ssFile = DriveApp.getFileById(ss.getId());
      var parents = ssFile.getParents();
      folderUtama = parents.hasNext()
        ? parents.next().createFolder(namaFolderUtama)
        : DriveApp.createFolder(namaFolderUtama);
    } catch (e2) {
      try {
        folderUtama = DriveApp.createFolder(namaFolderUtama);
      } catch (e3) {
        Logger.log("Gagal buat folder utama: " + e3.message);
        folderUtama = DriveApp.getRootFolder();
      }
    }
  }

  if (folderUtama && folderUtama.getId() !== DriveApp.getRootFolder().getId()) {
    try {
      folderUtama.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) {
      Logger.log("Sharing publik folder utama dibatasi domain: " + e.message);
    }
  }

  var folderId  = folderUtama ? folderUtama.getId()  : "";
  var folderUrl = folderUtama ? folderUtama.getUrl() : "";

  var subFolderIds = {};
  for (var i = 0; i < subFolderDefs.length; i++) {
    var def = subFolderDefs[i];
    var subFolder = null;

    if (folderUtama && folderUtama.getId() !== DriveApp.getRootFolder().getId()) {
      try {
        var subItr = folderUtama.getFoldersByName(def.label);
        if (subItr.hasNext()) {
          subFolder = subItr.next();
        } else {
          subFolder = folderUtama.createFolder(def.label);
          try {
            subFolder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
          } catch (sErr) {
            Logger.log("Sharing sub-folder " + def.label + " dibatasi domain: " + sErr.message);
          }
        }
      } catch (sfErr) {
        Logger.log("Error sub-folder " + def.label + ": " + sfErr.message);
      }
    }

    subFolderIds[def.key] = subFolder ? subFolder.getId() : "";
  }

  try {
    var sheetP = ss.getSheetByName("PengaturanSistem");
    if (sheetP && folderId) {
      var lastRowP = Math.max(1, sheetP.getLastRow() - 1);
      var pData = sheetP.getLastRow() > 1 ? sheetP.getRange(2, 1, lastRowP, 2).getDisplayValues() : [];
      var keyMap = {};
      for (var r = 0; r < pData.length; r++) {
        if (pData[r][0]) keyMap[pData[r][0]] = r + 2;
      }

      var upsertKey = function(kunci, nilai, ket) {
        if (keyMap[kunci]) {
          sheetP.getRange(keyMap[kunci], 2).setValue(nilai);
        } else {
          sheetP.appendRow([kunci, nilai, ket]);
        }
      };

      upsertKey("DriveFolderID",    folderId,  "ID folder utama Google Drive");
      upsertKey("DriveFolderURL",   folderUrl, "Link URL folder utama Google Drive");
      upsertKey("FolderMasukID",    subFolderIds["FotoPresensiMasuk"],  "ID sub-folder foto selfie absen MASUK");
      upsertKey("FolderPulangID",   subFolderIds["FotoPresensiPulang"], "ID sub-folder foto selfie absen PULANG");
      upsertKey("FolderSuratID",    subFolderIds["SuratIzin"],          "ID sub-folder lampiran surat Izin/Sakit/Cuti");
      upsertKey("FolderDisiplinID", subFolderIds["BuktiDisiplin"],      "ID sub-folder bukti foto Kedisiplinan");
      upsertKey("FolderArsipID",    subFolderIds["Arsip"],              "ID sub-folder arsip & cadangan");

      SpreadsheetApp.flush();
    }
  } catch (sheetErr) {
    Logger.log("Gagal simpan folder IDs ke PengaturanSistem: " + sheetErr.message);
  }

  simpanPropertiSistem_({
    DRIVE_FOLDER_ID: folderId,
    FOLDER_MASUK_ID: subFolderIds["FotoPresensiMasuk"] || "",
    FOLDER_PULANG_ID: subFolderIds["FotoPresensiPulang"] || "",
    FOLDER_SURAT_ID: subFolderIds["SuratIzin"] || "",
    FOLDER_DISIPLIN_ID: subFolderIds["BuktiDisiplin"] || "",
    FOLDER_ARSIP_ID: subFolderIds["Arsip"] || ""
  });

  return {
    success:          true,
    message:          "Struktur folder Google Drive berhasil disiapkan!",
    folderId:         folderId,
    folderUrl:        folderUrl,
    folderMasukId:    subFolderIds["FotoPresensiMasuk"]  || "",
    folderPulangId:   subFolderIds["FotoPresensiPulang"] || "",
    folderSuratId:    subFolderIds["SuratIzin"]          || "",
    folderDisiplinId: subFolderIds["BuktiDisiplin"]      || "",
    folderArsipId:    subFolderIds["Arsip"]              || ""
  };
}

/**
 * Menu otomatis saat Google Spreadsheet dibuka oleh Admin.
 */
function onOpen() {
  try {
    var ui = SpreadsheetApp.getUi();
    ui.createMenu("⚡ TRISULA COMMANDO")
      .addItem("📁 Siapkan / Hubungkan Folder Foto Drive", "menuSiapkanFolderDrive")
      .addItem("🔄 Inisialisasi / Periksa Konfigurasi Sistem", "menuInisialisasiSistem")
      .addToUi();
  } catch (e) {
    Logger.log("onOpen menu notice: " + e.message);
  }
}

function menuSiapkanFolderDrive() {
  var ui = SpreadsheetApp.getUi();
  var res = siapkanStrukturFolderDrive();
  if (res.success && res.folderId) {
    ui.alert(
      "Folder Google Drive Berhasil Dihubungkan ✅",
      "Struktur folder foto presensi siap digunakan!\n\n" +
      "📁 Folder Utama: TRISULA_COMMANDO_UPLOADS (ID: " + res.folderId + ")\n" +
      "   • FotoPresensiMasuk  → " + (res.folderMasukId   || "-") + "\n" +
      "   • FotoPresensiPulang → " + (res.folderPulangId  || "-") + "\n" +
      "   • SuratIzin          → " + (res.folderSuratId   || "-") + "\n" +
      "   • BuktiDisiplin      → " + (res.folderDisiplinId || "-") + "\n" +
      "   • Arsip              → " + (res.folderArsipId   || "-") + "\n\n" +
      "Semua ID telah tersimpan ke 'PengaturanSistem' & PropertiesService.",
      ui.ButtonSet.OK
    );
  } else {
    ui.alert("Gagal Menyiapkan Folder", res.message || "Terjadi kesalahan akses Drive.", ui.ButtonSet.OK);
  }
}

function menuInisialisasiSistem() {
  var ui = SpreadsheetApp.getUi();
  var res = periksaDanPerbaikiKonfigurasi();
  if (res.success) {
    ui.alert(
      "Inisialisasi & Verifikasi Selesai",
      "Spreadsheet ID: " + res.spreadsheetId + "\nDrive Folder ID: " + res.driveFolderId + "\n\nLaporan:\n• " + res.log.join("\n• "),
      ui.ButtonSet.OK
    );
  } else {
    ui.alert("Inisialisasi Gagal", res.message || "Terjadi kendala.", ui.ButtonSet.OK);
  }
}

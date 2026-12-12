/**
 * ============================================================================
 * TRISULA COMMANDO — TACTICAL ATTENDANCE & PERSONNEL MONITORING SYSTEM
 * File: Code.gs
 * Fungsi: Backend API Controller, Autentikasi Sesi, Validasi Server-Side,
 *         Geofencing, Upload Drive, Kalkulasi Durasi Akurat & Laporan
 * Engine: ZettBOT Core v4.1 (by Zettbos) — Versi v2.9
 * ============================================================================
 */

// KONSTANTA PEMETAAN INDEKS KOLOM (INDEX-BASED MAPPING)
const COL_KARYAWAN = {
  ID: 0,
  NAMA: 1,
  PASSWORD: 2,
  DIVISI: 3,
  JABATAN: 4,
  WHATSAPP: 5,
  ROLE: 6,
  STATUS: 7,
  CREATED_AT: 8
};

const COL_PRESENSI = {
  LOG_ID: 0,
  TANGGAL: 1,
  KARYAWAN_ID: 2,
  NAMA: 3,
  DIVISI: 4,
  SHIFT: 5,
  JAM_MASUK: 6,
  FOTO_MASUK: 7,
  LOKASI_MASUK: 8,
  JARAK_MASUK: 9,
  STATUS_MASUK: 10,
  ALASAN_TERLAMBAT: 11,
  ALASAN_LUAR_RADIUS: 12,
  JAM_PULANG: 13,
  FOTO_PULANG: 14,
  LOKASI_PULANG: 15,
  JARAK_PULANG: 16,
  STATUS_PULANG: 17,
  ALASAN_PULANG_CEPAT: 18,
  TOTAL_JAM: 19,
  STATUS_APPROVAL_PULANG: 20,
  CATATAN_PENGAWAS_PULANG: 21,
  DISETUJUI_PULANG_OLEH: 22,
  WAKTU_APPROVAL_PULANG: 23
};

const COL_IZIN = {
  IZIN_ID: 0,
  TANGGAL_PENGAJUAN: 1,
  KARYAWAN_ID: 2,
  NAMA: 3,
  DIVISI: 4,
  JENIS_IZIN: 5,
  TANGGAL_MULAI: 6,
  TANGGAL_SELESAI: 7,
  JUMLAH_HARI: 8,
  KETERANGAN: 9,
  LAMPIRAN_URL: 10,
  STATUS_APPROVAL: 11,
  CATATAN_ADMIN: 12,
  APPROVED_AT: 13
};

const COL_ADUAN = {
  ADUAN_ID: 0,
  TANGGAL_LAPOR: 1,
  PELAPOR_ID: 2,
  NAMA_PELAPOR: 3,
  TERLAPOR_ID: 4,
  NAMA_TERLAPOR: 5,
  DIVISI_TERLAPOR: 6,
  JENIS_PELANGGARAN: 7,
  TANGGAL_KEJADIAN: 8,
  LOKASI_KEJADIAN: 9,
  DESKRIPSI: 10,
  BUKTI_FOTO_URL: 11,
  STATUS_INVESTIGASI: 12,
  CATATAN_SANKSI: 13,
  DIPERIKSA_OLEH: 14,
  WAKTU_TINDAK_LANJUT: 15
};

/**
 * Entry Point Web App Google Apps Script
 */
function doGet(e) {
  var template = HtmlService.createTemplateFromFile("index");
  var output = template.evaluate();
  output.setTitle("TRISULA COMMANDO — Presensi & Monitoring Personel");
  output.addMetaTag("viewport", "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no");
  output.setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  return output;
}

/**
 * Helper: Ambil Sheet Aktif dengan Validasi & Auto-Provisioning via Setup.gs
 */
function getSheet(namaSheet) {
  var ss = getOrCreateTrisulaSpreadsheet();
  var sheet = ss.getSheetByName(namaSheet);
  if (!sheet) {
    inisialisasiSistemTrisula();
    sheet = ss.getSheetByName(namaSheet);
  }
  return sheet;
}

/**
 * Helper: Ambil Konfigurasi Pengaturan Sistem (Tab PengaturanSistem + Fallback PropertiesService)
 */
function getPengaturanObj() {
  var props = getTrisulaProperties_().getProperties();
  var config = {
    NamaInstansi: "TRISULA COMMANDO TACTICAL SQUAD",
    LokasiKantorLat: -6.358299,
    LokasiKantorLng: 107.091335,
    RadiusMeter: 50,
    Shift1Mulai: "06:30",
    Shift1Selesai: "14:30",
    Shift2Mulai: "14:30",
    Shift2Selesai: "22:30",
    Shift3Mulai: "22:30",
    Shift3Selesai: "06:30",
    ShiftSekwanMulai: "07:30",
    ShiftSekwanSelesai: "16:30",
    StandarKerjaLapanganMenit: parseInt(props.STANDAR_LAPANGAN_MENIT || "480", 10) || 480,
    StandarKerjaSekwanMenit: parseInt(props.STANDAR_SEKWAN_MENIT || "540", 10) || 540,
    IstirahatMenit: !isNaN(parseInt(props.ISTIRAHAT_MENIT, 10)) ? parseInt(props.ISTIRAHAT_MENIT, 10) : 60,
    BackgroundLoginURL: "",
    NomorWAAdmin: "6281234567890",
    DriveFolderID: props.DRIVE_FOLDER_ID || "",
    DriveFolderURL: "",
    FolderMasukID: props.FOLDER_MASUK_ID || "",
    FolderPulangID: props.FOLDER_PULANG_ID || "",
    FolderSuratID: props.FOLDER_SURAT_ID || "",
    FolderDisiplinID: props.FOLDER_DISIPLIN_ID || "",
    FolderArsipID: props.FOLDER_ARSIP_ID || "",
    MaxShiftPerHari: "2"
  };

  var sheet = getSheet("PengaturanSistem");
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return config;

  var range = sheet.getRange(2, 1, lastRow - 1, 2);
  var rows = range.getDisplayValues();
  var rawValues = range.getValues();

  for (var i = 0; i < rows.length; i++) {
    var key = rows[i][0];
    var val = rows[i][1];
    var rawVal = rawValues[i] ? rawValues[i][1] : null;
    if (!key) continue;

    if (key === "LokasiKantorLat" || key === "LokasiKantorLng") {
      if (typeof rawVal === "number" && !isNaN(rawVal) && rawVal !== 0) {
        config[key] = rawVal;
      } else {
        var cleanStr = String(val).replace(/,/g, ".").trim();
        var parsed = parseFloat(cleanStr);
        if (!isNaN(parsed) && parsed !== 0) config[key] = parsed;
      }
    } else if (key === "RadiusMeter" || key === "StandarKerjaLapanganMenit" || key === "StandarKerjaSekwanMenit") {
      var cleanInt = parseInt(String(val).replace(/,/g, ".").trim(), 10);
      if (!isNaN(cleanInt) && cleanInt > 0) config[key] = cleanInt;
    } else if (key === "IstirahatMenit") {
      var cleanIstirahat = parseInt(String(val).replace(/,/g, ".").trim(), 10);
      if (!isNaN(cleanIstirahat) && cleanIstirahat >= 0) config[key] = cleanIstirahat;
    } else {
      config[key] = val;
    }
  }
  return config;
}

/**
 * Helper: Pembuat ID Sekuensial Anti-Tabrakan (MAX + 1)
 */
function generateSequentialId_(sheet, colIndex, prefix) {
  var data = sheet.getDataRange().getDisplayValues();
  var maxNum = 0;
  for (var i = 1; i < data.length; i++) {
    var idVal = String(data[i][colIndex] || "").trim();
    if (idVal.indexOf(prefix) === 0) {
      var numPart = parseInt(idVal.substring(prefix.length), 10);
      if (!isNaN(numPart) && numPart > maxNum) {
        maxNum = numPart;
      }
    }
  }
  return prefix + String(maxNum + 1).padStart(3, "0");
}

/**
 * Helper Keamanan: Buat Token Sesi Server-Side (CacheService + PropertiesService Backup)
 */
function buatSesiServer_(userProfile) {
  var token = Utilities.getUuid() + "-" + new Date().getTime();
  var nowMs = new Date().getTime();
  var sessionObj = {
    userId: userProfile.id,
    role: userProfile.role,
    issuedAt: nowMs,
    expiresAt: nowMs + (24 * 60 * 60 * 1000)
  };
  var payloadStr = JSON.stringify(sessionObj);

  try {
    CacheService.getScriptCache().put("SESI_" + token, payloadStr, 21600);
  } catch (cErr) {
    Logger.log("CacheService put error: " + cErr.message);
  }

  try {
    var props = getTrisulaProperties_();
    // Bersihkan token kedaluwarsa secara berkala agar kuota PropertiesService tetap ramping
    var allProps = props.getProperties();
    var toDelete = [];
    for (var k in allProps) {
      if (k.indexOf("SESI_") === 0) {
        try {
          var parsed = JSON.parse(allProps[k]);
          if (!parsed || !parsed.expiresAt || parsed.expiresAt < nowMs) {
            toDelete.push(k);
          }
        } catch (eParse) {
          toDelete.push(k);
        }
      }
    }
    for (var d = 0; d < Math.min(toDelete.length, 20); d++) {
      props.deleteProperty(toDelete[d]);
    }
    props.setProperty("SESI_" + token, payloadStr);
  } catch (pErr) {
    Logger.log("PropertiesService session error: " + pErr.message);
  }

  return token;
}

/**
 * Helper Keamanan: Verifikasi Token Sesi, Status Akun Aktif & Hak Akses di Server
 */
function verifikasiSesiServer_(sessionToken, wajibAdmin, claimedUserId) {
  if (!sessionToken || String(sessionToken).trim() === "") {
    return {
      valid: false,
      authExpired: true,
      message: "Token sesi tidak ditemukan atau sudah berakhir. Silakan login ulang."
    };
  }

  var tokenKey = "SESI_" + String(sessionToken).trim();
  var rawSession = null;
  try {
    rawSession = CacheService.getScriptCache().get(tokenKey);
  } catch (e) {
    rawSession = null;
  }
  if (!rawSession) {
    rawSession = getTrisulaProperties_().getProperty(tokenKey);
  }

  if (!rawSession) {
    return {
      valid: false,
      authExpired: true,
      message: "Sesi login Anda telah berakhir. Silakan login kembali."
    };
  }

  var sessionObj = null;
  try {
    sessionObj = JSON.parse(rawSession);
  } catch (e2) {
    sessionObj = null;
  }

  if (!sessionObj || !sessionObj.userId || (sessionObj.expiresAt && sessionObj.expiresAt < new Date().getTime())) {
    return {
      valid: false,
      authExpired: true,
      message: "Sesi login sudah kedaluwarsa. Silakan login kembali."
    };
  }

  if (claimedUserId && String(claimedUserId).trim() !== String(sessionObj.userId).trim()) {
    return {
      valid: false,
      authExpired: false,
      message: "Identitas pengguna tidak sesuai dengan sesi autentikasi server!"
    };
  }

  // Verifikasi ulang data karyawan langsung dari Google Sheets (anti spoofing role/status)
  var sheetK = getSheet("DataKaryawan");
  var kData = sheetK.getDataRange().getDisplayValues();
  var mapCol = deteksiKolomKaryawan_(kData[0] || []);

  for (var i = 1; i < kData.length; i++) {
    var row = kData[i];
    if (!row || row.length === 0) continue;
    var rowId = String(row[mapCol.id] || "").trim();
    if (rowId === String(sessionObj.userId).trim()) {
      var stLow = String(row[mapCol.status] || "").trim().toLowerCase();
      if (stLow && stLow !== "aktif" && stLow !== "active" && stLow !== "on" && stLow !== "enabled") {
        return {
          valid: false,
          authExpired: true,
          message: "Akun Anda dinonaktifkan oleh Admin. Akses ditolak."
        };
      }
      var realRole = (String(row[mapCol.role] || "").trim().toLowerCase() === "admin") ? "Admin" : "Karyawan";
      if (wajibAdmin && realRole !== "Admin") {
        return {
          valid: false,
          authExpired: false,
          message: "Akses ditolak! Fitur ini hanya diizinkan untuk Admin / Pengawas."
        };
      }
      return {
        valid: true,
        user: {
          id: rowId,
          nama: String(row[mapCol.nama] || "").trim(),
          divisi: String(row[mapCol.divisi] || "").trim(),
          jabatan: String(row[mapCol.jabatan] || "").trim(),
          noWhatsApp: String(row[mapCol.wa] || "").trim(),
          role: realRole
        }
      };
    }
  }

  return {
    valid: false,
    authExpired: true,
    message: "Akun tidak lagi terdaftar di database. Silakan login ulang."
  };
}

/**
 * Helper: Pemetaan Kolom Fleksibel DataKaryawan
 */
function deteksiKolomKaryawan_(headerRow) {
  var mapCol = {
    id: COL_KARYAWAN.ID,
    nama: COL_KARYAWAN.NAMA,
    pass: COL_KARYAWAN.PASSWORD,
    divisi: COL_KARYAWAN.DIVISI,
    jabatan: COL_KARYAWAN.JABATAN,
    wa: COL_KARYAWAN.WHATSAPP,
    role: COL_KARYAWAN.ROLE,
    status: COL_KARYAWAN.STATUS
  };
  for (var c = 0; c < headerRow.length; c++) {
    var hName = String(headerRow[c] || "").toLowerCase().trim().replace(/[\s_]/g, "");
    if (hName === "id" || hName === "nik" || hName === "idkaryawan" || hName === "idpersonel") mapCol.id = c;
    else if (hName === "nama" || hName === "namalengkap") mapCol.nama = c;
    else if (hName === "password" || hName === "pin" || hName === "pass" || hName === "katasandi") mapCol.pass = c;
    else if (hName === "divisi" || hName === "unit" || hName === "bagian") mapCol.divisi = c;
    else if (hName === "jabatan" || hName === "pangkat" || hName === "posisi") mapCol.jabatan = c;
    else if (hName === "nowhatsapp" || hName === "whatsapp" || hName === "wa" || hName === "nohp") mapCol.wa = c;
    else if (hName === "role" || hName === "peran" || hName === "level") mapCol.role = c;
    else if (hName === "status" || hName === "statusakun") mapCol.status = c;
  }
  return mapCol;
}

/**
 * API: Ambil Pengaturan Publik Sistem (untuk layar login & inisialisasi)
 */
function apiGetPublicConfig() {
  try {
    var cfg = getPengaturanObj();
    return {
      success: true,
      config: {
        NamaInstansi: cfg.NamaInstansi,
        LokasiKantorLat: cfg.LokasiKantorLat,
        LokasiKantorLng: cfg.LokasiKantorLng,
        RadiusMeter: cfg.RadiusMeter,
        StandarKerjaLapanganMenit: cfg.StandarKerjaLapanganMenit,
        StandarKerjaSekwanMenit: cfg.StandarKerjaSekwanMenit,
        IstirahatMenit: cfg.IstirahatMenit,
        BackgroundLoginURL: cfg.BackgroundLoginURL || ""
      }
    };
  } catch (e) {
    return { success: false, message: e.message };
  }
}

/**
 * API: Login & Otentikasi Pengguna (Multi-Identitas + Terbit Token Sesi)
 */
function apiLogin(param1, param2) {
  try {
    var userId = "";
    var password = "";

    if (typeof param1 === "object" && param1 !== null) {
      userId = String(param1.userId || param1.id || "").trim();
      password = String(param1.password || param1.pass || "").trim();
    } else {
      userId = String(param1 || "").trim();
      password = String(param2 || "").trim();
    }

    if (!userId || !password) {
      return { success: false, message: "ID Pengguna / NIK dan Password wajib diisi." };
    }

    var sheet = getSheet("DataKaryawan");
    var data = sheet.getDataRange().getDisplayValues();

    if (!data || data.length <= 1) {
      inisialisasiSistemTrisula();
      data = sheet.getDataRange().getDisplayValues();
      if (!data || data.length <= 1) {
        return { success: false, message: "Tabel DataKaryawan masih kosong di Spreadsheet." };
      }
    }

    var mapCol = deteksiKolomKaryawan_(data[0]);
    var inputCleanId = userId.toLowerCase();
    var inputCleanWa = userId.replace(/[^0-9]/g, "");
    var userFound = false;

    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      if (!row || row.length === 0) continue;

      var rawId = String(row[mapCol.id] || "").trim();
      if (!rawId) continue;

      var rawNama = String(row[mapCol.nama] || "").trim();
      var rawPass = String(row[mapCol.pass] || "").trim();
      var rawStatus = String(row[mapCol.status] || "").trim();
      var rawRole = String(row[mapCol.role] || "").trim();
      var rawWa = String(row[mapCol.wa] || "").trim().replace(/[^0-9]/g, "");

      var isMatch = (rawId.toLowerCase() === inputCleanId) ||
                    (rawNama.toLowerCase() === inputCleanId) ||
                    (inputCleanWa.length >= 8 && rawWa === inputCleanWa);

      if (isMatch) {
        userFound = true;
        if (rawPass !== password && rawPass !== "") {
          return { success: false, message: "Password / PIN yang Anda masukkan salah untuk akun '" + rawId + "' (" + rawNama + ")." };
        }

        var stLow = rawStatus.toLowerCase();
        if (stLow && stLow !== "aktif" && stLow !== "active" && stLow !== "on" && stLow !== "enabled") {
          return {
            success: false,
            message: "Akun Anda saat ini berstatus '" + rawStatus + "'. Hubungi Komandan/Admin untuk pengaktifan."
          };
        }

        var normalizedRole = (rawRole.toLowerCase() === "admin") ? "Admin" : "Karyawan";
        var userProfile = {
          id: rawId,
          nama: rawNama,
          divisi: String(row[mapCol.divisi] || "").trim(),
          jabatan: String(row[mapCol.jabatan] || "").trim(),
          noWhatsApp: String(row[mapCol.wa] || "").trim(),
          role: normalizedRole
        };

        var sessionToken = buatSesiServer_(userProfile);
        userProfile.sessionToken = sessionToken;

        return {
          success: true,
          message: "Akses Diterima. Selamat datang, " + userProfile.nama,
          sessionToken: sessionToken,
          user: userProfile,
          config: getPengaturanObj()
        };
      }
    }

    if (!userFound) {
      return {
        success: false,
        message: "ID '" + userId + "' tidak ditemukan di database. Pastikan ID/NIK/Nama/No WA sudah benar atau hubungi Admin."
      };
    }

    return { success: false, message: "Kombinasi ID atau Password tidak cocok." };
  } catch (error) {
    return { success: false, message: "Terjadi gangguan sistem login: " + error.message };
  }
}

/**
 * API: Logout & Hapus Sesi Server-Side
 */
function apiLogout(sessionToken) {
  try {
    if (sessionToken) {
      var key = "SESI_" + String(sessionToken).trim();
      try { CacheService.getScriptCache().remove(key); } catch (e) {}
      try { getTrisulaProperties_().deleteProperty(key); } catch (e2) {}
    }
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

/**
 * API: Muat Konfigurasi Awal & Status Presensi Hari Ini (Terautentikasi Sesi)
 */
function apiGetInitialData(userId, sessionToken) {
  try {
    var auth = verifikasiSesiServer_(sessionToken, false, userId);
    if (!auth.valid) {
      return { success: false, authExpired: auth.authExpired, message: auth.message };
    }
    var verifiedUserId = auth.user.id;

    var config = getPengaturanObj();
    var nowObj = new Date();
    var todayStr = Utilities.formatDate(nowObj, "Asia/Jakarta", "yyyy-MM-dd");
    var nowTimeWib = Utilities.formatDate(nowObj, "Asia/Jakarta", "HH:mm:ss");
    var yesterdayObj = new Date(nowObj.getTime() - 24 * 60 * 60 * 1000);
    var yesterdayStr = Utilities.formatDate(yesterdayObj, "Asia/Jakarta", "yyyy-MM-dd");
    var maxShiftPerHari = parseInt(config.MaxShiftPerHari || "2", 10);

    var sheetPresensi = getSheet("LogPresensi");
    var presensiData = sheetPresensi.getDataRange().getDisplayValues();
    var sesiHariIni = [];
    var sesiAktif = null;
    var sesiKemarinBelumPulang = null;
    var riwayatPribadi = [];

    for (var i = presensiData.length - 1; i >= 1; i--) {
      var row = presensiData[i];
      if (String(row[COL_PRESENSI.KARYAWAN_ID] || "").trim() === verifiedUserId) {
        var rowTgl = normalisasiTanggalYmd(row[COL_PRESENSI.TANGGAL]);
        var jm = normalisasiJamHms(row[COL_PRESENSI.JAM_MASUK]);
        var jp = normalisasiJamHms(row[COL_PRESENSI.JAM_PULANG]);
        var shf = String(row[COL_PRESENSI.SHIFT] || "Shift 1").trim();

        if (rowTgl === todayStr && jm) {
          var itemSesi = {
            logId: row[COL_PRESENSI.LOG_ID],
            tanggal: rowTgl,
            shift: shf,
            jamMasuk: jm,
            jamMasukEpochMs: parseWaktuWibKeEpochMs(rowTgl, jm),
            standarMinimalMenit: getStandarMinimalMenitShift(shf, config),
            fotoMasuk: row[COL_PRESENSI.FOTO_MASUK],
            statusMasuk: row[COL_PRESENSI.STATUS_MASUK],
            jamPulang: jp,
            fotoPulang: row[COL_PRESENSI.FOTO_PULANG],
            statusPulang: row[COL_PRESENSI.STATUS_PULANG],
            totalJam: row[COL_PRESENSI.TOTAL_JAM],
            statusApprovalPulang: row[COL_PRESENSI.STATUS_APPROVAL_PULANG] || "",
            isLintasHari: false
          };
          sesiHariIni.unshift(itemSesi);
          if (!itemSesi.jamPulang) {
            sesiAktif = itemSesi;
          }
        } else if (rowTgl === yesterdayStr) {
          if (!jp && jm) {
            if (!sesiKemarinBelumPulang) {
              sesiKemarinBelumPulang = {
                logId: row[COL_PRESENSI.LOG_ID],
                tanggal: rowTgl,
                shift: shf,
                jamMasuk: jm,
                jamMasukEpochMs: parseWaktuWibKeEpochMs(rowTgl, jm),
                standarMinimalMenit: getStandarMinimalMenitShift(shf, config),
                fotoMasuk: row[COL_PRESENSI.FOTO_MASUK],
                statusMasuk: row[COL_PRESENSI.STATUS_MASUK],
                jamPulang: "",
                fotoPulang: "",
                statusPulang: "",
                totalJam: "",
                statusApprovalPulang: "",
                isLintasHari: true
              };
            }
          }
        }

        if (riwayatPribadi.length < 25) {
          riwayatPribadi.push({
            logId: row[COL_PRESENSI.LOG_ID],
            tanggal: rowTgl || row[COL_PRESENSI.TANGGAL],
            shift: shf,
            jamMasuk: jm || row[COL_PRESENSI.JAM_MASUK],
            statusMasuk: row[COL_PRESENSI.STATUS_MASUK],
            jamPulang: jp || row[COL_PRESENSI.JAM_PULANG],
            statusPulang: row[COL_PRESENSI.STATUS_PULANG],
            totalJam: row[COL_PRESENSI.TOTAL_JAM],
            statusApprovalPulang: row[COL_PRESENSI.STATUS_APPROVAL_PULANG] || ""
          });
        }
      }
    }

    if (!sesiAktif && sesiKemarinBelumPulang) {
      var durasiSemalamMenit = hitungDurasiMenitLintasTanggal(yesterdayStr, sesiKemarinBelumPulang.jamMasuk, todayStr, nowTimeWib);
      if (sesiKemarinBelumPulang.shift === "Shift 3" || (durasiSemalamMenit >= 0 && durasiSemalamMenit < 1080)) {
        sesiAktif = sesiKemarinBelumPulang;
      }
    }

    var canMasuk = (sesiHariIni.length < maxShiftPerHari) && (!sesiAktif);
    var canPulang = (sesiAktif !== null);
    var checkInStatus = canPulang ? "SUDAH_CHECKIN" : (sesiHariIni.length >= maxShiftPerHari ? "KUOTA_PENUH" : "BELUM_CHECKIN");

    return {
      success: true,
      config: config,
      todayStr: todayStr,
      yesterdayStr: yesterdayStr,
      serverNowMs: nowObj.getTime(),
      serverTimeWib: nowTimeWib,
      checkInStatus: checkInStatus,
      sesiHariIni: sesiHariIni,
      sesiAktif: sesiAktif,
      presensiHariIni: sesiAktif || (sesiHariIni.length > 0 ? sesiHariIni[sesiHariIni.length - 1] : null),
      canMasuk: canMasuk,
      canPulang: canPulang,
      totalSesiHariIni: sesiHariIni.length,
      maxShiftPerHari: maxShiftPerHari,
      riwayatPribadi: riwayatPribadi
    };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

/**
 * Helper: Formula Jarak Haversine (Meter)
 */
function hitungJarakMeter(lat1, lon1, lat2, lon2) {
  var R = 6371000;
  var dLat = (lat2 - lat1) * Math.PI / 180;
  var dLon = (lon2 - lon1) * Math.PI / 180;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
          Math.sin(dLon / 2) * Math.sin(dLon / 2);
  var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Helper: Unggah Base64 ke Google Drive sesuai jenisBerkas & Mengembalikan URL Thumbnail
 */
function uploadBase64ToDrive(base64Data, namaFile, folderIdTarget, jenisBerkas) {
  try {
    if (!base64Data || base64Data.indexOf(",") === -1) {
      Logger.log("Upload gagal: base64Data kosong/tidak valid.");
      return "";
    }

    var parts = base64Data.split(",");
    if (!parts[1] || parts[1].length < 100) {
      Logger.log("Upload gagal: data base64 terlalu pendek.");
      return "";
    }

    var contentType = parts[0].split(";")[0].replace("data:", "");
    var decoded     = Utilities.base64Decode(parts[1]);
    var blob        = Utilities.newBlob(decoded, contentType, namaFile);

    var folder = null;
    var jenis  = (jenisBerkas || "").toString().toUpperCase();
    var config = {};
    try { config = getPengaturanObj(); } catch (cfgErr) { config = {}; }

    var subFolderIdMap = {
      "MASUK":    config.FolderMasukID    || "",
      "PULANG":   config.FolderPulangID   || "",
      "SURAT":    config.FolderSuratID    || "",
      "DISIPLIN": config.FolderDisiplinID || "",
      "ARSIP":    config.FolderArsipID    || ""
    };

    var targetSubId = subFolderIdMap[jenis] || subFolderIdMap["ARSIP"] || "";
    if (targetSubId && targetSubId.trim() !== "") {
      try {
        folder = DriveApp.getFolderById(targetSubId.trim());
      } catch (sfErr) {
        folder = null;
      }
    }

    if (!folder && folderIdTarget && String(folderIdTarget).trim() !== "") {
      try {
        folder = DriveApp.getFolderById(String(folderIdTarget).trim());
      } catch (fErr) {
        folder = null;
      }
    }

    if (!folder) {
      try {
        var itr = DriveApp.getFoldersByName("TRISULA_COMMANDO_UPLOADS");
        if (itr.hasNext()) folder = itr.next();
      } catch (searchErr) {}
    }

    if (!folder) {
      try {
        var autoRes = siapkanStrukturFolderDrive(getOrCreateTrisulaSpreadsheet());
        if (autoRes.success && autoRes.folderId) {
          var newSubId = autoRes.folderArsipId || "";
          if (jenis === "MASUK")    newSubId = autoRes.folderMasukId;
          if (jenis === "PULANG")   newSubId = autoRes.folderPulangId;
          if (jenis === "SURAT")    newSubId = autoRes.folderSuratId;
          if (jenis === "DISIPLIN") newSubId = autoRes.folderDisiplinId;

          if (newSubId) {
            try { folder = DriveApp.getFolderById(newSubId.trim()); } catch (e) { folder = null; }
          }
          if (!folder) {
            try { folder = DriveApp.getFolderById(autoRes.folderId); } catch (e) { folder = null; }
          }
        }
      } catch (autoErr) {}
    }

    if (!folder) folder = DriveApp.getRootFolder();

    var file = folder.createFile(blob);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {
      Logger.log("Sharing publik file dibatasi domain: " + shareErr.message);
    }

    return "https://drive.google.com/thumbnail?id=" + file.getId() + "&sz=w1000";
  } catch (err) {
    Logger.log("FATAL: Gagal upload Drive: " + err.message + " | File: " + namaFile);
    return "";
  }
}

/**
 * API: Submit Absen Masuk & Pulang Selfie + Lokasi (LockService + Validasi Server-Side Ketat)
 */
function apiSubmitPresensi(payload) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(12000);
  } catch (e) {
    return { success: false, message: "Sistem sibuk memproses presensi lain. Silakan coba kembali." };
  }

  try {
    if (!payload || typeof payload !== "object") {
      return { success: false, message: "Payload presensi tidak valid." };
    }

    // Validasi Identitas & Sesi di Server (tidak mempercayai userId mentah dari browser)
    var auth = verifikasiSesiServer_(payload.sessionToken, false, payload.userId);
    if (!auth.valid) {
      return { success: false, authExpired: auth.authExpired, message: auth.message };
    }

    var userId = auth.user.id;
    var userNama = auth.user.nama;
    var userDivisi = auth.user.divisi;

    var jenisAksi = payload.jenisAksi; // "MASUK" atau "PULANG"
    var shift = String(payload.shift || "Shift 1").trim();
    var isSekwanUser = String(userDivisi || "").toLowerCase().indexOf("sekwan") !== -1;
    if (jenisAksi === "MASUK") {
      if (!isSekwanUser && shift === "Shift Sekwan") {
        return {
          success: false,
          message: "Shift Sekwan khusus personel Divisi Sekwan. Personel " + userDivisi + " wajib memilih Shift 1, Shift 2, atau Shift 3."
        };
      }
      if (isSekwanUser && shift !== "Shift Sekwan") {
        return {
          success: false,
          message: "Personel Divisi Sekwan wajib memilih Shift Sekwan."
        };
      }
    }
    var userLat = parseFloat(String(payload.latitude).replace(/,/g, ".").trim());
    var userLng = parseFloat(String(payload.longitude).replace(/,/g, ".").trim());
    var fotoBase64 = payload.fotoBase64 || "";
    var alasanTerlambat = String(payload.alasanTerlambat || "").trim();
    var alasanLuarRadius = String(payload.alasanLuarRadius || "").trim();
    var alasanPulangCepat = String(payload.alasanPulangCepat || "").trim();

    if (!fotoBase64 || fotoBase64.indexOf("data:image/") !== 0) {
      return { success: false, message: "Foto selfie verifikasi wajib diambil menggunakan kamera!" };
    }

    // Validasi Koordinat GPS Server-Side
    if (isNaN(userLat) || isNaN(userLng) || (userLat === 0 && userLng === 0) ||
        userLat < -90 || userLat > 90 || userLng < -180 || userLng > 180) {
      return {
        success: false,
        message: "Koordinat GPS tidak terbaca atau tidak valid! Pastikan izin lokasi HP aktif dan tekan tombol Kalibrasi GPS."
      };
    }

    var config = getPengaturanObj();
    var nowObj = new Date();
    var todayStr = Utilities.formatDate(nowObj, "Asia/Jakarta", "yyyy-MM-dd");
    var nowTimeStr = Utilities.formatDate(nowObj, "Asia/Jakarta", "HH:mm:ss");

    var jarak = hitungJarakMeter(userLat, userLng, config.LokasiKantorLat, config.LokasiKantorLng);
    var diLuarRadius = jarak > config.RadiusMeter;

    if (diLuarRadius && !alasanLuarRadius) {
      return {
        success: false,
        message: "Posisi Anda (" + jarak + "m) berada di luar batas radius (" + config.RadiusMeter + "m). Wajib mengisi alasan penugasan luar!"
      };
    }
    if (!diLuarRadius) {
      alasanLuarRadius = "";
    }

    var sheetPresensi = getSheet("LogPresensi");
    var presensiData = sheetPresensi.getDataRange().getDisplayValues();

    var jadwalShift = getTargetJadwalShift(config, shift);
    var targetJamMasuk = jadwalShift.mulai;
    var maxShiftPerHari = parseInt(config.MaxShiftPerHari || "2", 10);
    var sesiHariIni = [];
    var sesiAktif = null;
    var sesiKemarinBelumPulang = null;
    var yesterdayObj = new Date(nowObj.getTime() - 24 * 60 * 60 * 1000);
    var yesterdayStr = Utilities.formatDate(yesterdayObj, "Asia/Jakarta", "yyyy-MM-dd");

    for (var i = 1; i < presensiData.length; i++) {
      if (String(presensiData[i][COL_PRESENSI.KARYAWAN_ID] || "").trim() === userId) {
        var rowTglNorm = normalisasiTanggalYmd(presensiData[i][COL_PRESENSI.TANGGAL]);
        var rowJamMasukNorm = normalisasiJamHms(presensiData[i][COL_PRESENSI.JAM_MASUK]);
        var rowJamPulangNorm = normalisasiJamHms(presensiData[i][COL_PRESENSI.JAM_PULANG]);
        var rowShift = String(presensiData[i][COL_PRESENSI.SHIFT] || "Shift 1").trim();

        if (rowTglNorm === todayStr && rowJamMasukNorm) {
          var sItem = {
            rowIndex: i + 1,
            logId: presensiData[i][COL_PRESENSI.LOG_ID],
            shift: rowShift,
            jamMasuk: rowJamMasukNorm,
            jamPulang: rowJamPulangNorm,
            tanggal: rowTglNorm,
            isLintasHari: false
          };
          sesiHariIni.push(sItem);
          if (!sItem.jamPulang) {
            sesiAktif = sItem;
          }
        } else if (rowTglNorm === yesterdayStr) {
          if (!rowJamPulangNorm && rowJamMasukNorm) {
            sesiKemarinBelumPulang = {
              rowIndex: i + 1,
              logId: presensiData[i][COL_PRESENSI.LOG_ID],
              shift: rowShift,
              jamMasuk: rowJamMasukNorm,
              jamPulang: "",
              tanggal: yesterdayStr,
              isLintasHari: true
            };
          }
        }
      }
    }

    if (!sesiAktif && sesiKemarinBelumPulang) {
      var durasiSemalam = hitungDurasiMenitLintasTanggal(yesterdayStr, sesiKemarinBelumPulang.jamMasuk, todayStr, nowTimeStr);
      if (sesiKemarinBelumPulang.shift === "Shift 3" || (durasiSemalam >= 0 && durasiSemalam < 1080)) {
        sesiAktif = sesiKemarinBelumPulang;
      }
    }

    // --- PROSES ABSEN MASUK ---
    if (jenisAksi === "MASUK") {
      if (sesiAktif) {
        var infoSesiMasuk = sesiAktif.isLintasHari
          ? (" (Masuk kemarin " + sesiAktif.tanggal + " jam " + sesiAktif.jamMasuk + ")")
          : (" (Jam Masuk: " + sesiAktif.jamMasuk + ")");
        return {
          success: false,
          message: "Anda masih memiliki sesi " + sesiAktif.shift + " yang belum Absen Pulang" + infoSesiMasuk + "."
        };
      }

      if (sesiHariIni.length >= maxShiftPerHari) {
        return {
          success: false,
          message: "Kuota maksimal " + maxShiftPerHari + " sesi shift untuk hari ini (" + todayStr + ") sudah terpenuhi."
        };
      }

      var statusMasuk = "Tepat Waktu";
      var terlambatMenit = hitungKeterlambatanMenit(targetJamMasuk, nowTimeStr.substring(0, 5), shift === "Shift 3");
      if (terlambatMenit > 0) {
        statusMasuk = "Terlambat";
        if (!alasanTerlambat) {
          return {
            success: false,
            message: "Waktu masuk Anda (" + nowTimeStr.substring(0, 5) + ") melampaui jadwal " + shift + " (" + targetJamMasuk + "). Wajib mengisi alasan keterlambatan!"
          };
        }
      } else {
        alasanTerlambat = "";
      }

      var noSesi = sesiHariIni.length + 1;
      var namaFileMasuk = "MASUK_S" + noSesi + "_" + userId + "_" + todayStr + "_" + nowObj.getTime() + ".jpg";
      var urlFotoMasuk = uploadBase64ToDrive(fotoBase64, namaFileMasuk, config.DriveFolderID, "MASUK");
      var logId = generateSequentialId_(sheetPresensi, COL_PRESENSI.LOG_ID, "LOG-" + todayStr.replace(/-/g, "") + "-");

      var rowBaru = [
        logId, todayStr, userId, userNama, userDivisi, shift,
        nowTimeStr, urlFotoMasuk, userLat + ", " + userLng, jarak + " m", statusMasuk, alasanTerlambat, alasanLuarRadius,
        "", "", "", "", "", "", "",
        "", "", "", ""
      ];

      sheetPresensi.appendRow(rowBaru);
      SpreadsheetApp.flush();

      var labelSesi = noSesi === 1 ? "Sesi 1" : ("Sesi " + noSesi + " (Shift Lanjutan)");
      var infoFotoMasuk = urlFotoMasuk ? "" : " (Peringatan: Foto selfie gagal tersimpan ke Drive)";
      return {
        success: true,
        message: "Absen Masuk " + labelSesi + " Berhasil! Status: " + statusMasuk + " (" + nowTimeStr + ")" + infoFotoMasuk,
        data: {
          logId: logId,
          tanggal: todayStr,
          jamMasuk: nowTimeStr,
          jamMasukEpochMs: parseWaktuWibKeEpochMs(todayStr, nowTimeStr),
          standarMinimalMenit: getStandarMinimalMenitShift(shift, config),
          statusMasuk: statusMasuk,
          fotoMasuk: urlFotoMasuk,
          sesiKe: noSesi
        }
      };
    }

    // --- PROSES ABSEN PULANG ---
    if (jenisAksi === "PULANG") {
      if (!sesiAktif) {
        if (sesiHariIni.length === 0) {
          return { success: false, message: "Anda belum melakukan Absen Masuk hari ini. Wajib absen masuk terlebih dahulu!" };
        } else {
          return { success: false, message: "Seluruh sesi presensi Anda hari ini (" + sesiHariIni.length + " shift) telah selesai." };
        }
      }

      var targetRowIndex = sesiAktif.rowIndex;
      var jamMasukTercatat = normalisasiJamHms(sheetPresensi.getRange(targetRowIndex, COL_PRESENSI.JAM_MASUK + 1).getDisplayValue()) || sesiAktif.jamMasuk;
      var shiftTercatat = String(sheetPresensi.getRange(targetRowIndex, COL_PRESENSI.SHIFT + 1).getDisplayValue() || shift).trim();
      var tanggalTercatat = normalisasiTanggalYmd(sheetPresensi.getRange(targetRowIndex, COL_PRESENSI.TANGGAL + 1).getDisplayValue()) || sesiAktif.tanggal || todayStr;
      var isLintasHari = sesiAktif.isLintasHari || (tanggalTercatat !== todayStr);

      if (!jamMasukTercatat) {
        return {
          success: false,
          message: "Data waktu check-in di database tidak terbaca valid. Muat ulang aplikasi dan hubungi pengawas."
        };
      }

      var jadwalPulangShift = getTargetJadwalShift(config, shiftTercatat);
      var durasiMenit = hitungDurasiMenitLintasTanggal(tanggalTercatat, jamMasukTercatat, todayStr, nowTimeStr);
      if (durasiMenit < 0) durasiMenit = 0;
      var durasiJam = formatDurasiJamKerja(durasiMenit);
      var standarMinimalMenit = getStandarMinimalMenitShift(shiftTercatat, config);

      var sisaMenitJadwal = hitungSisaMenitJadwalPulang(
        tanggalTercatat,
        jamMasukTercatat,
        jadwalPulangShift.mulai,
        jadwalPulangShift.selesai,
        todayStr,
        nowTimeStr
      );

      var belumPenuhSekwan = (shiftTercatat === "Shift Sekwan" && durasiMenit < standarMinimalMenit);
      var statusPulang = "Selesai Shift";
      var statusApprovalPulang = "Otomatis Sah";
      var lemburMenit = (sisaMenitJadwal < -15) ? Math.abs(sisaMenitJadwal) : 0;

      if (durasiMenit < 60) {
        statusPulang = "Pulang Darurat (" + durasiJam + ")";
        statusApprovalPulang = "Menunggu Persetujuan Pengawas";
        if (!alasanPulangCepat) {
          return {
            success: false,
            message: "DURASI KERJA BELUM MEMENUHI STANDAR! Anda baru bertugas " + durasiJam + ". Wajib mengisi alasan kepulangan darurat yang sebenarnya!"
          };
        }
      } else if (sisaMenitJadwal > 0 || belumPenuhSekwan) {
        var infoKurang = "";
        if (sisaMenitJadwal > 0) {
          infoKurang = formatDurasiJamKerja(sisaMenitJadwal) + " dari jadwal " + jadwalPulangShift.selesai + " WIB";
        } else {
          infoKurang = formatDurasiJamKerja(standarMinimalMenit - durasiMenit) + " dari standar minimal";
        }
        statusPulang = "Pulang Cepat (" + durasiJam + ")";
        statusApprovalPulang = "Menunggu Persetujuan Pengawas";
        if (!alasanPulangCepat) {
          return {
            success: false,
            message: "WAKTU KERJA BELUM MEMENUHI STANDAR (" + infoKurang + "). Wajib mengisi alasan kepulangan lebih awal!"
          };
        }
      } else {
        statusPulang = "Selesai Shift";
        statusApprovalPulang = "Otomatis Sah";
        alasanPulangCepat = "";
      }

      var tglFile = isLintasHari ? (tanggalTercatat + "_sd_" + todayStr) : todayStr;
      var namaFilePulang = "PULANG_" + userId + "_" + tglFile + "_" + nowObj.getTime() + ".jpg";
      var urlFotoPulang = uploadBase64ToDrive(fotoBase64, namaFilePulang, config.DriveFolderID, "PULANG");

      sheetPresensi.getRange(targetRowIndex, COL_PRESENSI.JAM_PULANG + 1).setValue(nowTimeStr);
      sheetPresensi.getRange(targetRowIndex, COL_PRESENSI.FOTO_PULANG + 1).setValue(urlFotoPulang);
      sheetPresensi.getRange(targetRowIndex, COL_PRESENSI.LOKASI_PULANG + 1).setValue(userLat + ", " + userLng);
      sheetPresensi.getRange(targetRowIndex, COL_PRESENSI.JARAK_PULANG + 1).setValue(jarak + " m");
      sheetPresensi.getRange(targetRowIndex, COL_PRESENSI.STATUS_PULANG + 1).setValue(statusPulang);
      sheetPresensi.getRange(targetRowIndex, COL_PRESENSI.ALASAN_PULANG_CEPAT + 1).setValue(alasanPulangCepat);
      sheetPresensi.getRange(targetRowIndex, COL_PRESENSI.TOTAL_JAM + 1).setValue(durasiJam);
      sheetPresensi.getRange(targetRowIndex, COL_PRESENSI.STATUS_APPROVAL_PULANG + 1).setValue(statusApprovalPulang);

      SpreadsheetApp.flush();

      var infoFotoPulang = urlFotoPulang ? "" : " (Peringatan: Foto pulang gagal tersimpan ke Drive)";
      var infoLembur = lemburMenit > 0 ? (" | Lembur: +" + formatDurasiJamKerja(lemburMenit)) : "";
      var labelShift = shiftTercatat + (isLintasHari ? " Lintas Hari" : "");
      return {
        success: true,
        message: "Absen Pulang Berhasil (" + labelShift + ")! Status: " + statusPulang + " (Total Jam: " + durasiJam + infoLembur + ")" + infoFotoPulang,
        data: {
          jamPulang: nowTimeStr,
          statusPulang: statusPulang,
          fotoPulang: urlFotoPulang,
          totalJam: durasiJam,
          lemburMenit: lemburMenit,
          isLintasHari: isLintasHari
        }
      };
    }

    return { success: false, message: "Jenis aksi presensi tidak valid." };
  } catch (error) {
    return { success: false, message: "Gagal memproses presensi: " + error.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Helper: Ambil Jadwal Target Masuk & Pulang per Shift dari Config
 */
function getTargetJadwalShift(config, shift) {
  var targetJamMasuk = config.Shift1Mulai || "06:30";
  var targetJamPulang = config.Shift1Selesai || "14:30";
  if (shift === "Shift 2") {
    targetJamMasuk = config.Shift2Mulai || "14:30";
    targetJamPulang = config.Shift2Selesai || "22:30";
  } else if (shift === "Shift 3") {
    targetJamMasuk = config.Shift3Mulai || "22:30";
    targetJamPulang = config.Shift3Selesai || "06:30";
  } else if (shift === "Shift Sekwan") {
    targetJamMasuk = config.ShiftSekwanMulai || "07:30";
    targetJamPulang = config.ShiftSekwanSelesai || "16:30";
  }
  return { mulai: targetJamMasuk, selesai: targetJamPulang };
}

/**
 * Helper: Standar Minimal Menit Kerja Per Shift (Konfigurabel dari PengaturanSistem)
 */
function getStandarMinimalMenitShift(shift, config) {
  var cfg = config || {};
  if (String(shift || "").trim() === "Shift Sekwan") {
    return parseInt(cfg.StandarKerjaSekwanMenit || "540", 10) || 540;
  }
  return parseInt(cfg.StandarKerjaLapanganMenit || "480", 10) || 480;
}

/**
 * Helper: Normalisasi String Tanggal ke YYYY-MM-DD
 */
function normalisasiTanggalYmd(tglStr) {
  var s = String(tglStr || "").trim();
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.substring(0, 10);
  var m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (m) {
    return m[3] + "-" + String(m[2]).padStart(2, "0") + "-" + String(m[1]).padStart(2, "0");
  }
  return s;
}

/**
 * Helper: Normalisasi String Jam ke HH:mm:ss (Kebal Titik Locale Indonesia)
 */
function normalisasiJamHms(jamStr) {
  var s = String(jamStr || "").trim();
  if (!s || s === "-") return "";
  s = s.replace(/\./g, ":");
  var m = s.match(/(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/);
  if (!m) return "";
  return String(parseInt(m[1], 10) || 0).padStart(2, "0") + ":" +
         String(parseInt(m[2], 10) || 0).padStart(2, "0") + ":" +
         String(parseInt(m[3], 10) || 0).padStart(2, "0");
}

/**
 * Helper: Konversi Tanggal + Jam WIB ke Epoch Milliseconds
 */
function parseWaktuWibKeEpochMs(tglStr, jamStr) {
  var ymd = normalisasiTanggalYmd(tglStr);
  var hms = normalisasiJamHms(jamStr);
  if (!ymd || !hms) return 0;
  var dP = ymd.split("-");
  var tP = hms.split(":");
  if (dP.length !== 3 || tP.length < 2) return 0;
  var utcMs = Date.UTC(
    parseInt(dP[0], 10),
    parseInt(dP[1], 10) - 1,
    parseInt(dP[2], 10),
    parseInt(tP[0], 10) || 0,
    parseInt(tP[1], 10) || 0,
    parseInt(tP[2], 10) || 0
  );
  return utcMs - (7 * 3600000);
}

/**
 * Helper: Hitung Durasi Kerja Akurat (Menit) Berbasis Tanggal + Jam WIB (Lintas Tengah Malam)
 */
function hitungDurasiMenitLintasTanggal(tglMasuk, jamMasuk, tglPulang, jamPulang) {
  var msMasuk = parseWaktuWibKeEpochMs(tglMasuk, jamMasuk);
  var msPulang = parseWaktuWibKeEpochMs(tglPulang, jamPulang);
  if (msMasuk > 0 && msPulang > 0) {
    var diffMin = Math.floor((msPulang - msMasuk) / 60000);
    return diffMin >= 0 ? diffMin : 0;
  }
  return hitungDurasiMenitTotal(jamMasuk, jamPulang);
}

/**
 * Helper: Format Durasi Menit ke "Xj Ym"
 */
function formatDurasiJamKerja(totalMenit) {
  var m = Math.max(0, parseInt(totalMenit, 10) || 0);
  return Math.floor(m / 60) + "j " + (m % 60) + "m";
}

function parseTanggalKeEpochHari(tglStr) {
  var ymd = normalisasiTanggalYmd(tglStr);
  if (/^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
    var p = ymd.split("-");
    return Math.floor(Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10)) / 86400000);
  }
  return null;
}

function parseJamKeMenit(jamStr) {
  var hms = normalisasiJamHms(jamStr) || "00:00:00";
  var p = hms.split(":");
  return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
}

function hitungSisaMenitJadwalPulang(tanggalMasukStr, jamMasukStr, targetJamMasuk, targetJamPulang, todayStr, nowTimeStr) {
  var mTargetMasuk = parseJamKeMenit(targetJamMasuk);
  var mTargetPulang = parseJamKeMenit(targetJamPulang);
  var mJamMasuk = parseJamKeMenit(jamMasukStr);
  var mNow = parseJamKeMenit(nowTimeStr);
  var hariMasuk = parseTanggalKeEpochHari(tanggalMasukStr);
  var hariSekarang = parseTanggalKeEpochHari(todayStr);
  var selisihHari = (hariMasuk !== null && hariSekarang !== null) ? (hariSekarang - hariMasuk) : 0;

  var offsetHariPulang = 0;
  if (mTargetPulang <= mTargetMasuk) {
    offsetHariPulang = (mJamMasuk < 720) ? 0 : 1;
  }
  return (offsetHariPulang * 1440 + mTargetPulang) - (selisihHari * 1440 + mNow);
}

function hitungKeterlambatanMenit(targetJamMasuk, jamMasuk, isShiftMalam) {
  var mA = parseJamKeMenit(targetJamMasuk);
  var mB = parseJamKeMenit(jamMasuk);
  if (isShiftMalam && mB < 720) mB += 1440;
  return mB - mA;
}

function hitungDurasiMenitTotal(jamMasuk, jamPulang) {
  try {
    var jM = normalisasiJamHms(jamMasuk);
    var jP = normalisasiJamHms(jamPulang);
    if (!jM || !jP) return 0;
    var diff = parseJamKeMenit(jP) - parseJamKeMenit(jM);
    return diff < 0 ? diff + 1440 : diff;
  } catch (e) {
    return 0;
  }
}

/**
 * API: Submit Pengajuan Izin / Sakit / Cuti
 */
function apiSubmitIzin(payload) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (e) {
    return { success: false, message: "Sistem sibuk, mohon coba kembali." };
  }

  try {
    var auth = verifikasiSesiServer_(payload.sessionToken, false, payload.userId);
    if (!auth.valid) {
      return { success: false, authExpired: auth.authExpired, message: auth.message };
    }

    var userId = auth.user.id;
    var userNama = auth.user.nama;
    var userDivisi = auth.user.divisi;
    var jenisIzin = payload.jenisIzin;
    var tglMulai = payload.tanggalMulai;
    var tglSelesai = payload.tanggalSelesai;
    var keterangan = String(payload.keterangan || "").trim();
    var lampiranBase64 = payload.lampiranBase64 || "";

    if (!jenisIzin || !tglMulai || !tglSelesai || !keterangan) {
      return { success: false, message: "Seluruh kolom pengajuan wajib diisi!" };
    }

    var config = getPengaturanObj();
    var sheetIzin = getSheet("PengajuanIzin");

    var dMulai = new Date(tglMulai);
    var dSelesai = new Date(tglSelesai);
    var diffTime = Math.abs(dSelesai - dMulai);
    var jumlahHari = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    if (isNaN(jumlahHari) || jumlahHari < 1) jumlahHari = 1;

    var urlLampiran = "";
    if (lampiranBase64) {
      var namaFile = "SURAT_" + jenisIzin.toUpperCase() + "_" + userId + "_" + new Date().getTime() + ".jpg";
      urlLampiran = uploadBase64ToDrive(lampiranBase64, namaFile, config.DriveFolderID, "SURAT");
    }

    var nowStr = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss");
    var monthCode = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyyMM");
    var izinId = generateSequentialId_(sheetIzin, COL_IZIN.IZIN_ID, "IZN-" + monthCode + "-");

    var rowBaru = [
      izinId, nowStr, userId, userNama, userDivisi, jenisIzin,
      tglMulai, tglSelesai, jumlahHari, keterangan, urlLampiran,
      "Menunggu Persetujuan", "", ""
    ];

    sheetIzin.appendRow(rowBaru);
    SpreadsheetApp.flush();

    var waMessage = "Lapor Komandan TRISULA COMMANDO,\n" +
                    "Nama: " + userNama + " (" + userId + ")\n" +
                    "Divisi: " + userDivisi + "\n" +
                    "Pengajuan: " + jenisIzin + " (" + jumlahHari + " Hari)\n" +
                    "Periode: " + tglMulai + " s/d " + tglSelesai + "\n" +
                    "Alasan: " + keterangan + "\n" +
                    (urlLampiran ? "Lampiran Surat: " + urlLampiran + "\n" : "") +
                    "Mohon arahan dan persetujuan. Terima kasih.";

    return {
      success: true,
      message: "Permohonan " + jenisIzin + " berhasil diajukan dengan ID: " + izinId,
      waLink: "https://wa.me/" + config.NomorWAAdmin + "?text=" + encodeURIComponent(waMessage)
    };
  } catch (error) {
    return { success: false, message: "Gagal mengajukan izin: " + error.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * API: Submit Laporan Pengaduan Kedisiplinan
 */
function apiSubmitPengaduan(payload) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (e) {
    return { success: false, message: "Sistem sibuk, mohon coba kembali." };
  }

  try {
    var auth = verifikasiSesiServer_(payload.sessionToken, false, payload.pelaporId);
    if (!auth.valid) {
      return { success: false, authExpired: auth.authExpired, message: auth.message };
    }

    var pelaporId = payload.isAnonim ? "ANONIM" : auth.user.id;
    var namaPelapor = payload.isAnonim ? "Identitas Dirahasiakan" : auth.user.nama;
    var terlaporId = String(payload.terlaporId || "").trim();
    var namaTerlapor = String(payload.namaTerlapor || "").trim();
    var divisiTerlapor = String(payload.divisiTerlapor || "").trim();
    var jenisPelanggaran = payload.jenisPelanggaran || "Lainnya";
    var tanggalKejadian = payload.tanggalKejadian || Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd");
    var lokasiKejadian = String(payload.lokasiKejadian || "").trim();
    var deskripsi = String(payload.deskripsi || "").trim();
    var buktiBase64 = payload.buktiBase64 || "";

    if (!namaTerlapor || !deskripsi) {
      return { success: false, message: "Nama personel terlapor dan kronologi kejadian wajib diisi!" };
    }

    var config = getPengaturanObj();
    var sheetDisiplin = getSheet("PengaduanDisiplin");

    var urlBukti = "";
    if (buktiBase64) {
      var namaFile = "BUKTI_DISIPLIN_" + new Date().getTime() + ".jpg";
      urlBukti = uploadBase64ToDrive(buktiBase64, namaFile, config.DriveFolderID, "DISIPLIN");
    }

    var nowStr = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss");
    var monthCode = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyyMM");
    var aduanId = generateSequentialId_(sheetDisiplin, COL_ADUAN.ADUAN_ID, "ADU-" + monthCode + "-");

    var rowBaru = [
      aduanId, nowStr, pelaporId, namaPelapor, terlaporId, namaTerlapor,
      divisiTerlapor, jenisPelanggaran, tanggalKejadian, lokasiKejadian, deskripsi,
      urlBukti, "Menunggu Peninjauan", "", "", ""
    ];

    sheetDisiplin.appendRow(rowBaru);
    SpreadsheetApp.flush();

    return {
      success: true,
      message: "Laporan kedisiplinan berhasil dicatat dengan ID: " + aduanId + ". Komando akan segera menginvestigasi.",
      aduanId: aduanId
    };
  } catch (error) {
    return { success: false, message: "Gagal mengirim pengaduan: " + error.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * API: Ambil Daftar Pengaduan Kedisiplinan (Khusus Admin)
 */
function apiGetPengaduanList(sessionToken) {
  try {
    var auth = verifikasiSesiServer_(sessionToken, true);
    if (!auth.valid) {
      return { success: false, authExpired: auth.authExpired, message: auth.message };
    }

    var sheet = getSheet("PengaduanDisiplin");
    var data = sheet.getDataRange().getDisplayValues();
    var list = [];
    var countPending = 0;
    var countSanksi = 0;

    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      var status = row[COL_ADUAN.STATUS_INVESTIGASI];
      if (status === "Menunggu Peninjauan" || status === "Dalam Investigasi") countPending++;
      else if (status === "Sanksi Diberikan") countSanksi++;

      list.push({
        aduanId: row[COL_ADUAN.ADUAN_ID],
        tanggalLapor: row[COL_ADUAN.TANGGAL_LAPOR],
        pelapor: row[COL_ADUAN.NAMA_PELAPOR] + " (" + row[COL_ADUAN.PELAPOR_ID] + ")",
        terlaporId: row[COL_ADUAN.TERLAPOR_ID],
        namaTerlapor: row[COL_ADUAN.NAMA_TERLAPOR],
        divisiTerlapor: row[COL_ADUAN.DIVISI_TERLAPOR],
        jenisPelanggaran: row[COL_ADUAN.JENIS_PELANGGARAN],
        tanggalKejadian: row[COL_ADUAN.TANGGAL_KEJADIAN],
        lokasiKejadian: row[COL_ADUAN.LOKASI_KEJADIAN],
        deskripsi: row[COL_ADUAN.DESKRIPSI],
        buktiFotoUrl: row[COL_ADUAN.BUKTI_FOTO_URL],
        statusInvestigasi: status,
        catatanSanksi: row[COL_ADUAN.CATATAN_SANKSI],
        diperiksaOleh: row[COL_ADUAN.DIPERIKSA_OLEH],
        waktuTindakLanjut: row[COL_ADUAN.WAKTU_TINDAK_LANJUT]
      });
    }

    return {
      success: true,
      summary: { totalAduan: list.length, countPending: countPending, countSanksi: countSanksi },
      list: list
    };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

/**
 * API: Tindak Lanjut Komando / Putusan Sanksi Disiplin (Khusus Admin)
 */
function apiTindakLanjutPengaduan(payload) {
  try {
    var auth = verifikasiSesiServer_(payload.sessionToken, true);
    if (!auth.valid) {
      return { success: false, authExpired: auth.authExpired, message: auth.message };
    }

    var aduanId = payload.aduanId;
    var statusBaru = payload.status;
    var catatanSanksi = payload.catatanSanksi || "";
    var adminNama = auth.user.nama || "Admin Komando";

    var sheet = getSheet("PengaduanDisiplin");
    var data = sheet.getDataRange().getDisplayValues();
    var rowIndex = -1;

    for (var i = 1; i < data.length; i++) {
      if (data[i][COL_ADUAN.ADUAN_ID] === aduanId) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: "Data aduan tidak ditemukan." };
    }

    var nowStr = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss");
    sheet.getRange(rowIndex, COL_ADUAN.STATUS_INVESTIGASI + 1).setValue(statusBaru);
    sheet.getRange(rowIndex, COL_ADUAN.CATATAN_SANKSI + 1).setValue(catatanSanksi);
    sheet.getRange(rowIndex, COL_ADUAN.DIPERIKSA_OLEH + 1).setValue(adminNama);
    sheet.getRange(rowIndex, COL_ADUAN.WAKTU_TINDAK_LANJUT + 1).setValue(nowStr);

    SpreadsheetApp.flush();
    return { success: true, message: "Status pengaduan " + aduanId + " berhasil diperbarui menjadi: " + statusBaru };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

/**
 * API: Ambil Data Dashboard Admin Real-Time (Khusus Admin)
 */
function apiGetAdminDashboard(param, sessionToken) {
  try {
    var token = sessionToken || (param && param.sessionToken ? param.sessionToken : "");
    var auth = verifikasiSesiServer_(token, true);
    if (!auth.valid) {
      return { success: false, authExpired: auth.authExpired, message: auth.message };
    }

    var config = getPengaturanObj();
    var todayStr = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd");
    var filterDate = todayStr;
    if (typeof param === "string" && param.trim() !== "") {
      filterDate = normalisasiTanggalYmd(param.trim());
    } else if (param && param.filterDate && typeof param.filterDate === "string") {
      filterDate = normalisasiTanggalYmd(param.filterDate.trim());
    }

    var sheetKaryawan = getSheet("DataKaryawan");
    var kData = sheetKaryawan.getDataRange().getDisplayValues();
    var mapKaryawan = {};
    var totalPersonelAktif = 0;

    for (var i = 1; i < kData.length; i++) {
      var kRow = kData[i];
      if (kRow[COL_KARYAWAN.ROLE] !== "Admin" && kRow[COL_KARYAWAN.STATUS] === "Aktif") {
        totalPersonelAktif++;
        mapKaryawan[kRow[COL_KARYAWAN.ID]] = {
          id: kRow[COL_KARYAWAN.ID],
          nama: kRow[COL_KARYAWAN.NAMA],
          divisi: kRow[COL_KARYAWAN.DIVISI],
          statusPresensi: "Alpha / Belum Absen",
          jamMasuk: "-",
          jamPulang: "-",
          statusMasuk: "-",
          shift: "-"
        };
      }
    }

    var sheetPresensi = getSheet("LogPresensi");
    var pData = sheetPresensi.getDataRange().getDisplayValues();

    var countHadir = 0;
    var countTerlambat = 0;
    var countTepatWaktu = 0;
    var logPresensiHariIni = [];
    var pendingPulangDaruratList = [];
    var datesWithActivityMap = {};

    for (var j = 1; j < pData.length; j++) {
      var pRow = pData[j];
      var rowTgl = normalisasiTanggalYmd(pRow[COL_PRESENSI.TANGGAL]);
      if (rowTgl) datesWithActivityMap[rowTgl] = (datesWithActivityMap[rowTgl] || 0) + 1;

      var statusApprovalPulang = pRow[COL_PRESENSI.STATUS_APPROVAL_PULANG] || "";
      if (statusApprovalPulang === "Menunggu Persetujuan Pengawas") {
        pendingPulangDaruratList.push({
          logId: pRow[COL_PRESENSI.LOG_ID],
          tanggal: rowTgl || pRow[COL_PRESENSI.TANGGAL],
          id: pRow[COL_PRESENSI.KARYAWAN_ID],
          nama: pRow[COL_PRESENSI.NAMA],
          divisi: pRow[COL_PRESENSI.DIVISI],
          shift: pRow[COL_PRESENSI.SHIFT],
          jamMasuk: normalisasiJamHms(pRow[COL_PRESENSI.JAM_MASUK]) || pRow[COL_PRESENSI.JAM_MASUK],
          jamPulang: normalisasiJamHms(pRow[COL_PRESENSI.JAM_PULANG]) || pRow[COL_PRESENSI.JAM_PULANG],
          lokasiPulang: pRow[COL_PRESENSI.LOKASI_PULANG] || "-",
          jarakPulang: pRow[COL_PRESENSI.JARAK_PULANG] || "-",
          statusPulang: pRow[COL_PRESENSI.STATUS_PULANG],
          alasanPulangCepat: pRow[COL_PRESENSI.ALASAN_PULANG_CEPAT] || "-",
          totalJam: pRow[COL_PRESENSI.TOTAL_JAM] || "-",
          statusApprovalPulang: statusApprovalPulang
        });
      }

      if (rowTgl === filterDate) {
        var kId = pRow[COL_PRESENSI.KARYAWAN_ID];
        var sMasuk = pRow[COL_PRESENSI.STATUS_MASUK];
        if (sMasuk === "Terlambat") countTerlambat++;
        else countTepatWaktu++;
        countHadir++;

        if (mapKaryawan[kId]) {
          mapKaryawan[kId].statusPresensi = sMasuk;
          mapKaryawan[kId].jamMasuk = normalisasiJamHms(pRow[COL_PRESENSI.JAM_MASUK]) || pRow[COL_PRESENSI.JAM_MASUK];
          mapKaryawan[kId].jamPulang = normalisasiJamHms(pRow[COL_PRESENSI.JAM_PULANG]) || pRow[COL_PRESENSI.JAM_PULANG] || "-";
          mapKaryawan[kId].statusMasuk = sMasuk;
          mapKaryawan[kId].shift = pRow[COL_PRESENSI.SHIFT];
        }

        logPresensiHariIni.push({
          logId: pRow[COL_PRESENSI.LOG_ID],
          tanggal: rowTgl,
          id: kId,
          nama: pRow[COL_PRESENSI.NAMA],
          divisi: pRow[COL_PRESENSI.DIVISI],
          shift: pRow[COL_PRESENSI.SHIFT],
          jamMasuk: normalisasiJamHms(pRow[COL_PRESENSI.JAM_MASUK]) || pRow[COL_PRESENSI.JAM_MASUK],
          statusMasuk: sMasuk,
          fotoMasuk: pRow[COL_PRESENSI.FOTO_MASUK],
          jamPulang: normalisasiJamHms(pRow[COL_PRESENSI.JAM_PULANG]) || pRow[COL_PRESENSI.JAM_PULANG],
          statusPulang: pRow[COL_PRESENSI.STATUS_PULANG],
          fotoPulang: pRow[COL_PRESENSI.FOTO_PULANG],
          lokasiPulang: pRow[COL_PRESENSI.LOKASI_PULANG] || "",
          alasanTerlambat: pRow[COL_PRESENSI.ALASAN_TERLAMBAT],
          alasanLuarRadius: pRow[COL_PRESENSI.ALASAN_LUAR_RADIUS],
          alasanPulangCepat: pRow[COL_PRESENSI.ALASAN_PULANG_CEPAT],
          totalJam: pRow[COL_PRESENSI.TOTAL_JAM],
          statusApprovalPulang: statusApprovalPulang,
          catatanPengawasPulang: pRow[COL_PRESENSI.CATATAN_PENGAWAS_PULANG] || "",
          disetujuiPulangOleh: pRow[COL_PRESENSI.DISETUJUI_PULANG_OLEH] || ""
        });
      }
    }

    var sheetIzin = getSheet("PengajuanIzin");
    var iData = sheetIzin.getDataRange().getDisplayValues();
    var countIzinHariIni = 0;
    var pendingIzinList = [];

    for (var m = 1; m < iData.length; m++) {
      var iRow = iData[m];
      var statusAppr = iRow[COL_IZIN.STATUS_APPROVAL];
      var tMulai = iRow[COL_IZIN.TANGGAL_MULAI];
      var tSelesai = iRow[COL_IZIN.TANGGAL_SELESAI];
      var pemohonId = iRow[COL_IZIN.KARYAWAN_ID];

      if (statusAppr === "Disetujui" && filterDate >= tMulai && filterDate <= tSelesai) {
        countIzinHariIni++;
        if (mapKaryawan[pemohonId]) {
          mapKaryawan[pemohonId].statusPresensi = iRow[COL_IZIN.JENIS_IZIN] + " (Disetujui)";
        }
      }

      if (statusAppr === "Menunggu Persetujuan") {
        pendingIzinList.push({
          izinId: iRow[COL_IZIN.IZIN_ID],
          tanggalPengajuan: iRow[COL_IZIN.TANGGAL_PENGAJUAN],
          karyawanId: pemohonId,
          nama: iRow[COL_IZIN.NAMA],
          divisi: iRow[COL_IZIN.DIVISI],
          jenisIzin: iRow[COL_IZIN.JENIS_IZIN],
          tanggalMulai: tMulai,
          tanggalSelesai: tSelesai,
          jumlahHari: iRow[COL_IZIN.JUMLAH_HARI],
          keterangan: iRow[COL_IZIN.KETERANGAN],
          lampiranUrl: iRow[COL_IZIN.LAMPIRAN_URL]
        });
      }
    }

    var sheetDisiplin = getSheet("PengaduanDisiplin");
    var dData = sheetDisiplin.getDataRange().getDisplayValues();
    var countAduanPending = 0;
    for (var a = 1; a < dData.length; a++) {
      var st = dData[a][COL_ADUAN.STATUS_INVESTIGASI];
      if (st === "Menunggu Peninjauan" || st === "Dalam Investigasi") countAduanPending++;
    }

    var countAlpha = Math.max(0, totalPersonelAktif - countHadir - countIzinHariIni);
    var tren7Hari = hitungTrenKehadiran(pData);
    var listStatusPersonel = [];
    for (var key in mapKaryawan) listStatusPersonel.push(mapKaryawan[key]);

    return {
      success: true,
      todayStr: todayStr,
      filterDate: filterDate,
      config: config,
      kpi: {
        totalPersonel: totalPersonelAktif,
        hadir: countHadir,
        tepatWaktu: countTepatWaktu,
        terlambat: countTerlambat,
        izinSakit: countIzinHariIni,
        alpha: countAlpha,
        aduanPending: countAduanPending
      },
      tren7Hari: tren7Hari,
      logPresensiHariIni: logPresensiHariIni,
      pendingIzinList: pendingIzinList,
      pendingPulangDaruratList: pendingPulangDaruratList,
      datesWithActivity: Object.keys(datesWithActivityMap),
      listStatusPersonel: listStatusPersonel
    };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

/**
 * Helper: Hitung Tren Kehadiran 7 Hari Terakhir (Single-Pass)
 */
function hitungTrenKehadiran(pData) {
  var tanggalMap = {};
  var labelTanggal = [];
  var tglList = [];

  for (var d = 6; d >= 0; d--) {
    var dateObj = new Date();
    dateObj.setDate(dateObj.getDate() - d);
    var tgl = Utilities.formatDate(dateObj, "Asia/Jakarta", "yyyy-MM-dd");
    var label = Utilities.formatDate(dateObj, "Asia/Jakarta", "dd/MM");
    labelTanggal.push(label);
    tglList.push(tgl);
    tanggalMap[tgl] = { tepat: 0, telat: 0 };
  }

  for (var i = 1; i < pData.length; i++) {
    var rowTgl = normalisasiTanggalYmd(pData[i][COL_PRESENSI.TANGGAL]);
    if (tanggalMap[rowTgl] !== undefined) {
      if (pData[i][COL_PRESENSI.STATUS_MASUK] === "Terlambat") tanggalMap[rowTgl].telat++;
      else tanggalMap[rowTgl].tepat++;
    }
  }

  var dataTepatWaktu = [];
  var dataTerlambat = [];
  for (var t = 0; t < tglList.length; t++) {
    dataTepatWaktu.push(tanggalMap[tglList[t]].tepat);
    dataTerlambat.push(tanggalMap[tglList[t]].telat);
  }

  return { labels: labelTanggal, tepatWaktu: dataTepatWaktu, terlambat: dataTerlambat };
}

/**
 * API: Approval Izin 1-Klik oleh Admin
 */
function apiApproveIzin(izinId, keputusan, catatanAdmin, sessionToken) {
  try {
    var auth = verifikasiSesiServer_(sessionToken, true);
    if (!auth.valid) {
      return { success: false, authExpired: auth.authExpired, message: auth.message };
    }

    var sheet = getSheet("PengajuanIzin");
    var data = sheet.getDataRange().getDisplayValues();
    var rowIndex = -1;

    for (var i = 1; i < data.length; i++) {
      if (data[i][COL_IZIN.IZIN_ID] === izinId) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: "Data pengajuan ID " + izinId + " tidak ditemukan." };
    }

    var nowStr = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss");
    sheet.getRange(rowIndex, COL_IZIN.STATUS_APPROVAL + 1).setValue(keputusan);
    sheet.getRange(rowIndex, COL_IZIN.CATATAN_ADMIN + 1).setValue((catatanAdmin || "Diputuskan") + " (" + auth.user.nama + ")");
    sheet.getRange(rowIndex, COL_IZIN.APPROVED_AT + 1).setValue(nowStr);

    SpreadsheetApp.flush();
    return { success: true, message: "Pengajuan " + izinId + " berhasil " + keputusan + "." };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

/**
 * API: Persetujuan Pengawas atas Kepulangan Darurat / Pulang Lebih Awal (Khusus Admin)
 */
function apiApprovePulangDarurat(logId, keputusan, catatanPengawas, sessionToken) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (e) {
    return { success: false, message: "Sistem sibuk, silakan coba kembali." };
  }

  try {
    var auth = verifikasiSesiServer_(sessionToken, true);
    if (!auth.valid) {
      return { success: false, authExpired: auth.authExpired, message: auth.message };
    }

    if (!logId || (keputusan !== "Disetujui" && keputusan !== "Ditolak")) {
      return { success: false, message: "Parameter keputusan pengawas tidak valid." };
    }

    var sheet = getSheet("LogPresensi");
    var data = sheet.getDataRange().getDisplayValues();
    var rowIndex = -1;

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][COL_PRESENSI.LOG_ID] || "").trim() === String(logId).trim()) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { success: false, message: "Log presensi " + logId + " tidak ditemukan." };
    }

    var nowStr = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss");
    sheet.getRange(rowIndex, COL_PRESENSI.STATUS_APPROVAL_PULANG + 1).setValue(keputusan);
    sheet.getRange(rowIndex, COL_PRESENSI.CATATAN_PENGAWAS_PULANG + 1).setValue(catatanPengawas || ("Keputusan pengawas: " + keputusan));
    sheet.getRange(rowIndex, COL_PRESENSI.DISETUJUI_PULANG_OLEH + 1).setValue(auth.user.nama || "Pengawas / Admin");
    sheet.getRange(rowIndex, COL_PRESENSI.WAKTU_APPROVAL_PULANG + 1).setValue(nowStr);

    SpreadsheetApp.flush();
    return { success: true, message: "Pengajuan kepulangan " + logId + " telah " + keputusan + " oleh " + auth.user.nama + "." };
  } catch (error) {
    return { success: false, message: error.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * API: Update Lokasi Kantor & Radius Geofence Leaflet.js (Khusus Admin)
 */
function apiUpdateLokasiKantor(payload) {
  try {
    var auth = verifikasiSesiServer_(payload.sessionToken, true);
    if (!auth.valid) {
      return { success: false, authExpired: auth.authExpired, message: auth.message };
    }

    var latStr = String(payload.latitude).replace(/,/g, ".").trim();
    var lngStr = String(payload.longitude).replace(/,/g, ".").trim();
    var lat = parseFloat(latStr);
    var lng = parseFloat(lngStr);
    var radius = parseInt(String(payload.radius).replace(/,/g, ".").trim(), 10);
    var bgLogin = payload.backgroundLoginUrl !== undefined ? String(payload.backgroundLoginUrl).trim() : null;

    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 || isNaN(radius) || radius <= 0) {
      return { success: false, message: "Koordinat atau radius tidak valid!" };
    }

    var sheet = getSheet("PengaturanSistem");
    var data = sheet.getDataRange().getDisplayValues();
    var hasBgKey = false, hasLatKey = false, hasLngKey = false, hasRadKey = false;

    for (var i = 1; i < data.length; i++) {
      var key = data[i][0];
      if (key === "LokasiKantorLat") { hasLatKey = true; sheet.getRange(i + 1, 2).setNumberFormat("@").setValue(latStr); }
      if (key === "LokasiKantorLng") { hasLngKey = true; sheet.getRange(i + 1, 2).setNumberFormat("@").setValue(lngStr); }
      if (key === "RadiusMeter")     { hasRadKey = true; sheet.getRange(i + 1, 2).setValue(radius); }
      if (key === "BackgroundLoginURL") {
        hasBgKey = true;
        if (bgLogin !== null) sheet.getRange(i + 1, 2).setValue(bgLogin);
      }
    }

    if (!hasLatKey) sheet.appendRow(["LokasiKantorLat", latStr, "Garis lintang latitude kantor/pos pusat"]);
    if (!hasLngKey) sheet.appendRow(["LokasiKantorLng", lngStr, "Garis bujur longitude kantor/pos pusat"]);
    if (!hasRadKey) sheet.appendRow(["RadiusMeter", radius, "Radius absensi aman dalam satuan meter"]);
    if (!hasBgKey && bgLogin !== null) sheet.appendRow(["BackgroundLoginURL", bgLogin, "URL kustom gambar background login"]);

    SpreadsheetApp.flush();
    return {
      success: true,
      message: "Koordinat markas (" + latStr + ", " + lngStr + ") & radius (" + radius + "m) berhasil disimpan!",
      config: { LokasiKantorLat: lat, LokasiKantorLng: lng, RadiusMeter: radius }
    };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

/**
 * API: Update Jam Operasional Shift & Standar Kerja/Istirahat (Khusus Admin)
 */
function apiUpdateShiftConfig(payload) {
  try {
    var auth = verifikasiSesiServer_(payload.sessionToken, true);
    if (!auth.valid) {
      return { success: false, authExpired: auth.authExpired, message: auth.message };
    }

    var sheet = getSheet("PengaturanSistem");
    var data = sheet.getDataRange().getDisplayValues();
    var keysFound = {};

    for (var i = 1; i < data.length; i++) {
      var key = data[i][0];
      if (key && payload[key] !== undefined && key !== "sessionToken") {
        sheet.getRange(i + 1, 2).setValue(payload[key]);
        keysFound[key] = true;
      }
    }

    var configKeys = [
      "StandarKerjaLapanganMenit", "StandarKerjaSekwanMenit", "IstirahatMenit"
    ];
    for (var k = 0; k < configKeys.length; k++) {
      var ck = configKeys[k];
      if (!keysFound[ck] && payload[ck] !== undefined) {
        sheet.appendRow([ck, payload[ck], "Konfigurasi standar kerja / istirahat (menit)"]);
      }
    }

    simpanPropertiSistem_({
      STANDAR_LAPANGAN_MENIT: payload.StandarKerjaLapanganMenit || "480",
      STANDAR_SEKWAN_MENIT: payload.StandarKerjaSekwanMenit || "540",
      ISTIRAHAT_MENIT: (payload.IstirahatMenit !== undefined && payload.IstirahatMenit !== null && payload.IstirahatMenit !== "") ? payload.IstirahatMenit : "60"
    });

    SpreadsheetApp.flush();
    return { success: true, message: "Jadwal shift & standar kerja berhasil diperbarui dan disimpan ke server!" };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

/**
 * API: Kelola Personel — Tambah, Nonaktifkan, Reset PIN (Khusus Admin)
 */
function apiManageKaryawan(action, payload) {
  try {
    var auth = verifikasiSesiServer_(payload.sessionToken, true);
    if (!auth.valid) {
      return { success: false, authExpired: auth.authExpired, message: auth.message };
    }

    var sheet = getSheet("DataKaryawan");
    var data = sheet.getDataRange().getDisplayValues();

    if (action === "TAMBAH") {
      var nama = String(payload.nama || "").trim();
      var divisi = String(payload.divisi || "Pengamanan").trim();
      var jabatan = String(payload.jabatan || "Anggota").trim();
      var noWa = String(payload.noWhatsApp || "").trim();
      var role = payload.role === "Admin" ? "Admin" : "Karyawan";
      var pin = String(payload.pin || "123456").trim();

      if (!nama) return { success: false, message: "Nama personel wajib diisi." };

      var prefix = (role === "Admin" ? "TC-ADM" : "TC-");
      var newId = generateSequentialId_(sheet, COL_KARYAWAN.ID, prefix);
      var nowStr = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss");

      sheet.appendRow([newId, nama, pin, divisi, jabatan, noWa, role, "Aktif", nowStr]);
      SpreadsheetApp.flush();
      return { success: true, message: "Personel baru berhasil didaftarkan dengan ID: " + newId };
    }

    if (action === "TOGGLE_STATUS") {
      var targetId = payload.targetId;
      for (var i = 1; i < data.length; i++) {
        if (data[i][COL_KARYAWAN.ID] === targetId) {
          var statusBaru = data[i][COL_KARYAWAN.STATUS] === "Aktif" ? "Nonaktif" : "Aktif";
          sheet.getRange(i + 1, COL_KARYAWAN.STATUS + 1).setValue(statusBaru);
          SpreadsheetApp.flush();
          return { success: true, message: "Status akun " + targetId + " diubah menjadi " + statusBaru };
        }
      }
      return { success: false, message: "Personel tidak ditemukan." };
    }

    if (action === "RESET_PIN") {
      var resetId = payload.targetId;
      var pinBaru = String(payload.pinBaru || "123456").trim();
      for (var j = 1; j < data.length; j++) {
        if (data[j][COL_KARYAWAN.ID] === resetId) {
          sheet.getRange(j + 1, COL_KARYAWAN.PASSWORD + 1).setValue(pinBaru);
          SpreadsheetApp.flush();
          return { success: true, message: "PIN untuk " + resetId + " berhasil direset." };
        }
      }
      return { success: false, message: "Personel tidak ditemukan." };
    }

    return { success: false, message: "Aksi kelola personel tidak valid." };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

/**
 * API: Ambil Daftar Semua Personel (Khusus Admin)
 */
function apiGetAllKaryawan(sessionToken) {
  try {
    var auth = verifikasiSesiServer_(sessionToken, true);
    if (!auth.valid) {
      return { success: false, authExpired: auth.authExpired, message: auth.message };
    }

    var sheet = getSheet("DataKaryawan");
    var data = sheet.getDataRange().getDisplayValues();
    var list = [];

    for (var i = 1; i < data.length; i++) {
      if (!data[i][COL_KARYAWAN.ID]) continue;
      list.push({
        id: data[i][COL_KARYAWAN.ID],
        nama: data[i][COL_KARYAWAN.NAMA],
        divisi: data[i][COL_KARYAWAN.DIVISI],
        jabatan: data[i][COL_KARYAWAN.JABATAN],
        noWhatsApp: data[i][COL_KARYAWAN.WHATSAPP],
        role: data[i][COL_KARYAWAN.ROLE],
        status: data[i][COL_KARYAWAN.STATUS]
      });
    }

    return { success: true, list: list };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

/**
 * API: Rekap Presensi Bulanan & Filter Multi-Kriteria (Khusus Admin)
 */
function apiGetRekapPresensi(filter, sessionToken) {
  try {
    var token = sessionToken || (filter && filter.sessionToken ? filter.sessionToken : "");
    var auth = verifikasiSesiServer_(token, true);
    if (!auth.valid) {
      return { success: false, authExpired: auth.authExpired, message: auth.message };
    }

    var tglAwal = normalisasiTanggalYmd(filter.tglAwal || "");
    var tglAkhir = normalisasiTanggalYmd(filter.tglAkhir || "");
    var divisi = filter.divisi || "SEMUA";
    var karyawanId = filter.karyawanId || "SEMUA";
    var status = filter.status || "SEMUA";

    var sheet = getSheet("LogPresensi");
    var data = sheet.getDataRange().getDisplayValues();

    var filteredList = [];
    var totalHadir = 0;
    var totalTerlambat = 0;

    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      var rTgl = normalisasiTanggalYmd(row[COL_PRESENSI.TANGGAL]);
      var rKId = row[COL_PRESENSI.KARYAWAN_ID];
      var rDiv = row[COL_PRESENSI.DIVISI];
      var rStatus = row[COL_PRESENSI.STATUS_MASUK];

      if (tglAwal && rTgl < tglAwal) continue;
      if (tglAkhir && rTgl > tglAkhir) continue;
      if (divisi !== "SEMUA" && rDiv !== divisi) continue;
      if (karyawanId !== "SEMUA" && rKId !== karyawanId) continue;
      if (status !== "SEMUA" && rStatus !== status) continue;

      totalHadir++;
      if (rStatus === "Terlambat") totalTerlambat++;

      filteredList.push({
        logId: row[COL_PRESENSI.LOG_ID],
        tanggal: rTgl,
        karyawanId: rKId,
        nama: row[COL_PRESENSI.NAMA],
        divisi: rDiv,
        shift: row[COL_PRESENSI.SHIFT],
        jamMasuk: normalisasiJamHms(row[COL_PRESENSI.JAM_MASUK]) || row[COL_PRESENSI.JAM_MASUK],
        statusMasuk: rStatus,
        fotoMasuk: row[COL_PRESENSI.FOTO_MASUK],
        jamPulang: normalisasiJamHms(row[COL_PRESENSI.JAM_PULANG]) || row[COL_PRESENSI.JAM_PULANG],
        statusPulang: row[COL_PRESENSI.STATUS_PULANG],
        fotoPulang: row[COL_PRESENSI.FOTO_PULANG],
        alasanTerlambat: row[COL_PRESENSI.ALASAN_TERLAMBAT],
        alasanLuarRadius: row[COL_PRESENSI.ALASAN_LUAR_RADIUS],
        totalJam: row[COL_PRESENSI.TOTAL_JAM],
        statusApprovalPulang: row[COL_PRESENSI.STATUS_APPROVAL_PULANG] || ""
      });
    }

    return {
      success: true,
      summary: {
        totalHadir: totalHadir,
        totalTerlambat: totalTerlambat,
        persentaseKetepatan: totalHadir > 0 ? Math.round(((totalHadir - totalTerlambat) / totalHadir) * 100) + "%" : "0%"
      },
      list: filteredList
    };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

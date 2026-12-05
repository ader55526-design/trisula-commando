export interface TrisulaConfig {
  NamaInstansi: string;
  LokasiKantorLat: number;
  LokasiKantorLng: number;
  RadiusMeter: number;
  Shift1Mulai: string;
  Shift1Selesai: string;
  Shift2Mulai: string;
  Shift2Selesai: string;
  Shift3Mulai: string;
  Shift3Selesai: string;
  ShiftSekwanMulai: string;
  ShiftSekwanSelesai: string;
  StandarKerjaLapanganMenit: number;
  StandarKerjaSekwanMenit: number;
  IstirahatMenit: number;
  BackgroundLoginURL: string;
  NomorWAAdmin: string;
  MaxShiftPerHari: number;
}

export function getWibParts(dateObj: Date = new Date()) {
  const wib = new Date(dateObj.getTime() + 7 * 3600000);
  const Y = wib.getUTCFullYear();
  const M = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const D = String(wib.getUTCDate()).padStart(2, "0");
  const h = String(wib.getUTCHours()).padStart(2, "0");
  const m = String(wib.getUTCMinutes()).padStart(2, "0");
  const s = String(wib.getUTCSeconds()).padStart(2, "0");
  return {
    todayStr: `${Y}-${M}-${D}`,
    monthCode: `${Y}${M}`,
    timeFullStr: `${h}:${m}:${s}`,
    timeShortStr: `${h}:${m}`,
    dateTimeStr: `${Y}-${M}-${D} ${h}:${m}:${s}`,
    labelDdMm: `${D}/${M}`,
    epochUtcMs: dateObj.getTime(),
  };
}

export function normalisasiTanggalYmd(tglStr: string | null | undefined): string {
  const s = String(tglStr || "").trim();
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.substring(0, 10);
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (m) {
    return `${m[3]}-${String(m[2]).padStart(2, "0")}-${String(m[1]).padStart(2, "0")}`;
  }
  return s;
}

export function normalisasiJamHms(jamStr: string | null | undefined): string {
  let s = String(jamStr || "").trim();
  if (!s || s === "-") return "";
  s = s.replace(/\./g, ":");
  const m = s.match(/(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/);
  if (!m) return "";
  return (
    String(parseInt(m[1], 10) || 0).padStart(2, "0") +
    ":" +
    String(parseInt(m[2], 10) || 0).padStart(2, "0") +
    ":" +
    String(parseInt(m[3], 10) || 0).padStart(2, "0")
  );
}

export function parseWaktuWibKeEpochMs(tglStr: string, jamStr: string): number {
  const ymd = normalisasiTanggalYmd(tglStr);
  const hms = normalisasiJamHms(jamStr);
  if (!ymd || !hms) return 0;
  const dP = ymd.split("-");
  const tP = hms.split(":");
  if (dP.length !== 3 || tP.length < 2) return 0;
  const utcMs = Date.UTC(
    parseInt(dP[0], 10),
    parseInt(dP[1], 10) - 1,
    parseInt(dP[2], 10),
    parseInt(tP[0], 10) || 0,
    parseInt(tP[1], 10) || 0,
    parseInt(tP[2], 10) || 0
  );
  return utcMs - 7 * 3600000;
}

export function parseTanggalKeEpochHari(tglStr: string): number | null {
  const ymd = normalisasiTanggalYmd(tglStr);
  if (/^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
    const p = ymd.split("-");
    return Math.floor(
      Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10)) / 86400000
    );
  }
  return null;
}

export function parseJamKeMenit(jamStr: string): number {
  const hms = normalisasiJamHms(jamStr) || "00:00:00";
  const p = hms.split(":");
  return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
}

export function hitungDurasiMenitLintasTanggal(
  tglMasuk: string,
  jamMasuk: string,
  tglPulang: string,
  jamPulang: string
): number {
  const msMasuk = parseWaktuWibKeEpochMs(tglMasuk, jamMasuk);
  const msPulang = parseWaktuWibKeEpochMs(tglPulang, jamPulang);
  if (msMasuk > 0 && msPulang > 0) {
    const diffMin = Math.floor((msPulang - msMasuk) / 60000);
    return diffMin >= 0 ? diffMin : 0;
  }
  const jM = normalisasiJamHms(jamMasuk);
  const jP = normalisasiJamHms(jamPulang);
  if (!jM || !jP) return 0;
  const diff = parseJamKeMenit(jP) - parseJamKeMenit(jM);
  return diff < 0 ? diff + 1440 : diff;
}

export function formatDurasiJamKerja(totalMenit: number): string {
  const m = Math.max(0, parseInt(String(totalMenit), 10) || 0);
  return `${Math.floor(m / 60)}j ${m % 60}m`;
}

export function hitungSisaMenitJadwalPulang(
  tanggalMasukStr: string,
  jamMasukStr: string,
  targetJamMasuk: string,
  targetJamPulang: string,
  todayStr: string,
  nowTimeStr: string
): number {
  const mTargetMasuk = parseJamKeMenit(targetJamMasuk);
  const mTargetPulang = parseJamKeMenit(targetJamPulang);
  const mJamMasuk = parseJamKeMenit(jamMasukStr);
  const mNow = parseJamKeMenit(nowTimeStr);
  const hariMasuk = parseTanggalKeEpochHari(tanggalMasukStr);
  const hariSekarang = parseTanggalKeEpochHari(todayStr);
  const selisihHari =
    hariMasuk !== null && hariSekarang !== null ? hariSekarang - hariMasuk : 0;

  let offsetHariPulang = 0;
  if (mTargetPulang <= mTargetMasuk) {
    offsetHariPulang = mJamMasuk < 720 ? 0 : 1;
  }
  return offsetHariPulang * 1440 + mTargetPulang - (selisihHari * 1440 + mNow);
}

export function hitungKeterlambatanMenit(
  targetJamMasuk: string,
  jamMasuk: string,
  isShiftMalam: boolean
): number {
  const mA = parseJamKeMenit(targetJamMasuk);
  let mB = parseJamKeMenit(jamMasuk);
  if (isShiftMalam && mB < 720) mB += 1440;
  return mB - mA;
}

export function getTargetJadwalShift(config: TrisulaConfig, shift: string) {
  if (shift === "Shift 2") {
    return { mulai: config.Shift2Mulai || "14:30", selesai: config.Shift2Selesai || "22:30" };
  }
  if (shift === "Shift 3") {
    return { mulai: config.Shift3Mulai || "22:30", selesai: config.Shift3Selesai || "06:30" };
  }
  if (shift === "Shift Sekwan") {
    return {
      mulai: config.ShiftSekwanMulai || "07:30",
      selesai: config.ShiftSekwanSelesai || "16:30",
    };
  }
  return { mulai: config.Shift1Mulai || "06:30", selesai: config.Shift1Selesai || "14:30" };
}

export function getStandarMinimalMenitShift(shift: string, config: Partial<TrisulaConfig>): number {
  if (String(shift || "").trim() === "Shift Sekwan") {
    return Number(config.StandarKerjaSekwanMenit) || 540;
  }
  return Number(config.StandarKerjaLapanganMenit) || 480;
}

export function hitungJarakMeter(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function isValidGps(lat: number, lng: number): boolean {
  return (
    !Number.isNaN(lat) &&
    !Number.isNaN(lng) &&
    !(lat === 0 && lng === 0) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function parsePengaturanRows(
  rows: Array<{ kunci: string; nilai: string }>
): TrisulaConfig {
  const config: TrisulaConfig = {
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
    StandarKerjaLapanganMenit: 480,
    StandarKerjaSekwanMenit: 540,
    IstirahatMenit: 60,
    BackgroundLoginURL: "",
    NomorWAAdmin: "6281234567890",
    MaxShiftPerHari: 2,
  };

  for (const row of rows) {
    const key = row.kunci;
    const val = row.nilai;
    if (!key) continue;

    if (key === "LokasiKantorLat" || key === "LokasiKantorLng") {
      const parsed = parseFloat(String(val).replace(/,/g, ".").trim());
      if (!Number.isNaN(parsed) && parsed !== 0) {
        config[key] = parsed;
      }
    } else if (
      key === "RadiusMeter" ||
      key === "StandarKerjaLapanganMenit" ||
      key === "StandarKerjaSekwanMenit" ||
      key === "MaxShiftPerHari"
    ) {
      const n = parseInt(String(val).replace(/,/g, ".").trim(), 10);
      if (!Number.isNaN(n) && n > 0) config[key] = n;
    } else if (key === "IstirahatMenit") {
      const n = parseInt(String(val).replace(/,/g, ".").trim(), 10);
      if (!Number.isNaN(n) && n >= 0) config.IstirahatMenit = n;
    } else if (key in config) {
      (config as unknown as Record<string, string | number>)[key] = val;
    }
  }
  return config;
}

export function generateSequentialId(existingIds: string[], prefix: string): string {
  let maxNum = 0;
  for (const idRaw of existingIds) {
    const idVal = String(idRaw || "").trim();
    if (idVal.startsWith(prefix)) {
      const numPart = parseInt(idVal.substring(prefix.length), 10);
      if (!Number.isNaN(numPart) && numPart > maxNum) {
        maxNum = numPart;
      }
    }
  }
  return prefix + String(maxNum + 1).padStart(3, "0");
}

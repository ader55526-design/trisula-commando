import type { ActiveSession, SystemConfig } from "./types";

export function normalisasiTanggalClient(tglStr: string | null | undefined): string {
  const s = String(tglStr || "").trim();
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.substring(0, 10);
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (m) return `${m[3]}-${String(m[2]).padStart(2, "0")}-${String(m[1]).padStart(2, "0")}`;
  return s;
}

export function normalisasiJamClient(jamStr: string | null | undefined): string {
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

export function parseWaktuWibClientMs(tglStr: string, jamStr: string): number {
  const ymd = normalisasiTanggalClient(tglStr);
  const hms = normalisasiJamClient(jamStr);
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

export function getWibPartsClient(serverOffsetMs = 0) {
  const nowUtcMs = Date.now() + serverOffsetMs;
  const wib = new Date(nowUtcMs + 7 * 3600000);
  const Y = wib.getUTCFullYear();
  const M = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const D = String(wib.getUTCDate()).padStart(2, "0");
  const h = wib.getUTCHours();
  const m = wib.getUTCMinutes();
  const s = wib.getUTCSeconds();
  return {
    epochUtcMs: nowUtcMs,
    todayStr: `${Y}-${M}-${D}`,
    hours: h,
    minutes: m,
    seconds: s,
    totalMinutes: h * 60 + m,
    timeStr: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
    timeFullStr: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`,
  };
}

export function getShiftScheduleClient(cfg: Partial<SystemConfig>, shift: string) {
  if (shift === "Shift 2") {
    return { mulai: cfg.Shift2Mulai || "14:30", selesai: cfg.Shift2Selesai || "22:30" };
  }
  if (shift === "Shift 3") {
    return { mulai: cfg.Shift3Mulai || "22:30", selesai: cfg.Shift3Selesai || "06:30" };
  }
  if (shift === "Shift Sekwan") {
    return {
      mulai: cfg.ShiftSekwanMulai || "07:30",
      selesai: cfg.ShiftSekwanSelesai || "16:30",
    };
  }
  return { mulai: cfg.Shift1Mulai || "06:30", selesai: cfg.Shift1Selesai || "14:30" };
}

export function getStandarMinimalMenitClient(cfg: Partial<SystemConfig>, shift: string): number {
  if (String(shift || "").trim() === "Shift Sekwan") {
    return Number(cfg.StandarKerjaSekwanMenit) || 540;
  }
  return Number(cfg.StandarKerjaLapanganMenit) || 480;
}

export function parseJamKeMenitClient(jamStr: string): number {
  const hms = normalisasiJamClient(jamStr) || "00:00:00";
  const p = hms.split(":");
  return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
}

export function parseTanggalKeEpochHariClient(tglStr: string): number | null {
  const ymd = normalisasiTanggalClient(tglStr);
  if (/^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
    const p = ymd.split("-");
    return Math.floor(
      Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10)) / 86400000
    );
  }
  return null;
}

export function hitungDurasiMenitClient(
  sesi: ActiveSession,
  wibNow: ReturnType<typeof getWibPartsClient>
): number | null {
  if (typeof sesi.jamMasukEpochMs === "number" && sesi.jamMasukEpochMs > 0) {
    const diffMs = wibNow.epochUtcMs - sesi.jamMasukEpochMs;
    return diffMs >= 0 ? Math.floor(diffMs / 60000) : 0;
  }
  const tglNorm = normalisasiTanggalClient(sesi.tanggal) || wibNow.todayStr;
  const jamNorm = normalisasiJamClient(sesi.jamMasuk);
  if (!jamNorm) return null;
  const msMasuk = parseWaktuWibClientMs(tglNorm, jamNorm);
  if (msMasuk > 0) {
    const diffMs = wibNow.epochUtcMs - msMasuk;
    return diffMs >= 0 ? Math.floor(diffMs / 60000) : 0;
  }
  let diff = parseJamKeMenitClient(wibNow.timeFullStr) - parseJamKeMenitClient(jamNorm);
  if (diff < 0) diff += 1440;
  return diff;
}

export function hitungSisaMenitJadwalClient(
  tglMasukStr: string,
  jamMasukStr: string,
  targetJamMasuk: string,
  targetJamPulang: string,
  todayStr: string,
  nowTimeStr: string
): number {
  const mTargetMasuk = parseJamKeMenitClient(targetJamMasuk);
  const mTargetPulang = parseJamKeMenitClient(targetJamPulang);
  const mJamMasuk = parseJamKeMenitClient(jamMasukStr);
  const mNow = parseJamKeMenitClient(nowTimeStr);
  const hariMasuk = parseTanggalKeEpochHariClient(tglMasukStr);
  const hariSekarang = parseTanggalKeEpochHariClient(todayStr);
  const selisihHari =
    hariMasuk !== null && hariSekarang !== null ? hariSekarang - hariMasuk : 0;

  let offsetHariPulang = 0;
  if (mTargetPulang <= mTargetMasuk) {
    offsetHariPulang = mJamMasuk < 720 ? 0 : 1;
  }
  return offsetHariPulang * 1440 + mTargetPulang - (selisihHari * 1440 + mNow);
}

export function formatDurasiLengkapClient(totalMenit: number) {
  const m = Math.max(0, parseInt(String(totalMenit), 10) || 0);
  const jam = Math.floor(m / 60);
  const menit = m % 60;
  return {
    jam,
    menit,
    label: `${String(jam).padStart(2, "0")} Jam ${String(menit).padStart(2, "0")} Menit`,
    shortLabel: `${jam}j ${menit}m`,
  };
}

export function hitungJarakMeterClient(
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
  return Math.round(R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))));
}

export function compressImageFile(file: File, maxDim = 760, quality = 0.55): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar"));
    reader.onload = (evt) => {
      const img = new Image();
      img.onerror = () => reject(new Error("File bukan gambar yang valid"));
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas tidak didukung browser"));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(evt.target?.result || "");
    };
    reader.readAsDataURL(file);
  });
}

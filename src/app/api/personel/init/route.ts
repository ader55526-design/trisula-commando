import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, logPresensi } from "@/db";
import { extractTokenFromRequest, verifikasiSesiServer } from "@/lib/auth";
import { getServerConfig } from "@/lib/config-server";
import {
  getStandarMinimalMenitShift,
  getWibParts,
  hitungDurasiMenitLintasTanggal,
  normalisasiJamHms,
  normalisasiTanggalYmd,
  parseWaktuWibKeEpochMs,
} from "@/lib/attendance";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const claimedUserId = url.searchParams.get("userId") || undefined;
    const token =
      extractTokenFromRequest(req) || url.searchParams.get("sessionToken") || "";

    const auth = await verifikasiSesiServer(token, false, claimedUserId);
    if (!auth.valid) {
      return NextResponse.json({
        success: false,
        authExpired: auth.authExpired,
        message: auth.message,
      });
    }

    const config = await getServerConfig();
    const nowObj = new Date();
    const wibNow = getWibParts(nowObj);
    const yesterdayWib = getWibParts(new Date(nowObj.getTime() - 24 * 3600000));
    const maxShiftPerHari = config.MaxShiftPerHari || 2;

    const db = getDb();
    const rows = await db
      .select()
      .from(logPresensi)
      .where(eq(logPresensi.karyawanId, auth.user.id));

    // Sort newest first by logId / tanggal + jamMasuk
    rows.sort((a, b) => {
      const keyA = `${normalisasiTanggalYmd(a.tanggal)} ${normalisasiJamHms(a.jamMasuk)} ${a.logId}`;
      const keyB = `${normalisasiTanggalYmd(b.tanggal)} ${normalisasiJamHms(b.jamMasuk)} ${b.logId}`;
      return keyA.localeCompare(keyB);
    });

    interface SesiItem {
      logId: string;
      tanggal: string;
      shift: string;
      jamMasuk: string;
      jamMasukEpochMs: number;
      standarMinimalMenit: number;
      fotoMasuk: string;
      statusMasuk: string;
      jamPulang: string;
      fotoPulang: string;
      statusPulang: string;
      totalJam: string;
      statusApprovalPulang: string;
      isLintasHari: boolean;
    }

    const sesiHariIni: SesiItem[] = [];
    let sesiAktif: SesiItem | null = null;
    let sesiKemarinBelumPulang: SesiItem | null = null;
    const riwayatPribadi: Array<Record<string, string>> = [];

    for (let i = rows.length - 1; i >= 0; i--) {
      const row = rows[i];
      const rowTgl = normalisasiTanggalYmd(row.tanggal);
      const jm = normalisasiJamHms(row.jamMasuk);
      const jp = normalisasiJamHms(row.jamPulang);
      const shf = String(row.shift || "Shift 1").trim();

      if (rowTgl === wibNow.todayStr && jm) {
        const itemSesi: SesiItem = {
          logId: row.logId,
          tanggal: rowTgl,
          shift: shf,
          jamMasuk: jm,
          jamMasukEpochMs: parseWaktuWibKeEpochMs(rowTgl, jm),
          standarMinimalMenit: getStandarMinimalMenitShift(shf, config),
          fotoMasuk: row.fotoMasuk,
          statusMasuk: row.statusMasuk,
          jamPulang: jp,
          fotoPulang: row.fotoPulang,
          statusPulang: row.statusPulang,
          totalJam: row.totalJamKerja,
          statusApprovalPulang: row.statusApprovalPulang || "",
          isLintasHari: false,
        };
        sesiHariIni.unshift(itemSesi);
        if (!itemSesi.jamPulang && !sesiAktif) {
          sesiAktif = itemSesi;
        }
      } else if (rowTgl === yesterdayWib.todayStr && !jp && jm) {
        if (!sesiKemarinBelumPulang) {
          sesiKemarinBelumPulang = {
            logId: row.logId,
            tanggal: rowTgl,
            shift: shf,
            jamMasuk: jm,
            jamMasukEpochMs: parseWaktuWibKeEpochMs(rowTgl, jm),
            standarMinimalMenit: getStandarMinimalMenitShift(shf, config),
            fotoMasuk: row.fotoMasuk,
            statusMasuk: row.statusMasuk,
            jamPulang: "",
            fotoPulang: "",
            statusPulang: "",
            totalJam: "",
            statusApprovalPulang: "",
            isLintasHari: true,
          };
        }
      }

      if (riwayatPribadi.length < 25) {
        riwayatPribadi.push({
          logId: row.logId,
          tanggal: rowTgl || row.tanggal,
          shift: shf,
          jamMasuk: jm || row.jamMasuk,
          statusMasuk: row.statusMasuk,
          jamPulang: jp || row.jamPulang,
          statusPulang: row.statusPulang,
          totalJam: row.totalJamKerja,
          statusApprovalPulang: row.statusApprovalPulang || "",
        });
      }
    }

    if (!sesiAktif && sesiKemarinBelumPulang) {
      const durasiSemalam = hitungDurasiMenitLintasTanggal(
        yesterdayWib.todayStr,
        sesiKemarinBelumPulang.jamMasuk,
        wibNow.todayStr,
        wibNow.timeFullStr
      );
      if (
        sesiKemarinBelumPulang.shift === "Shift 3" ||
        (durasiSemalam >= 0 && durasiSemalam < 1080)
      ) {
        sesiAktif = sesiKemarinBelumPulang;
      }
    }

    const canMasuk = sesiHariIni.length < maxShiftPerHari && !sesiAktif;
    const canPulang = sesiAktif !== null;
    const checkInStatus = canPulang
      ? "SUDAH_CHECKIN"
      : sesiHariIni.length >= maxShiftPerHari
      ? "KUOTA_PENUH"
      : "BELUM_CHECKIN";

    return NextResponse.json({
      success: true,
      config,
      todayStr: wibNow.todayStr,
      yesterdayStr: yesterdayWib.todayStr,
      serverNowMs: wibNow.epochUtcMs,
      serverTimeWib: wibNow.timeFullStr,
      checkInStatus,
      sesiHariIni,
      sesiAktif,
      presensiHariIni:
        sesiAktif || (sesiHariIni.length > 0 ? sesiHariIni[sesiHariIni.length - 1] : null),
      canMasuk,
      canPulang,
      totalSesiHariIni: sesiHariIni.length,
      maxShiftPerHari,
      riwayatPribadi,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memuat data personel";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

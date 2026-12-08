import { NextResponse } from "next/server";
import { and, count, desc, eq, or } from "drizzle-orm";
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

    const historyPage = Math.max(
      1,
      parseInt(url.searchParams.get("historyPage") || "1", 10) || 1
    );
    const historyPageSize = Math.min(
      30,
      Math.max(5, parseInt(url.searchParams.get("historyPageSize") || "10", 10) || 10)
    );

    const nowObj = new Date();
    const wibNow = getWibParts(nowObj);
    const yesterdayWib = getWibParts(new Date(nowObj.getTime() - 24 * 3600000));
    const db = getDb();

    // Parallel queries excluding large base64 photo columns
    const [config, activeDayRows, totalHistoryRows, pagedHistoryRows] = await Promise.all([
      getServerConfig(),
      db
        .select({
          logId: logPresensi.logId,
          tanggal: logPresensi.tanggal,
          shift: logPresensi.shift,
          jamMasuk: logPresensi.jamMasuk,
          statusMasuk: logPresensi.statusMasuk,
          jamPulang: logPresensi.jamPulang,
          statusPulang: logPresensi.statusPulang,
          totalJamKerja: logPresensi.totalJamKerja,
          statusApprovalPulang: logPresensi.statusApprovalPulang,
        })
        .from(logPresensi)
        .where(
          and(
            eq(logPresensi.karyawanId, auth.user.id),
            or(
              eq(logPresensi.tanggal, wibNow.todayStr),
              eq(logPresensi.tanggal, yesterdayWib.todayStr)
            )
          )
        )
        .orderBy(desc(logPresensi.tanggal), desc(logPresensi.jamMasuk)),
      db
        .select({ total: count() })
        .from(logPresensi)
        .where(eq(logPresensi.karyawanId, auth.user.id)),
      db
        .select({
          logId: logPresensi.logId,
          tanggal: logPresensi.tanggal,
          shift: logPresensi.shift,
          jamMasuk: logPresensi.jamMasuk,
          statusMasuk: logPresensi.statusMasuk,
          jamPulang: logPresensi.jamPulang,
          statusPulang: logPresensi.statusPulang,
          totalJamKerja: logPresensi.totalJamKerja,
          statusApprovalPulang: logPresensi.statusApprovalPulang,
        })
        .from(logPresensi)
        .where(eq(logPresensi.karyawanId, auth.user.id))
        .orderBy(desc(logPresensi.tanggal), desc(logPresensi.jamMasuk))
        .limit(historyPageSize)
        .offset((historyPage - 1) * historyPageSize),
    ]);

    const maxShiftPerHari = config.MaxShiftPerHari || 2;
    interface SesiItem {
      logId: string;
      tanggal: string;
      shift: string;
      jamMasuk: string;
      jamMasukEpochMs: number;
      standarMinimalMenit: number;
      statusMasuk: string;
      jamPulang: string;
      statusPulang: string;
      totalJam: string;
      statusApprovalPulang: string;
      isLintasHari: boolean;
    }

    const sesiHariIni: SesiItem[] = [];
    let sesiAktif: SesiItem | null = null;
    let sesiKemarinBelumPulang: SesiItem | null = null;

    for (const row of activeDayRows) {
      const rowTgl = normalisasiTanggalYmd(row.tanggal);
      const jm = normalisasiJamHms(row.jamMasuk);
      const jp = normalisasiJamHms(row.jamPulang);
      const shf = String(row.shift || "Shift 1").trim();

      if (rowTgl === wibNow.todayStr && jm) {
        const item: SesiItem = {
          logId: row.logId,
          tanggal: rowTgl,
          shift: shf,
          jamMasuk: jm,
          jamMasukEpochMs: parseWaktuWibKeEpochMs(rowTgl, jm),
          standarMinimalMenit: getStandarMinimalMenitShift(shf, config),
          statusMasuk: row.statusMasuk,
          jamPulang: jp,
          statusPulang: row.statusPulang,
          totalJam: row.totalJamKerja,
          statusApprovalPulang: row.statusApprovalPulang || "",
          isLintasHari: false,
        };
        sesiHariIni.push(item);
        if (!item.jamPulang && !sesiAktif) sesiAktif = item;
      } else if (rowTgl === yesterdayWib.todayStr && !jp && jm && !sesiKemarinBelumPulang) {
        sesiKemarinBelumPulang = {
          logId: row.logId,
          tanggal: rowTgl,
          shift: shf,
          jamMasuk: jm,
          jamMasukEpochMs: parseWaktuWibKeEpochMs(rowTgl, jm),
          standarMinimalMenit: getStandarMinimalMenitShift(shf, config),
          statusMasuk: row.statusMasuk,
          jamPulang: "",
          statusPulang: "",
          totalJam: "",
          statusApprovalPulang: "",
          isLintasHari: true,
        };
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

    const totalHistory = Number(totalHistoryRows[0]?.total ?? 0);
    const riwayatPribadi = pagedHistoryRows.map((row) => ({
      logId: row.logId,
      tanggal: normalisasiTanggalYmd(row.tanggal) || row.tanggal,
      shift: String(row.shift || "Shift 1").trim(),
      jamMasuk: normalisasiJamHms(row.jamMasuk) || row.jamMasuk,
      statusMasuk: row.statusMasuk,
      jamPulang: normalisasiJamHms(row.jamPulang) || row.jamPulang,
      statusPulang: row.statusPulang,
      totalJam: row.totalJamKerja,
      statusApprovalPulang: row.statusApprovalPulang || "",
    }));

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
      presensiHariIni: sesiAktif || (sesiHariIni.length > 0 ? sesiHariIni[0] : null),
      canMasuk,
      canPulang,
      totalSesiHariIni: sesiHariIni.length,
      maxShiftPerHari,
      historyPagination: {
        page: historyPage,
        pageSize: historyPageSize,
        total: totalHistory,
        totalPages: Math.max(1, Math.ceil(totalHistory / historyPageSize)),
      },
      riwayatPribadi,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memuat data personel";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

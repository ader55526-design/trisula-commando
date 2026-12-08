import { NextResponse } from "next/server";
import { and, count, desc, eq, gte, ilike, lte, ne, or, sql } from "drizzle-orm";
import { getDb, dataKaryawan, logPresensi, pengajuanIzin, pengaduanDisiplin } from "@/db";
import { extractTokenFromRequest, verifikasiSesiServer } from "@/lib/auth";
import { getServerConfig } from "@/lib/config-server";
import { getWibParts, normalisasiJamHms, normalisasiTanggalYmd } from "@/lib/attendance";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const token =
      extractTokenFromRequest(req) || url.searchParams.get("sessionToken") || "";
    const auth = await verifikasiSesiServer(token, true);
    if (!auth.valid) {
      return NextResponse.json({
        success: false,
        authExpired: auth.authExpired,
        message: auth.message,
      });
    }

    const wibNow = getWibParts();
    const dateParam = url.searchParams.get("date") || "";
    const filterDate = dateParam.trim()
      ? normalisasiTanggalYmd(dateParam.trim())
      : wibNow.todayStr;
    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1);
    const pageSize = Math.min(
      50,
      Math.max(5, parseInt(url.searchParams.get("pageSize") || "15", 10) || 15)
    );
    const search = (url.searchParams.get("search") || "").trim();

    // 7-day trend window & calendar month window
    const tglList: string[] = [];
    const labelTanggal: string[] = [];
    const tanggalMap: Record<string, { tepat: number; telat: number }> = {};
    for (let d = 6; d >= 0; d--) {
      const p = getWibParts(new Date(Date.now() - d * 86400000));
      tglList.push(p.todayStr);
      labelTanggal.push(p.labelDdMm);
      tanggalMap[p.todayStr] = { tepat: 0, telat: 0 };
    }
    const minTrendDate = tglList[0];
    const monthPrefix = `${filterDate.slice(0, 7)}%`;

    const db = getDb();

    const dateWhere = search
      ? and(
          eq(logPresensi.tanggal, filterDate),
          or(
            ilike(logPresensi.nama, `%${search}%`),
            ilike(logPresensi.karyawanId, `%${search}%`),
            ilike(logPresensi.divisi, `%${search}%`)
          )
        )
      : eq(logPresensi.tanggal, filterDate);

    // Parallel focused SQL queries — ZERO base64 photo payloads!
    const [
      config,
      totalPersonelRows,
      kpiDayRows,
      logTotalRows,
      pagedLogs,
      trendRows,
      monthActiveDates,
      izinApprovedRows,
      pendingIzinList,
      pendingPulangRows,
      aduanPendingRows,
    ] = await Promise.all([
      getServerConfig(),
      db
        .select({ total: count() })
        .from(dataKaryawan)
        .where(
          and(
            ne(dataKaryawan.role, "Admin"),
            sql`lower(coalesce(${dataKaryawan.status}, 'aktif')) in ('', 'aktif', 'active', 'on', 'enabled')`
          )
        ),
      db
        .select({
          statusMasuk: logPresensi.statusMasuk,
          total: count(),
        })
        .from(logPresensi)
        .where(eq(logPresensi.tanggal, filterDate))
        .groupBy(logPresensi.statusMasuk),
      db.select({ total: count() }).from(logPresensi).where(dateWhere),
      db
        .select({
          logId: logPresensi.logId,
          tanggal: logPresensi.tanggal,
          karyawanId: logPresensi.karyawanId,
          nama: logPresensi.nama,
          divisi: logPresensi.divisi,
          shift: logPresensi.shift,
          jamMasuk: logPresensi.jamMasuk,
          hasFotoMasuk: sql<boolean>`length(${logPresensi.fotoMasuk}) > 0`,
          statusMasuk: logPresensi.statusMasuk,
          alasanTerlambat: logPresensi.alasanTerlambat,
          alasanLuarRadiusMasuk: logPresensi.alasanLuarRadiusMasuk,
          jamPulang: logPresensi.jamPulang,
          hasFotoPulang: sql<boolean>`length(${logPresensi.fotoPulang}) > 0`,
          lokasiPulang: logPresensi.lokasiPulang,
          statusPulang: logPresensi.statusPulang,
          alasanPulangCepat: logPresensi.alasanPulangCepat,
          totalJamKerja: logPresensi.totalJamKerja,
          statusApprovalPulang: logPresensi.statusApprovalPulang,
          catatanPengawasPulang: logPresensi.catatanPengawasPulang,
          disetujuiPulangOleh: logPresensi.disetujuiPulangOleh,
        })
        .from(logPresensi)
        .where(dateWhere)
        .orderBy(desc(logPresensi.jamMasuk))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db
        .select({
          tanggal: logPresensi.tanggal,
          statusMasuk: logPresensi.statusMasuk,
          total: count(),
        })
        .from(logPresensi)
        .where(gte(logPresensi.tanggal, minTrendDate))
        .groupBy(logPresensi.tanggal, logPresensi.statusMasuk),
      db
        .selectDistinct({ tanggal: logPresensi.tanggal })
        .from(logPresensi)
        .where(ilike(logPresensi.tanggal, monthPrefix)),
      db
        .select({ total: count() })
        .from(pengajuanIzin)
        .where(
          and(
            eq(pengajuanIzin.statusApproval, "Disetujui"),
            lte(pengajuanIzin.tanggalMulai, filterDate),
            gte(pengajuanIzin.tanggalSelesai, filterDate)
          )
        ),
      db
        .select({
          izinId: pengajuanIzin.izinId,
          tanggalPengajuan: pengajuanIzin.tanggalPengajuan,
          karyawanId: pengajuanIzin.karyawanId,
          nama: pengajuanIzin.nama,
          divisi: pengajuanIzin.divisi,
          jenisIzin: pengajuanIzin.jenisIzin,
          tanggalMulai: pengajuanIzin.tanggalMulai,
          tanggalSelesai: pengajuanIzin.tanggalSelesai,
          jumlahHari: pengajuanIzin.jumlahHari,
          keterangan: pengajuanIzin.keterangan,
          hasLampiran: sql<boolean>`length(${pengajuanIzin.lampiranUrl}) > 0`,
        })
        .from(pengajuanIzin)
        .where(eq(pengajuanIzin.statusApproval, "Menunggu Persetujuan"))
        .limit(50),
      db
        .select({
          logId: logPresensi.logId,
          tanggal: logPresensi.tanggal,
          id: logPresensi.karyawanId,
          nama: logPresensi.nama,
          divisi: logPresensi.divisi,
          shift: logPresensi.shift,
          jamMasuk: logPresensi.jamMasuk,
          jamPulang: logPresensi.jamPulang,
          lokasiPulang: logPresensi.lokasiPulang,
          jarakPulang: logPresensi.jarakPulang,
          statusPulang: logPresensi.statusPulang,
          alasanPulangCepat: logPresensi.alasanPulangCepat,
          totalJam: logPresensi.totalJamKerja,
          statusApprovalPulang: logPresensi.statusApprovalPulang,
        })
        .from(logPresensi)
        .where(eq(logPresensi.statusApprovalPulang, "Menunggu Persetujuan Pengawas"))
        .limit(50),
      db
        .select({ total: count() })
        .from(pengaduanDisiplin)
        .where(
          or(
            eq(pengaduanDisiplin.statusInvestigasi, "Menunggu Peninjauan"),
            eq(pengaduanDisiplin.statusInvestigasi, "Dalam Investigasi")
          )
        ),
    ]);

    const totalPersonelAktif = Number(totalPersonelRows[0]?.total ?? 0);
    let countTerlambat = 0;
    let countTepatWaktu = 0;
    for (const r of kpiDayRows) {
      const n = Number(r.total ?? 0);
      if (r.statusMasuk === "Terlambat") countTerlambat += n;
      else countTepatWaktu += n;
    }
    const countHadir = countTerlambat + countTepatWaktu;
    const countIzinHariIni = Number(izinApprovedRows[0]?.total ?? 0);
    const countAduanPending = Number(aduanPendingRows[0]?.total ?? 0);
    const countAlpha = Math.max(0, totalPersonelAktif - countHadir - countIzinHariIni);

    for (const tr of trendRows) {
      const normTgl = normalisasiTanggalYmd(tr.tanggal);
      if (tanggalMap[normTgl]) {
        const c = Number(tr.total ?? 0);
        if (tr.statusMasuk === "Terlambat") tanggalMap[normTgl].telat += c;
        else tanggalMap[normTgl].tepat += c;
      }
    }

    const totalLogs = Number(logTotalRows[0]?.total ?? 0);
    const logPresensiHariIni = pagedLogs.map((pRow) => ({
      logId: pRow.logId,
      tanggal: normalisasiTanggalYmd(pRow.tanggal),
      id: pRow.karyawanId,
      nama: pRow.nama,
      divisi: pRow.divisi,
      shift: pRow.shift,
      jamMasuk: normalisasiJamHms(pRow.jamMasuk) || pRow.jamMasuk,
      statusMasuk: pRow.statusMasuk,
      hasFotoMasuk: Boolean(pRow.hasFotoMasuk),
      jamPulang: normalisasiJamHms(pRow.jamPulang) || pRow.jamPulang,
      statusPulang: pRow.statusPulang,
      hasFotoPulang: Boolean(pRow.hasFotoPulang),
      lokasiPulang: pRow.lokasiPulang || "",
      alasanTerlambat: pRow.alasanTerlambat,
      alasanLuarRadius: pRow.alasanLuarRadiusMasuk,
      alasanPulangCepat: pRow.alasanPulangCepat,
      totalJam: pRow.totalJamKerja,
      statusApprovalPulang: pRow.statusApprovalPulang || "",
      catatanPengawasPulang: pRow.catatanPengawasPulang || "",
      disetujuiPulangOleh: pRow.disetujuiPulangOleh || "",
    }));

    return NextResponse.json({
      success: true,
      todayStr: wibNow.todayStr,
      filterDate,
      config,
      pagination: {
        page,
        pageSize,
        total: totalLogs,
        totalPages: Math.max(1, Math.ceil(totalLogs / pageSize)),
      },
      kpi: {
        totalPersonel: totalPersonelAktif,
        hadir: countHadir,
        tepatWaktu: countTepatWaktu,
        terlambat: countTerlambat,
        izinSakit: countIzinHariIni,
        alpha: countAlpha,
        aduanPending: countAduanPending,
      },
      tren7Hari: {
        labels: labelTanggal,
        tepatWaktu: tglList.map((t) => tanggalMap[t].tepat),
        terlambat: tglList.map((t) => tanggalMap[t].telat),
      },
      logPresensiHariIni,
      pendingIzinList,
      pendingPulangDaruratList: pendingPulangRows,
      datesWithActivity: monthActiveDates.map((d) => normalisasiTanggalYmd(d.tanggal)),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memuat dashboard";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

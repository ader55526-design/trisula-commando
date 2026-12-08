import { NextResponse } from "next/server";
import { and, count, desc, eq, gte, ilike, lte, or } from "drizzle-orm";
import { getDb, logPresensi } from "@/db";
import { extractTokenFromRequest, verifikasiSesiServer } from "@/lib/auth";
import { normalisasiJamHms, normalisasiTanggalYmd } from "@/lib/attendance";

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

    const tglAwal = normalisasiTanggalYmd(url.searchParams.get("tglAwal") || "");
    const tglAkhir = normalisasiTanggalYmd(url.searchParams.get("tglAkhir") || "");
    const divisi = url.searchParams.get("divisi") || "SEMUA";
    const status = url.searchParams.get("status") || "SEMUA";
    const search = (url.searchParams.get("search") || "").trim();
    const exportAll = url.searchParams.get("exportAll") === "1";
    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1);
    const pageSize = Math.min(
      50,
      Math.max(5, parseInt(url.searchParams.get("pageSize") || "20", 10) || 20)
    );

    const conditions = [];
    if (tglAwal) conditions.push(gte(logPresensi.tanggal, tglAwal));
    if (tglAkhir) conditions.push(lte(logPresensi.tanggal, tglAkhir));
    if (divisi !== "SEMUA") conditions.push(eq(logPresensi.divisi, divisi));
    if (status !== "SEMUA") conditions.push(eq(logPresensi.statusMasuk, status));
    if (search) {
      conditions.push(
        or(
          ilike(logPresensi.nama, `%${search}%`),
          ilike(logPresensi.karyawanId, `%${search}%`)
        )
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const db = getDb();

    const baseSelect = {
      logId: logPresensi.logId,
      tanggal: logPresensi.tanggal,
      karyawanId: logPresensi.karyawanId,
      nama: logPresensi.nama,
      divisi: logPresensi.divisi,
      shift: logPresensi.shift,
      jamMasuk: logPresensi.jamMasuk,
      statusMasuk: logPresensi.statusMasuk,
      jamPulang: logPresensi.jamPulang,
      statusPulang: logPresensi.statusPulang,
      totalJam: logPresensi.totalJamKerja,
      statusApprovalPulang: logPresensi.statusApprovalPulang,
    };

    const [summaryGrouped, rows] = await Promise.all([
      db
        .select({ statusMasuk: logPresensi.statusMasuk, total: count() })
        .from(logPresensi)
        .where(whereClause)
        .groupBy(logPresensi.statusMasuk),
      exportAll
        ? db
            .select(baseSelect)
            .from(logPresensi)
            .where(whereClause)
            .orderBy(desc(logPresensi.tanggal), desc(logPresensi.jamMasuk))
            .limit(5000)
        : db
            .select(baseSelect)
            .from(logPresensi)
            .where(whereClause)
            .orderBy(desc(logPresensi.tanggal), desc(logPresensi.jamMasuk))
            .limit(pageSize)
            .offset((page - 1) * pageSize),
    ]);

    let totalHadir = 0;
    let totalTerlambat = 0;
    for (const s of summaryGrouped) {
      const n = Number(s.total ?? 0);
      totalHadir += n;
      if (s.statusMasuk === "Terlambat") totalTerlambat += n;
    }

    const list = rows.map((r) => ({
      logId: r.logId,
      tanggal: normalisasiTanggalYmd(r.tanggal),
      karyawanId: r.karyawanId,
      nama: r.nama,
      divisi: r.divisi,
      shift: r.shift,
      jamMasuk: normalisasiJamHms(r.jamMasuk) || r.jamMasuk,
      statusMasuk: r.statusMasuk,
      jamPulang: normalisasiJamHms(r.jamPulang) || r.jamPulang,
      statusPulang: r.statusPulang,
      totalJam: r.totalJam,
      statusApprovalPulang: r.statusApprovalPulang || "",
    }));

    return NextResponse.json({
      success: true,
      pagination: {
        page,
        pageSize,
        total: totalHadir,
        totalPages: Math.max(1, Math.ceil(totalHadir / pageSize)),
      },
      summary: {
        totalHadir,
        totalTerlambat,
        persentaseKetepatan:
          totalHadir > 0
            ? `${Math.round(((totalHadir - totalTerlambat) / totalHadir) * 100)}%`
            : "0%",
      },
      list,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memuat rekap";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

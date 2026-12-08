import { NextResponse } from "next/server";
import { count, desc, eq, sql } from "drizzle-orm";
import { getDb, pengaduanDisiplin } from "@/db";
import { extractTokenFromRequest, verifikasiSesiServer } from "@/lib/auth";
import { getWibParts } from "@/lib/attendance";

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

    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1);
    const pageSize = Math.min(
      50,
      Math.max(5, parseInt(url.searchParams.get("pageSize") || "15", 10) || 15)
    );

    const db = getDb();
    const [grouped, rows] = await Promise.all([
      db
        .select({ status: pengaduanDisiplin.statusInvestigasi, total: count() })
        .from(pengaduanDisiplin)
        .groupBy(pengaduanDisiplin.statusInvestigasi),
      db
        .select({
          aduanId: pengaduanDisiplin.aduanId,
          tanggalLapor: pengaduanDisiplin.tanggalLapor,
          pelaporId: pengaduanDisiplin.pelaporId,
          namaPelapor: pengaduanDisiplin.namaPelapor,
          terlaporId: pengaduanDisiplin.terlaporId,
          namaTerlapor: pengaduanDisiplin.namaTerlapor,
          divisiTerlapor: pengaduanDisiplin.divisiTerlapor,
          jenisPelanggaran: pengaduanDisiplin.jenisPelanggaran,
          tanggalKejadian: pengaduanDisiplin.tanggalKejadian,
          lokasiKejadian: pengaduanDisiplin.lokasiKejadian,
          deskripsi: pengaduanDisiplin.deskripsi,
          hasBuktiFoto: sql<boolean>`length(${pengaduanDisiplin.buktiFotoUrl}) > 0`,
          statusInvestigasi: pengaduanDisiplin.statusInvestigasi,
          catatanSanksi: pengaduanDisiplin.catatanSanksi,
          diperiksaOleh: pengaduanDisiplin.diperiksaOleh,
          waktuTindakLanjut: pengaduanDisiplin.waktuTindakLanjut,
        })
        .from(pengaduanDisiplin)
        .orderBy(desc(pengaduanDisiplin.tanggalLapor))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
    ]);

    let totalAduan = 0;
    let countPending = 0;
    let countSanksi = 0;
    for (const g of grouped) {
      const n = Number(g.total ?? 0);
      totalAduan += n;
      if (g.status === "Menunggu Peninjauan" || g.status === "Dalam Investigasi") {
        countPending += n;
      } else if (g.status === "Sanksi Diberikan") {
        countSanksi += n;
      }
    }

    const list = rows.map((r) => ({
      aduanId: r.aduanId,
      tanggalLapor: r.tanggalLapor,
      pelapor: `${r.namaPelapor} (${r.pelaporId})`,
      terlaporId: r.terlaporId,
      namaTerlapor: r.namaTerlapor,
      divisiTerlapor: r.divisiTerlapor,
      jenisPelanggaran: r.jenisPelanggaran,
      tanggalKejadian: r.tanggalKejadian,
      lokasiKejadian: r.lokasiKejadian,
      deskripsi: r.deskripsi,
      hasBuktiFoto: Boolean(r.hasBuktiFoto),
      statusInvestigasi: r.statusInvestigasi,
      catatanSanksi: r.catatanSanksi,
      diperiksaOleh: r.diperiksaOleh,
      waktuTindakLanjut: r.waktuTindakLanjut,
    }));

    return NextResponse.json({
      success: true,
      pagination: {
        page,
        pageSize,
        total: totalAduan,
        totalPages: Math.max(1, Math.ceil(totalAduan / pageSize)),
      },
      summary: { totalAduan, countPending, countSanksi },
      list,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memuat pengaduan";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = extractTokenFromRequest(req, body);
    const auth = await verifikasiSesiServer(token, true);
    if (!auth.valid) {
      return NextResponse.json({
        success: false,
        authExpired: auth.authExpired,
        message: auth.message,
      });
    }

    const aduanId = String(body.aduanId || "").trim();
    const statusBaru = String(body.status || "").trim();
    const catatanSanksi = String(body.catatanSanksi || "").trim();

    const db = getDb();
    const existing = await db
      .select({ aduanId: pengaduanDisiplin.aduanId })
      .from(pengaduanDisiplin)
      .where(eq(pengaduanDisiplin.aduanId, aduanId))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({
        success: false,
        message: "Data aduan tidak ditemukan.",
      });
    }

    const wib = getWibParts();
    await db
      .update(pengaduanDisiplin)
      .set({
        statusInvestigasi: statusBaru,
        catatanSanksi,
        diperiksaOleh: auth.user.nama || "Admin Komando",
        waktuTindakLanjut: wib.dateTimeStr,
      })
      .where(eq(pengaduanDisiplin.aduanId, aduanId));

    return NextResponse.json({
      success: true,
      message: `Status pengaduan ${aduanId} berhasil diperbarui menjadi: ${statusBaru}`,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal tindak lanjut";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

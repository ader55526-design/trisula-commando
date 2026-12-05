import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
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

    const db = getDb();
    const rows = await db.select().from(pengaduanDisiplin);
    let countPending = 0;
    let countSanksi = 0;

    const list = rows.map((r) => {
      if (
        r.statusInvestigasi === "Menunggu Peninjauan" ||
        r.statusInvestigasi === "Dalam Investigasi"
      ) {
        countPending++;
      } else if (r.statusInvestigasi === "Sanksi Diberikan") {
        countSanksi++;
      }
      return {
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
        buktiFotoUrl: r.buktiFotoUrl,
        statusInvestigasi: r.statusInvestigasi,
        catatanSanksi: r.catatanSanksi,
        diperiksaOleh: r.diperiksaOleh,
        waktuTindakLanjut: r.waktuTindakLanjut,
      };
    });

    return NextResponse.json({
      success: true,
      summary: { totalAduan: list.length, countPending, countSanksi },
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
      .where(eq(pengaduanDisiplin.aduanId, aduanId));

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

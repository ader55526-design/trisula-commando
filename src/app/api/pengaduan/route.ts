import { NextResponse } from "next/server";
import { getDb, pengaduanDisiplin } from "@/db";
import { extractTokenFromRequest, verifikasiSesiServer } from "@/lib/auth";
import { generateSequentialId, getWibParts } from "@/lib/attendance";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = extractTokenFromRequest(req, body);
    const auth = await verifikasiSesiServer(token, false, body.pelaporId);
    if (!auth.valid) {
      return NextResponse.json({
        success: false,
        authExpired: auth.authExpired,
        message: auth.message,
      });
    }

    const isAnonim = Boolean(body.isAnonim);
    const pelaporId = isAnonim ? "ANONIM" : auth.user.id;
    const namaPelapor = isAnonim ? "Identitas Dirahasiakan" : auth.user.nama;
    const terlaporId = String(body.terlaporId || "").trim();
    const namaTerlapor = String(body.namaTerlapor || "").trim();
    const divisiTerlapor = String(body.divisiTerlapor || "").trim();
    const jenisPelanggaran = String(body.jenisPelanggaran || "Lainnya").trim();
    const wib = getWibParts();
    const tanggalKejadian = String(body.tanggalKejadian || wib.todayStr).trim();
    const lokasiKejadian = String(body.lokasiKejadian || "").trim();
    const deskripsi = String(body.deskripsi || "").trim();
    const buktiBase64 = String(body.buktiBase64 || "");

    if (!namaTerlapor || !deskripsi) {
      return NextResponse.json({
        success: false,
        message: "Nama personel terlapor dan kronologi kejadian wajib diisi!",
      });
    }

    const db = getDb();
    const existing = await db
      .select({ aduanId: pengaduanDisiplin.aduanId })
      .from(pengaduanDisiplin);
    const aduanId = generateSequentialId(
      existing.map((r) => r.aduanId),
      `ADU-${wib.monthCode}-`
    );

    await db.insert(pengaduanDisiplin).values({
      aduanId,
      tanggalLapor: wib.dateTimeStr,
      pelaporId,
      namaPelapor,
      terlaporId,
      namaTerlapor,
      divisiTerlapor,
      jenisPelanggaran,
      tanggalKejadian,
      lokasiKejadian,
      deskripsi,
      buktiFotoUrl: buktiBase64,
      statusInvestigasi: "Menunggu Peninjauan",
    });

    return NextResponse.json({
      success: true,
      message: `Laporan kedisiplinan berhasil dicatat dengan ID: ${aduanId}. Komando akan segera menginvestigasi.`,
      aduanId,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal mengirim pengaduan";
    return NextResponse.json(
      { success: false, message: `Gagal mengirim pengaduan: ${msg}` },
      { status: 500 }
    );
  }
}

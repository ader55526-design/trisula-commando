import { NextResponse } from "next/server";
import { getDb, pengajuanIzin } from "@/db";
import { extractTokenFromRequest, verifikasiSesiServer } from "@/lib/auth";
import { getServerConfig } from "@/lib/config-server";
import { generateSequentialId, getWibParts } from "@/lib/attendance";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = extractTokenFromRequest(req, body);
    const auth = await verifikasiSesiServer(token, false, body.userId);
    if (!auth.valid) {
      return NextResponse.json({
        success: false,
        authExpired: auth.authExpired,
        message: auth.message,
      });
    }

    const jenisIzin = String(body.jenisIzin || "").trim();
    const tglMulai = String(body.tanggalMulai || "").trim();
    const tglSelesai = String(body.tanggalSelesai || "").trim();
    const keterangan = String(body.keterangan || "").trim();
    const lampiranBase64 = String(body.lampiranBase64 || "");

    if (!jenisIzin || !tglMulai || !tglSelesai || !keterangan) {
      return NextResponse.json({
        success: false,
        message: "Seluruh kolom pengajuan wajib diisi!",
      });
    }

    const config = await getServerConfig();
    const db = getDb();
    const wib = getWibParts();

    const dMulai = new Date(tglMulai);
    const dSelesai = new Date(tglSelesai);
    const diffTime = Math.abs(dSelesai.getTime() - dMulai.getTime());
    let jumlahHari = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    if (Number.isNaN(jumlahHari) || jumlahHari < 1) jumlahHari = 1;

    const existing = await db.select({ izinId: pengajuanIzin.izinId }).from(pengajuanIzin);
    const izinId = generateSequentialId(
      existing.map((r) => r.izinId),
      `IZN-${wib.monthCode}-`
    );

    await db.insert(pengajuanIzin).values({
      izinId,
      tanggalPengajuan: wib.dateTimeStr,
      karyawanId: auth.user.id,
      nama: auth.user.nama,
      divisi: auth.user.divisi,
      jenisIzin,
      tanggalMulai: tglMulai,
      tanggalSelesai: tglSelesai,
      jumlahHari,
      keterangan,
      lampiranUrl: lampiranBase64,
      statusApproval: "Menunggu Persetujuan",
    });

    const waMessage =
      `Lapor Komandan TRISULA COMMANDO,\n` +
      `Nama: ${auth.user.nama} (${auth.user.id})\n` +
      `Divisi: ${auth.user.divisi}\n` +
      `Pengajuan: ${jenisIzin} (${jumlahHari} Hari)\n` +
      `Periode: ${tglMulai} s/d ${tglSelesai}\n` +
      `Alasan: ${keterangan}\n` +
      `Mohon arahan dan persetujuan. Terima kasih.`;

    return NextResponse.json({
      success: true,
      message: `Permohonan ${jenisIzin} berhasil diajukan dengan ID: ${izinId}`,
      waLink: `https://wa.me/${config.NomorWAAdmin}?text=${encodeURIComponent(waMessage)}`,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal mengajukan izin";
    return NextResponse.json(
      { success: false, message: `Gagal mengajukan izin: ${msg}` },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, logPresensi, pengajuanIzin } from "@/db";
import { extractTokenFromRequest, verifikasiSesiServer } from "@/lib/auth";
import { getWibParts } from "@/lib/attendance";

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

    const db = getDb();
    const wib = getWibParts();

    if (body.type === "PULANG_DARURAT") {
      const logId = String(body.logId || "").trim();
      const keputusan = String(body.keputusan || "").trim();
      const catatanPengawas = String(body.catatanPengawas || "").trim();

      if (!logId || (keputusan !== "Disetujui" && keputusan !== "Ditolak")) {
        return NextResponse.json({
          success: false,
          message: "Parameter keputusan pengawas tidak valid.",
        });
      }

      const existing = await db
        .select({ logId: logPresensi.logId })
        .from(logPresensi)
        .where(eq(logPresensi.logId, logId));
      if (existing.length === 0) {
        return NextResponse.json({
          success: false,
          message: `Log presensi ${logId} tidak ditemukan.`,
        });
      }

      await db
        .update(logPresensi)
        .set({
          statusApprovalPulang: keputusan,
          catatanPengawasPulang: catatanPengawas || `Keputusan pengawas: ${keputusan}`,
          disetujuiPulangOleh: auth.user.nama || "Pengawas / Admin",
          waktuApprovalPulang: wib.dateTimeStr,
        })
        .where(eq(logPresensi.logId, logId));

      return NextResponse.json({
        success: true,
        message: `Pengajuan kepulangan ${logId} telah ${keputusan} oleh ${auth.user.nama}.`,
      });
    }

    // Default: Izin approval
    const izinId = String(body.izinId || "").trim();
    const keputusan = String(body.keputusan || "").trim();
    const catatanAdmin = String(body.catatanAdmin || "Diputuskan").trim();

    const existingIzin = await db
      .select({ izinId: pengajuanIzin.izinId })
      .from(pengajuanIzin)
      .where(eq(pengajuanIzin.izinId, izinId));
    if (existingIzin.length === 0) {
      return NextResponse.json({
        success: false,
        message: `Data pengajuan ID ${izinId} tidak ditemukan.`,
      });
    }

    await db
      .update(pengajuanIzin)
      .set({
        statusApproval: keputusan,
        catatanAdmin: `${catatanAdmin} (${auth.user.nama})`,
        approvedAt: wib.dateTimeStr,
      })
      .where(eq(pengajuanIzin.izinId, izinId));

    return NextResponse.json({
      success: true,
      message: `Pengajuan ${izinId} berhasil ${keputusan}.`,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memproses persetujuan";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

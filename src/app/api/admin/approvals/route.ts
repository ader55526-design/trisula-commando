import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, logPresensi, pengajuanIzin } from "@/db";
import { extractTokenFromRequest, verifikasiSesiServer } from "@/lib/auth";
import {
  formatDurasiJamKerja,
  getTargetJadwalShift,
  getWibParts,
  hitungDurasiMenitLintasTanggal,
  hitungKeterlambatanMenit,
  normalisasiJamHms,
  normalisasiTanggalYmd,
} from "@/lib/attendance";
import { getServerConfig } from "@/lib/config-server";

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

    if (body.type === "TUTUP_SESI_ADMIN") {
      const logId = String(body.logId || "").trim();
      const catatanAdmin = String(body.catatanAdmin || "Ditutup manual oleh Admin / Danru").trim();
      if (!logId) {
        return NextResponse.json({ success: false, message: "Log ID tidak valid." });
      }

      const existing = await db
        .select()
        .from(logPresensi)
        .where(eq(logPresensi.logId, logId));
      if (existing.length === 0) {
        return NextResponse.json({
          success: false,
          message: `Log presensi ${logId} tidak ditemukan.`,
        });
      }

      const row = existing[0];
      if (normalisasiJamHms(row.jamPulang)) {
        return NextResponse.json({
          success: false,
          message: `Sesi ${logId} sudah berstatus selesai/absen pulang.`,
        });
      }

      const tglMasuk = normalisasiTanggalYmd(row.tanggal) || wib.todayStr;
      const jm = normalisasiJamHms(row.jamMasuk) || wib.timeFullStr;
      const durasiMenit = hitungDurasiMenitLintasTanggal(
        tglMasuk,
        jm,
        wib.todayStr,
        wib.timeFullStr
      );
      const totalJamStr = formatDurasiJamKerja(durasiMenit);

      await db
        .update(logPresensi)
        .set({
          jamPulang: wib.timeFullStr,
          statusPulang: "Ditutup Admin",
          alasanPulangCepat: row.alasanPulangCepat || catatanAdmin,
          totalJamKerja: totalJamStr,
          statusApprovalPulang: "Disetujui",
          catatanPengawasPulang: catatanAdmin,
          disetujuiPulangOleh: auth.user.nama || "Admin",
          waktuApprovalPulang: wib.dateTimeStr,
        })
        .where(eq(logPresensi.logId, logId));

      return NextResponse.json({
        success: true,
        message: `Sesi aktif ${row.nama} (${row.shift}) berhasil ditutup oleh ${auth.user.nama}. Personel kini dapat absen shift baru.`,
      });
    }

    if (body.type === "KOREKSI_SHIFT") {
      const logId = String(body.logId || "").trim();
      const shiftBaru = String(body.shiftBaru || "").trim();
      const allowedShifts = ["Shift 1", "Shift 2", "Shift 3", "Shift Sekwan"];
      if (!logId || !allowedShifts.includes(shiftBaru)) {
        return NextResponse.json({
          success: false,
          message: "Parameter koreksi shift tidak valid.",
        });
      }

      const existing = await db
        .select()
        .from(logPresensi)
        .where(eq(logPresensi.logId, logId));
      if (existing.length === 0) {
        return NextResponse.json({
          success: false,
          message: `Log presensi ${logId} tidak ditemukan.`,
        });
      }

      const row = existing[0];
      const config = await getServerConfig();
      const jadwal = getTargetJadwalShift(config, shiftBaru);
      const jamMasukShort = (normalisasiJamHms(row.jamMasuk) || row.jamMasuk || "00:00:00").substring(0, 5);
      const terlambatMenit = hitungKeterlambatanMenit(
        jadwal.mulai,
        jamMasukShort,
        shiftBaru === "Shift 3"
      );
      const statusMasukBaru = terlambatMenit > 0 ? "Terlambat" : "Tepat Waktu";

      await db
        .update(logPresensi)
        .set({
          shift: shiftBaru,
          statusMasuk: statusMasukBaru,
        })
        .where(eq(logPresensi.logId, logId));

      return NextResponse.json({
        success: true,
        message: `Shift ${row.nama} (${logId}) berhasil dikoreksi menjadi ${shiftBaru} (${statusMasukBaru}).`,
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

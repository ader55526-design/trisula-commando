import { NextResponse } from "next/server";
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
    const karyawanId = url.searchParams.get("karyawanId") || "SEMUA";
    const status = url.searchParams.get("status") || "SEMUA";

    const db = getDb();
    const rows = await db.select().from(logPresensi);
    const filteredList: Array<Record<string, string>> = [];
    let totalHadir = 0;
    let totalTerlambat = 0;

    for (const r of rows) {
      const rTgl = normalisasiTanggalYmd(r.tanggal);
      if (tglAwal && rTgl < tglAwal) continue;
      if (tglAkhir && rTgl > tglAkhir) continue;
      if (divisi !== "SEMUA" && r.divisi !== divisi) continue;
      if (karyawanId !== "SEMUA" && r.karyawanId !== karyawanId) continue;
      if (status !== "SEMUA" && r.statusMasuk !== status) continue;

      totalHadir++;
      if (r.statusMasuk === "Terlambat") totalTerlambat++;

      filteredList.push({
        logId: r.logId,
        tanggal: rTgl,
        karyawanId: r.karyawanId,
        nama: r.nama,
        divisi: r.divisi,
        shift: r.shift,
        jamMasuk: normalisasiJamHms(r.jamMasuk) || r.jamMasuk,
        statusMasuk: r.statusMasuk,
        fotoMasuk: r.fotoMasuk,
        jamPulang: normalisasiJamHms(r.jamPulang) || r.jamPulang,
        statusPulang: r.statusPulang,
        fotoPulang: r.fotoPulang,
        alasanTerlambat: r.alasanTerlambat,
        alasanLuarRadius: r.alasanLuarRadiusMasuk,
        totalJam: r.totalJamKerja,
        statusApprovalPulang: r.statusApprovalPulang || "",
      });
    }

    return NextResponse.json({
      success: true,
      summary: {
        totalHadir,
        totalTerlambat,
        persentaseKetepatan:
          totalHadir > 0
            ? `${Math.round(((totalHadir - totalTerlambat) / totalHadir) * 100)}%`
            : "0%",
      },
      list: filteredList,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memuat rekap";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

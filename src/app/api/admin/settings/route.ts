import { NextResponse } from "next/server";
import { getDb, pengaturanSistem } from "@/db";
import { extractTokenFromRequest, verifikasiSesiServer } from "@/lib/auth";
import { isValidGps } from "@/lib/attendance";
import { invalidateConfigCache } from "@/lib/config-server";

async function upsertSetting(kunci: string, nilai: string, keterangan: string) {
  const db = getDb();
  await db
    .insert(pengaturanSistem)
    .values({ kunci, nilai, keterangan })
    .onConflictDoUpdate({
      target: pengaturanSistem.kunci,
      set: { nilai },
    });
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

    if (body.type === "LOKASI") {
      const latStr = String(body.latitude ?? "").replace(/,/g, ".").trim();
      const lngStr = String(body.longitude ?? "").replace(/,/g, ".").trim();
      const lat = parseFloat(latStr);
      const lng = parseFloat(lngStr);
      const radius = parseInt(String(body.radius ?? "50").replace(/,/g, ".").trim(), 10);
      const bgLogin =
        body.backgroundLoginUrl !== undefined ? String(body.backgroundLoginUrl).trim() : null;

      if (!isValidGps(lat, lng) || Number.isNaN(radius) || radius <= 0) {
        return NextResponse.json({
          success: false,
          message: "Koordinat atau radius tidak valid!",
        });
      }

      await upsertSetting("LokasiKantorLat", latStr, "Garis lintang kantor pusat");
      await upsertSetting("LokasiKantorLng", lngStr, "Garis bujur kantor pusat");
      await upsertSetting("RadiusMeter", String(radius), "Radius absensi aman (meter)");
      if (bgLogin !== null) {
        await upsertSetting("BackgroundLoginURL", bgLogin, "URL gambar background login kustom");
      }
      invalidateConfigCache();

      return NextResponse.json({
        success: true,
        message: `Koordinat markas (${latStr}, ${lngStr}) & radius (${radius}m) berhasil disimpan ke Neon!`,
        config: {
          LokasiKantorLat: lat,
          LokasiKantorLng: lng,
          RadiusMeter: radius,
          ...(bgLogin !== null ? { BackgroundLoginURL: bgLogin } : {}),
        },
      });
    }

    // Shift & work standards
    const keys: Array<[string, string, string]> = [
      ["Shift1Mulai", String(body.Shift1Mulai || "06:30"), "Jam masuk Shift 1"],
      ["Shift1Selesai", String(body.Shift1Selesai || "14:30"), "Jam pulang Shift 1"],
      ["Shift2Mulai", String(body.Shift2Mulai || "14:30"), "Jam masuk Shift 2"],
      ["Shift2Selesai", String(body.Shift2Selesai || "22:30"), "Jam pulang Shift 2"],
      ["Shift3Mulai", String(body.Shift3Mulai || "22:30"), "Jam masuk Shift 3"],
      ["Shift3Selesai", String(body.Shift3Selesai || "06:30"), "Jam pulang Shift 3"],
      ["ShiftSekwanMulai", String(body.ShiftSekwanMulai || "07:30"), "Jam masuk Shift Sekwan"],
      ["ShiftSekwanSelesai", String(body.ShiftSekwanSelesai || "16:30"), "Jam pulang Shift Sekwan"],
      [
        "StandarKerjaLapanganMenit",
        String(parseInt(String(body.StandarKerjaLapanganMenit || "480"), 10) || 480),
        "Standar minimal kerja lapangan (menit)",
      ],
      [
        "StandarKerjaSekwanMenit",
        String(parseInt(String(body.StandarKerjaSekwanMenit || "540"), 10) || 540),
        "Standar minimal kerja Sekwan inc. istirahat (menit)",
      ],
      [
        "IstirahatMenit",
        String(
          body.IstirahatMenit !== undefined && body.IstirahatMenit !== null && body.IstirahatMenit !== ""
            ? Math.max(0, parseInt(String(body.IstirahatMenit), 10) || 0)
            : 60
        ),
        "Waktu istirahat harian (menit)",
      ],
    ];

    for (const [k, v, ket] of keys) {
      await upsertSetting(k, v, ket);
    }
    invalidateConfigCache();

    return NextResponse.json({
      success: true,
      message: "Jadwal shift & standar kerja berhasil diperbarui di Neon!",
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal menyimpan pengaturan";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

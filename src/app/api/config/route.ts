import { NextResponse } from "next/server";
import { getServerConfig } from "@/lib/config-server";

export async function GET() {
  try {
    const cfg = await getServerConfig();
    return NextResponse.json({
      success: true,
      config: {
        NamaInstansi: cfg.NamaInstansi,
        LokasiKantorLat: cfg.LokasiKantorLat,
        LokasiKantorLng: cfg.LokasiKantorLng,
        RadiusMeter: cfg.RadiusMeter,
        StandarKerjaLapanganMenit: cfg.StandarKerjaLapanganMenit,
        StandarKerjaSekwanMenit: cfg.StandarKerjaSekwanMenit,
        IstirahatMenit: cfg.IstirahatMenit,
        BackgroundLoginURL: cfg.BackgroundLoginURL || "",
        Shift1Mulai: cfg.Shift1Mulai,
        Shift1Selesai: cfg.Shift1Selesai,
        Shift2Mulai: cfg.Shift2Mulai,
        Shift2Selesai: cfg.Shift2Selesai,
        Shift3Mulai: cfg.Shift3Mulai,
        Shift3Selesai: cfg.Shift3Selesai,
        ShiftSekwanMulai: cfg.ShiftSekwanMulai,
        ShiftSekwanSelesai: cfg.ShiftSekwanSelesai,
        MaxShiftPerHari: cfg.MaxShiftPerHari,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memuat konfigurasi sistem";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

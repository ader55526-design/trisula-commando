import { NextResponse } from "next/server";
import { getDb, dataKaryawan, logPresensi, pengajuanIzin, pengaduanDisiplin } from "@/db";
import { extractTokenFromRequest, isStatusAktif, verifikasiSesiServer } from "@/lib/auth";
import { getServerConfig } from "@/lib/config-server";
import { getWibParts, normalisasiJamHms, normalisasiTanggalYmd } from "@/lib/attendance";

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

    const config = await getServerConfig();
    const wibNow = getWibParts();
    const dateParam = url.searchParams.get("date") || "";
    const filterDate = dateParam.trim()
      ? normalisasiTanggalYmd(dateParam.trim())
      : wibNow.todayStr;

    const db = getDb();
    const [kData, pData, iData, dData] = await Promise.all([
      db.select().from(dataKaryawan),
      db.select().from(logPresensi),
      db.select().from(pengajuanIzin),
      db.select().from(pengaduanDisiplin),
    ]);

    const mapKaryawan: Record<
      string,
      {
        id: string;
        nama: string;
        divisi: string;
        statusPresensi: string;
        jamMasuk: string;
        jamPulang: string;
        statusMasuk: string;
        shift: string;
      }
    > = {};
    let totalPersonelAktif = 0;

    for (const kRow of kData) {
      if (
        String(kRow.role).toLowerCase() !== "admin" &&
        isStatusAktif(kRow.status)
      ) {
        totalPersonelAktif++;
        mapKaryawan[kRow.id] = {
          id: kRow.id,
          nama: kRow.nama,
          divisi: kRow.divisi,
          statusPresensi: "Alpha / Belum Absen",
          jamMasuk: "-",
          jamPulang: "-",
          statusMasuk: "-",
          shift: "-",
        };
      }
    }

    let countHadir = 0;
    let countTerlambat = 0;
    let countTepatWaktu = 0;
    const logPresensiHariIni: Array<Record<string, string>> = [];
    const pendingPulangDaruratList: Array<Record<string, string>> = [];
    const datesWithActivityMap: Record<string, number> = {};

    // Prepare 7-day trend buckets
    const tglList: string[] = [];
    const labelTanggal: string[] = [];
    const tanggalMap: Record<string, { tepat: number; telat: number }> = {};
    for (let d = 6; d >= 0; d--) {
      const dt = new Date(Date.now() - d * 86400000);
      const p = getWibParts(dt);
      tglList.push(p.todayStr);
      labelTanggal.push(p.labelDdMm);
      tanggalMap[p.todayStr] = { tepat: 0, telat: 0 };
    }

    for (const pRow of pData) {
      const rowTgl = normalisasiTanggalYmd(pRow.tanggal);
      if (rowTgl) datesWithActivityMap[rowTgl] = (datesWithActivityMap[rowTgl] || 0) + 1;

      if (rowTgl && tanggalMap[rowTgl]) {
        if (pRow.statusMasuk === "Terlambat") tanggalMap[rowTgl].telat++;
        else tanggalMap[rowTgl].tepat++;
      }

      if (pRow.statusApprovalPulang === "Menunggu Persetujuan Pengawas") {
        pendingPulangDaruratList.push({
          logId: pRow.logId,
          tanggal: rowTgl || pRow.tanggal,
          id: pRow.karyawanId,
          nama: pRow.nama,
          divisi: pRow.divisi,
          shift: pRow.shift,
          jamMasuk: normalisasiJamHms(pRow.jamMasuk) || pRow.jamMasuk,
          jamPulang: normalisasiJamHms(pRow.jamPulang) || pRow.jamPulang,
          lokasiPulang: pRow.lokasiPulang || "-",
          jarakPulang: pRow.jarakPulang || "-",
          statusPulang: pRow.statusPulang,
          alasanPulangCepat: pRow.alasanPulangCepat || "-",
          totalJam: pRow.totalJamKerja || "-",
          statusApprovalPulang: pRow.statusApprovalPulang,
        });
      }

      if (rowTgl === filterDate) {
        const sMasuk = pRow.statusMasuk;
        if (sMasuk === "Terlambat") countTerlambat++;
        else countTepatWaktu++;
        countHadir++;

        if (mapKaryawan[pRow.karyawanId]) {
          mapKaryawan[pRow.karyawanId].statusPresensi = sMasuk;
          mapKaryawan[pRow.karyawanId].jamMasuk =
            normalisasiJamHms(pRow.jamMasuk) || pRow.jamMasuk;
          mapKaryawan[pRow.karyawanId].jamPulang =
            normalisasiJamHms(pRow.jamPulang) || pRow.jamPulang || "-";
          mapKaryawan[pRow.karyawanId].statusMasuk = sMasuk;
          mapKaryawan[pRow.karyawanId].shift = pRow.shift;
        }

        logPresensiHariIni.push({
          logId: pRow.logId,
          tanggal: rowTgl,
          id: pRow.karyawanId,
          nama: pRow.nama,
          divisi: pRow.divisi,
          shift: pRow.shift,
          jamMasuk: normalisasiJamHms(pRow.jamMasuk) || pRow.jamMasuk,
          statusMasuk: sMasuk,
          fotoMasuk: pRow.fotoMasuk,
          jamPulang: normalisasiJamHms(pRow.jamPulang) || pRow.jamPulang,
          statusPulang: pRow.statusPulang,
          fotoPulang: pRow.fotoPulang,
          lokasiPulang: pRow.lokasiPulang || "",
          alasanTerlambat: pRow.alasanTerlambat,
          alasanLuarRadius: pRow.alasanLuarRadiusMasuk,
          alasanPulangCepat: pRow.alasanPulangCepat,
          totalJam: pRow.totalJamKerja,
          statusApprovalPulang: pRow.statusApprovalPulang || "",
          catatanPengawasPulang: pRow.catatanPengawasPulang || "",
          disetujuiPulangOleh: pRow.disetujuiPulangOleh || "",
        });
      }
    }

    let countIzinHariIni = 0;
    const pendingIzinList: Array<Record<string, string | number>> = [];

    for (const iRow of iData) {
      if (
        iRow.statusApproval === "Disetujui" &&
        filterDate >= iRow.tanggalMulai &&
        filterDate <= iRow.tanggalSelesai
      ) {
        countIzinHariIni++;
        if (mapKaryawan[iRow.karyawanId]) {
          mapKaryawan[iRow.karyawanId].statusPresensi = `${iRow.jenisIzin} (Disetujui)`;
        }
      }
      if (iRow.statusApproval === "Menunggu Persetujuan") {
        pendingIzinList.push({
          izinId: iRow.izinId,
          tanggalPengajuan: iRow.tanggalPengajuan,
          karyawanId: iRow.karyawanId,
          nama: iRow.nama,
          divisi: iRow.divisi,
          jenisIzin: iRow.jenisIzin,
          tanggalMulai: iRow.tanggalMulai,
          tanggalSelesai: iRow.tanggalSelesai,
          jumlahHari: iRow.jumlahHari,
          keterangan: iRow.keterangan,
          lampiranUrl: iRow.lampiranUrl,
        });
      }
    }

    let countAduanPending = 0;
    for (const dRow of dData) {
      if (
        dRow.statusInvestigasi === "Menunggu Peninjauan" ||
        dRow.statusInvestigasi === "Dalam Investigasi"
      ) {
        countAduanPending++;
      }
    }

    const countAlpha = Math.max(0, totalPersonelAktif - countHadir - countIzinHariIni);

    return NextResponse.json({
      success: true,
      todayStr: wibNow.todayStr,
      filterDate,
      config,
      kpi: {
        totalPersonel: totalPersonelAktif,
        hadir: countHadir,
        tepatWaktu: countTepatWaktu,
        terlambat: countTerlambat,
        izinSakit: countIzinHariIni,
        alpha: countAlpha,
        aduanPending: countAduanPending,
      },
      tren7Hari: {
        labels: labelTanggal,
        tepatWaktu: tglList.map((t) => tanggalMap[t].tepat),
        terlambat: tglList.map((t) => tanggalMap[t].telat),
      },
      logPresensiHariIni,
      pendingIzinList,
      pendingPulangDaruratList,
      datesWithActivity: Object.keys(datesWithActivityMap),
      listStatusPersonel: Object.values(mapKaryawan),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memuat dashboard";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

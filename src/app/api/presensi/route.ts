import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, logPresensi } from "@/db";
import { extractTokenFromRequest, verifikasiSesiServer } from "@/lib/auth";
import { getServerConfig } from "@/lib/config-server";
import {
  formatDurasiJamKerja,
  generateSequentialId,
  getStandarMinimalMenitShift,
  getTargetJadwalShift,
  getWibParts,
  hitungDurasiMenitLintasTanggal,
  hitungJarakMeter,
  hitungKeterlambatanMenit,
  hitungSisaMenitJadwalPulang,
  isValidGps,
  normalisasiJamHms,
  normalisasiTanggalYmd,
  parseWaktuWibKeEpochMs,
} from "@/lib/attendance";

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

    const userId = auth.user.id;
    const userNama = auth.user.nama;
    const userDivisi = auth.user.divisi;

    const jenisAksi = String(body.jenisAksi || "").trim();
    const rawShift = String(body.shift || "Shift 1").trim();
    const isSekwanUser = userDivisi.toLowerCase().includes("sekwan");
    const allowedShifts = ["Shift 1", "Shift 2", "Shift 3", "Shift Sekwan"];
    const shift = allowedShifts.includes(rawShift)
      ? rawShift
      : isSekwanUser
      ? "Shift Sekwan"
      : "Shift 1";

    if (jenisAksi === "MASUK") {
      if (!isSekwanUser && shift === "Shift Sekwan") {
        return NextResponse.json({
          success: false,
          message: `Shift Sekwan khusus untuk personel Divisi Sekwan. Personel ${userDivisi} wajib memilih Shift 1, Shift 2, atau Shift 3.`,
        });
      }
      if (isSekwanUser && shift !== "Shift Sekwan") {
        return NextResponse.json({
          success: false,
          message: "Personel Divisi Sekwan wajib menggunakan Shift Sekwan.",
        });
      }
    }
    const userLat = parseFloat(String(body.latitude ?? "").replace(/,/g, ".").trim());
    const userLng = parseFloat(String(body.longitude ?? "").replace(/,/g, ".").trim());
    const fotoBase64 = String(body.fotoBase64 || "");
    let alasanTerlambat = String(body.alasanTerlambat || "").trim();
    let alasanLuarRadius = String(body.alasanLuarRadius || "").trim();
    let alasanPulangCepat = String(body.alasanPulangCepat || "").trim();

    if (!fotoBase64 || !fotoBase64.startsWith("data:image/")) {
      return NextResponse.json({
        success: false,
        message: "Foto selfie verifikasi wajib diambil menggunakan kamera!",
      });
    }

    if (!isValidGps(userLat, userLng)) {
      return NextResponse.json({
        success: false,
        message:
          "Koordinat GPS tidak terbaca atau tidak valid! Pastikan izin lokasi HP aktif dan tekan tombol Kalibrasi GPS.",
      });
    }

    const config = await getServerConfig();
    const nowObj = new Date();
    const wib = getWibParts(nowObj);
    const yesterdayWib = getWibParts(new Date(nowObj.getTime() - 24 * 3600000));

    const jarak = hitungJarakMeter(
      userLat,
      userLng,
      config.LokasiKantorLat,
      config.LokasiKantorLng
    );
    const diLuarRadius = jarak > config.RadiusMeter;

    if (diLuarRadius && !alasanLuarRadius) {
      return NextResponse.json({
        success: false,
        message: `Posisi Anda (${jarak}m) berada di luar batas radius (${config.RadiusMeter}m). Wajib mengisi alasan penugasan luar!`,
      });
    }
    if (!diLuarRadius) alasanLuarRadius = "";

    const db = getDb();
    const userLogs = await db
      .select()
      .from(logPresensi)
      .where(eq(logPresensi.karyawanId, userId));

    const jadwalShift = getTargetJadwalShift(config, shift);
    const maxShiftPerHari = config.MaxShiftPerHari || 2;

    interface SesiDbItem {
      logId: string;
      shift: string;
      jamMasuk: string;
      jamPulang: string;
      tanggal: string;
      isLintasHari: boolean;
    }

    const sesiHariIni: SesiDbItem[] = [];
    let sesiAktif: SesiDbItem | null = null;
    let sesiKemarinBelumPulang: SesiDbItem | null = null;

    for (const row of userLogs) {
      const rowTglNorm = normalisasiTanggalYmd(row.tanggal);
      const rowJamMasukNorm = normalisasiJamHms(row.jamMasuk);
      const rowJamPulangNorm = normalisasiJamHms(row.jamPulang);
      const rowShift = String(row.shift || "Shift 1").trim();

      if (rowTglNorm === wib.todayStr && rowJamMasukNorm) {
        const sItem: SesiDbItem = {
          logId: row.logId,
          shift: rowShift,
          jamMasuk: rowJamMasukNorm,
          jamPulang: rowJamPulangNorm,
          tanggal: rowTglNorm,
          isLintasHari: false,
        };
        sesiHariIni.push(sItem);
        if (!sItem.jamPulang) sesiAktif = sItem;
      } else if (rowTglNorm === yesterdayWib.todayStr && !rowJamPulangNorm && rowJamMasukNorm) {
        sesiKemarinBelumPulang = {
          logId: row.logId,
          shift: rowShift,
          jamMasuk: rowJamMasukNorm,
          jamPulang: "",
          tanggal: yesterdayWib.todayStr,
          isLintasHari: true,
        };
      }
    }

    if (!sesiAktif && sesiKemarinBelumPulang) {
      const durasiSemalam = hitungDurasiMenitLintasTanggal(
        yesterdayWib.todayStr,
        sesiKemarinBelumPulang.jamMasuk,
        wib.todayStr,
        wib.timeFullStr
      );
      if (
        sesiKemarinBelumPulang.shift === "Shift 3" ||
        (durasiSemalam >= 0 && durasiSemalam < 1080)
      ) {
        sesiAktif = sesiKemarinBelumPulang;
      }
    }

    if (jenisAksi === "MASUK") {
      if (sesiAktif) {
        const infoSesiMasuk = sesiAktif.isLintasHari
          ? ` (Masuk kemarin ${sesiAktif.tanggal} jam ${sesiAktif.jamMasuk})`
          : ` (Jam Masuk: ${sesiAktif.jamMasuk})`;
        return NextResponse.json({
          success: false,
          message: `Anda masih memiliki sesi ${sesiAktif.shift} yang belum Absen Pulang${infoSesiMasuk}.`,
        });
      }

      if (sesiHariIni.length >= maxShiftPerHari) {
        return NextResponse.json({
          success: false,
          message: `Kuota maksimal ${maxShiftPerHari} sesi shift untuk hari ini (${wib.todayStr}) sudah terpenuhi.`,
        });
      }

      let statusMasuk = "Tepat Waktu";
      const terlambatMenit = hitungKeterlambatanMenit(
        jadwalShift.mulai,
        wib.timeShortStr,
        shift === "Shift 3"
      );
      if (terlambatMenit > 0) {
        statusMasuk = "Terlambat";
        if (!alasanTerlambat) {
          return NextResponse.json({
            success: false,
            message: `Waktu masuk Anda (${wib.timeShortStr}) melampaui jadwal ${shift} (${jadwalShift.mulai}). Wajib mengisi alasan keterlambatan!`,
          });
        }
      } else {
        alasanTerlambat = "";
      }

      const todayPrefix = `LOG-${wib.todayStr.replace(/-/g, "")}-`;
      const allLogsToday = await db
        .select({ logId: logPresensi.logId })
        .from(logPresensi);
      const logId = generateSequentialId(
        allLogsToday.map((r) => r.logId),
        todayPrefix
      );
      const noSesi = sesiHariIni.length + 1;

      await db.insert(logPresensi).values({
        logId,
        tanggal: wib.todayStr,
        karyawanId: userId,
        nama: userNama,
        divisi: userDivisi,
        shift,
        jamMasuk: wib.timeFullStr,
        fotoMasuk: fotoBase64,
        lokasiMasuk: `${userLat}, ${userLng}`,
        jarakMasuk: `${jarak} m`,
        statusMasuk,
        alasanTerlambat,
        alasanLuarRadiusMasuk: alasanLuarRadius,
      });

      const labelSesi =
        noSesi === 1 ? "Sesi 1" : `Sesi ${noSesi} (Shift Lanjutan)`;

      return NextResponse.json({
        success: true,
        message: `Absen Masuk ${labelSesi} Berhasil! Status: ${statusMasuk} (${wib.timeFullStr})`,
        data: {
          logId,
          tanggal: wib.todayStr,
          jamMasuk: wib.timeFullStr,
          jamMasukEpochMs: parseWaktuWibKeEpochMs(wib.todayStr, wib.timeFullStr),
          standarMinimalMenit: getStandarMinimalMenitShift(shift, config),
          statusMasuk,
          fotoMasuk: fotoBase64,
          sesiKe: noSesi,
        },
      });
    }

    if (jenisAksi === "PULANG") {
      if (!sesiAktif) {
        if (sesiHariIni.length === 0) {
          return NextResponse.json({
            success: false,
            message:
              "Anda belum melakukan Absen Masuk hari ini. Wajib absen masuk terlebih dahulu!",
          });
        }
        return NextResponse.json({
          success: false,
          message: `Seluruh sesi presensi Anda hari ini (${sesiHariIni.length} shift) telah selesai.`,
        });
      }

      const jamMasukTercatat = normalisasiJamHms(sesiAktif.jamMasuk);
      const shiftTercatat = sesiAktif.shift || shift;
      const tanggalTercatat = normalisasiTanggalYmd(sesiAktif.tanggal) || wib.todayStr;
      const isLintasHari = sesiAktif.isLintasHari || tanggalTercatat !== wib.todayStr;

      if (!jamMasukTercatat) {
        return NextResponse.json({
          success: false,
          message:
            "Data waktu check-in di database tidak terbaca valid. Muat ulang aplikasi dan hubungi pengawas.",
        });
      }

      const jadwalPulangShift = getTargetJadwalShift(config, shiftTercatat);
      let durasiMenit = hitungDurasiMenitLintasTanggal(
        tanggalTercatat,
        jamMasukTercatat,
        wib.todayStr,
        wib.timeFullStr
      );
      if (durasiMenit < 0) durasiMenit = 0;

      const durasiJam = formatDurasiJamKerja(durasiMenit);
      const standarMinimalMenit = getStandarMinimalMenitShift(shiftTercatat, config);
      const sisaMenitJadwal = hitungSisaMenitJadwalPulang(
        tanggalTercatat,
        jamMasukTercatat,
        jadwalPulangShift.mulai,
        jadwalPulangShift.selesai,
        wib.todayStr,
        wib.timeFullStr
      );

      const belumPenuhSekwan =
        shiftTercatat === "Shift Sekwan" && durasiMenit < standarMinimalMenit;
      let statusPulang = "Selesai Shift";
      let statusApprovalPulang = "Otomatis Sah";
      const lemburMenit = sisaMenitJadwal < -15 ? Math.abs(sisaMenitJadwal) : 0;

      if (durasiMenit < 60) {
        statusPulang = `Pulang Darurat (${durasiJam})`;
        statusApprovalPulang = "Menunggu Persetujuan Pengawas";
        if (!alasanPulangCepat) {
          return NextResponse.json({
            success: false,
            message: `DURASI KERJA BELUM MEMENUHI STANDAR! Anda baru bertugas ${durasiJam}. Wajib mengisi alasan kepulangan darurat yang sebenarnya!`,
          });
        }
      } else if (sisaMenitJadwal > 0 || belumPenuhSekwan) {
        const infoKurang =
          sisaMenitJadwal > 0
            ? `${formatDurasiJamKerja(sisaMenitJadwal)} dari jadwal ${jadwalPulangShift.selesai} WIB`
            : `${formatDurasiJamKerja(standarMinimalMenit - durasiMenit)} dari standar minimal`;
        statusPulang = `Pulang Cepat (${durasiJam})`;
        statusApprovalPulang = "Menunggu Persetujuan Pengawas";
        if (!alasanPulangCepat) {
          return NextResponse.json({
            success: false,
            message: `WAKTU KERJA BELUM MEMENUHI STANDAR (${infoKurang}). Wajib mengisi alasan kepulangan lebih awal!`,
          });
        }
      } else {
        statusPulang = "Selesai Shift";
        statusApprovalPulang = "Otomatis Sah";
        alasanPulangCepat = "";
      }

      await db
        .update(logPresensi)
        .set({
          jamPulang: wib.timeFullStr,
          fotoPulang: fotoBase64,
          lokasiPulang: `${userLat}, ${userLng}`,
          jarakPulang: `${jarak} m`,
          statusPulang,
          alasanPulangCepat,
          totalJamKerja: durasiJam,
          statusApprovalPulang,
        })
        .where(eq(logPresensi.logId, sesiAktif.logId));

      const infoLembur =
        lemburMenit > 0 ? ` | Lembur: +${formatDurasiJamKerja(lemburMenit)}` : "";
      const labelShift = shiftTercatat + (isLintasHari ? " Lintas Hari" : "");

      return NextResponse.json({
        success: true,
        message: `Absen Pulang Berhasil (${labelShift})! Status: ${statusPulang} (Total Jam: ${durasiJam}${infoLembur})`,
        data: {
          jamPulang: wib.timeFullStr,
          statusPulang,
          fotoPulang: fotoBase64,
          totalJam: durasiJam,
          lemburMenit,
          isLintasHari,
        },
      });
    }

    return NextResponse.json({
      success: false,
      message: "Jenis aksi presensi tidak valid.",
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memproses presensi";
    return NextResponse.json(
      { success: false, message: `Gagal memproses presensi: ${msg}` },
      { status: 500 }
    );
  }
}

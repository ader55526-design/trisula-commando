import { NextResponse } from "next/server";
import {
  getDb,
  dataKaryawan,
  logPresensi,
  pengaduanDisiplin,
  pengajuanIzin,
  pengaturanSistem,
} from "@/db";
import { extractTokenFromRequest, verifikasiSesiServer } from "@/lib/auth";
import { csvRowsToObjects, pickField } from "@/lib/csv";
import { getWibParts, normalisasiJamHms, normalisasiTanggalYmd } from "@/lib/attendance";
import { invalidateConfigCache } from "@/lib/config-server";

type SheetTarget =
  | "DataKaryawan"
  | "LogPresensi"
  | "PengajuanIzin"
  | "PengaduanDisiplin"
  | "PengaturanSistem";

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

    const target = String(body.targetSheet || "") as SheetTarget;
    const csvText = String(body.csvText || "");
    if (!csvText.trim()) {
      return NextResponse.json({
        success: false,
        message: "Isi file CSV kosong atau belum dipilih.",
      });
    }

    const rows = csvRowsToObjects(csvText);
    if (rows.length === 0) {
      return NextResponse.json({
        success: false,
        message: "CSV tidak memiliki baris data (pastikan baris pertama berisi header kolom Google Sheets).",
      });
    }

    const db = getDb();
    const wib = getWibParts();
    let importedCount = 0;

    if (target === "DataKaryawan") {
      for (const r of rows) {
        const id = pickField(r, ["ID", "NIK", "IDKaryawan", "IDPersonel"]);
        const nama = pickField(r, ["Nama", "NamaLengkap"]);
        if (!id || !nama) continue;
        const password = pickField(r, ["Password", "PIN", "Pass"], "123456");
        const divisi = pickField(r, ["Divisi", "Unit", "Bagian"], "Pengamanan");
        const jabatan = pickField(r, ["Jabatan", "Pangkat", "Posisi"], "Anggota");
        const noWhatsapp = pickField(r, ["NoWhatsApp", "WhatsApp", "WA", "NoHP"], "");
        const roleRaw = pickField(r, ["Role", "Peran", "Level"], "Karyawan");
        const role = roleRaw.toLowerCase() === "admin" ? "Admin" : "Karyawan";
        const status = pickField(r, ["Status", "StatusAkun"], "Aktif");
        const createdAt = pickField(r, ["CreatedAt"], wib.dateTimeStr);

        await db
          .insert(dataKaryawan)
          .values({ id, nama, password, divisi, jabatan, noWhatsapp, role, status, createdAt })
          .onConflictDoUpdate({
            target: dataKaryawan.id,
            set: { nama, password, divisi, jabatan, noWhatsapp, role, status },
          });
        importedCount++;
      }
    } else if (target === "LogPresensi") {
      for (let idx = 0; idx < rows.length; idx++) {
        const r = rows[idx];
        const karyawanId = pickField(r, ["KaryawanID", "ID"]);
        const tanggal = normalisasiTanggalYmd(pickField(r, ["Tanggal"]));
        if (!karyawanId || !tanggal) continue;
        const logId =
          pickField(r, ["LogID"]) ||
          `LOG-${tanggal.replace(/-/g, "")}-IMP${String(idx + 1).padStart(3, "0")}`;

        const payload = {
          logId,
          tanggal,
          karyawanId,
          nama: pickField(r, ["Nama"], karyawanId),
          divisi: pickField(r, ["Divisi"], "Pengamanan"),
          shift: pickField(r, ["Shift"], "Shift 1"),
          jamMasuk: normalisasiJamHms(pickField(r, ["JamMasuk"])) || "00:00:00",
          fotoMasuk: pickField(r, ["FotoMasuk"], ""),
          lokasiMasuk: pickField(r, ["LokasiMasuk"], ""),
          jarakMasuk: pickField(r, ["JarakMasuk"], ""),
          statusMasuk: pickField(r, ["StatusMasuk"], "Tepat Waktu"),
          alasanTerlambat: pickField(r, ["AlasanTerlambat"], ""),
          alasanLuarRadiusMasuk: pickField(r, ["AlasanLuarRadiusMasuk"], ""),
          jamPulang: normalisasiJamHms(pickField(r, ["JamPulang"])),
          fotoPulang: pickField(r, ["FotoPulang"], ""),
          lokasiPulang: pickField(r, ["LokasiPulang"], ""),
          jarakPulang: pickField(r, ["JarakPulang"], ""),
          statusPulang: pickField(r, ["StatusPulang"], ""),
          alasanPulangCepat: pickField(r, ["AlasanPulangCepat"], ""),
          totalJamKerja: pickField(r, ["TotalJamKerja", "TotalJam"], ""),
          statusApprovalPulang: pickField(r, ["StatusApprovalPulang"], ""),
          catatanPengawasPulang: pickField(r, ["CatatanPengawasPulang"], ""),
          disetujuiPulangOleh: pickField(r, ["DisetujuiPulangOleh"], ""),
          waktuApprovalPulang: pickField(r, ["WaktuApprovalPulang"], ""),
        };

        await db
          .insert(logPresensi)
          .values(payload)
          .onConflictDoUpdate({
            target: logPresensi.logId,
            set: payload,
          });
        importedCount++;
      }
    } else if (target === "PengajuanIzin") {
      for (let idx = 0; idx < rows.length; idx++) {
        const r = rows[idx];
        const karyawanId = pickField(r, ["KaryawanID", "ID"]);
        if (!karyawanId) continue;
        const izinId =
          pickField(r, ["IzinID"]) || `IZN-IMP-${String(idx + 1).padStart(3, "0")}`;
        const jumlahHari = parseInt(pickField(r, ["JumlahHari"], "1"), 10) || 1;
        const payload = {
          izinId,
          tanggalPengajuan: pickField(r, ["TanggalPengajuan"], wib.dateTimeStr),
          karyawanId,
          nama: pickField(r, ["Nama"], karyawanId),
          divisi: pickField(r, ["Divisi"], "Pengamanan"),
          jenisIzin: pickField(r, ["JenisIzin"], "Izin"),
          tanggalMulai: normalisasiTanggalYmd(pickField(r, ["TanggalMulai"])) || wib.todayStr,
          tanggalSelesai: normalisasiTanggalYmd(pickField(r, ["TanggalSelesai"])) || wib.todayStr,
          jumlahHari,
          keterangan: pickField(r, ["Keterangan"], "-"),
          lampiranUrl: pickField(r, ["LampiranURL"], ""),
          statusApproval: pickField(r, ["StatusApproval"], "Menunggu Persetujuan"),
          catatanAdmin: pickField(r, ["CatatanAdmin"], ""),
          approvedAt: pickField(r, ["ApprovedAt"], ""),
        };
        await db
          .insert(pengajuanIzin)
          .values(payload)
          .onConflictDoUpdate({
            target: pengajuanIzin.izinId,
            set: payload,
          });
        importedCount++;
      }
    } else if (target === "PengaduanDisiplin") {
      for (let idx = 0; idx < rows.length; idx++) {
        const r = rows[idx];
        const namaTerlapor = pickField(r, ["NamaTerlapor"]);
        if (!namaTerlapor) continue;
        const aduanId =
          pickField(r, ["AduanID"]) || `ADU-IMP-${String(idx + 1).padStart(3, "0")}`;
        const payload = {
          aduanId,
          tanggalLapor: pickField(r, ["TanggalLapor"], wib.dateTimeStr),
          pelaporId: pickField(r, ["PelaporID"], "ANONIM"),
          namaPelapor: pickField(r, ["NamaPelapor"], "Anonim"),
          terlaporId: pickField(r, ["TerlaporID"], ""),
          namaTerlapor,
          divisiTerlapor: pickField(r, ["DivisiTerlapor"], ""),
          jenisPelanggaran: pickField(r, ["JenisPelanggaran"], "Lainnya"),
          tanggalKejadian:
            normalisasiTanggalYmd(pickField(r, ["TanggalKejadian"])) || wib.todayStr,
          lokasiKejadian: pickField(r, ["LokasiKejadian"], ""),
          deskripsi: pickField(r, ["Deskripsi"], "-"),
          buktiFotoUrl: pickField(r, ["BuktiFotoURL"], ""),
          statusInvestigasi: pickField(r, ["StatusInvestigasi"], "Menunggu Peninjauan"),
          catatanSanksi: pickField(r, ["CatatanSanksi"], ""),
          diperiksaOleh: pickField(r, ["DiperiksaOleh"], ""),
          waktuTindakLanjut: pickField(r, ["WaktuTindakLanjut"], ""),
        };
        await db
          .insert(pengaduanDisiplin)
          .values(payload)
          .onConflictDoUpdate({
            target: pengaduanDisiplin.aduanId,
            set: payload,
          });
        importedCount++;
      }
    } else if (target === "PengaturanSistem") {
      for (const r of rows) {
        const kunci = pickField(r, ["Kunci", "Key"]);
        if (!kunci) continue;
        let nilai = pickField(r, ["Nilai", "Value"], "");
        if (kunci === "LokasiKantorLat" || kunci === "LokasiKantorLng") {
          nilai = nilai.replace(/,/g, ".").trim();
        }
        const keterangan = pickField(r, ["Keterangan"], "");
        await db
          .insert(pengaturanSistem)
          .values({ kunci, nilai, keterangan })
          .onConflictDoUpdate({
            target: pengaturanSistem.kunci,
            set: { nilai, ...(keterangan ? { keterangan } : {}) },
          });
        importedCount++;
      }
      invalidateConfigCache();
    } else {
      return NextResponse.json({
        success: false,
        message: "Target tabel import tidak dikenal.",
      });
    }

    return NextResponse.json({
      success: true,
      importedCount,
      totalRows: rows.length,
      message: `Berhasil mengimpor ${importedCount} dari ${rows.length} baris ke tabel ${target} di Neon PostgreSQL!`,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal mengimpor CSV";
    return NextResponse.json(
      { success: false, message: `Gagal import CSV: ${msg}` },
      { status: 500 }
    );
  }
}

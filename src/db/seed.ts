import { count } from "drizzle-orm";
import { getDb, dataKaryawan, pengaturanSistem } from "./index";

let seededPromise: Promise<void> | null = null;

export async function ensureDatabaseSeeded() {
  if (!seededPromise) {
    seededPromise = runSeedInternal().catch((err) => {
      seededPromise = null;
      throw err;
    });
  }
  return seededPromise;
}

async function runSeedInternal() {
  const db = getDb();

  const defaultSettings = [
    { kunci: "NamaInstansi", nilai: "TRISULA COMMANDO TACTICAL SQUAD", keterangan: "Nama instansi resmi" },
    { kunci: "LokasiKantorLat", nilai: "-6.358299", keterangan: "Garis lintang kantor pusat (Cikarang)" },
    { kunci: "LokasiKantorLng", nilai: "107.091335", keterangan: "Garis bujur kantor pusat (Cikarang)" },
    { kunci: "RadiusMeter", nilai: "50", keterangan: "Radius absensi aman (meter)" },
    { kunci: "Shift1Mulai", nilai: "06:30", keterangan: "Jam masuk Shift 1" },
    { kunci: "Shift1Selesai", nilai: "14:30", keterangan: "Jam pulang Shift 1" },
    { kunci: "Shift2Mulai", nilai: "14:30", keterangan: "Jam masuk Shift 2" },
    { kunci: "Shift2Selesai", nilai: "22:30", keterangan: "Jam pulang Shift 2" },
    { kunci: "Shift3Mulai", nilai: "22:30", keterangan: "Jam masuk Shift 3" },
    { kunci: "Shift3Selesai", nilai: "06:30", keterangan: "Jam pulang Shift 3 (Lintas Hari)" },
    { kunci: "ShiftSekwanMulai", nilai: "07:30", keterangan: "Jam masuk Shift Sekwan" },
    { kunci: "ShiftSekwanSelesai", nilai: "16:30", keterangan: "Jam pulang Shift Sekwan" },
    { kunci: "StandarKerjaLapanganMenit", nilai: "480", keterangan: "Standar minimal jam kerja shift lapangan (menit)" },
    { kunci: "StandarKerjaSekwanMenit", nilai: "540", keterangan: "Standar minimal jam kerja Sekwan inc. istirahat (menit)" },
    { kunci: "IstirahatMenit", nilai: "60", keterangan: "Waktu istirahat harian (menit)" },
    { kunci: "NomorWAAdmin", nilai: "6281234567890", keterangan: "Nomor WhatsApp admin laporan cepat" },
    { kunci: "BackgroundLoginURL", nilai: "", keterangan: "URL gambar background login kustom" },
    { kunci: "MaxShiftPerHari", nilai: "2", keterangan: "Kuota sesi shift per hari" },
  ];

  await db.insert(pengaturanSistem).values(defaultSettings).onConflictDoNothing();

  const existingCountRes = await db.select({ total: count() }).from(dataKaryawan);
  const totalKaryawan = Number(existingCountRes[0]?.total ?? 0);

  if (totalKaryawan === 0) {
    const nowWib = "2026-12-04 00:00:00";
    await db.insert(dataKaryawan).values([
      {
        id: "TC-ADM01",
        nama: "Komandan Admin",
        password: "admin123",
        divisi: "Markas Komando",
        jabatan: "Perwira Piket / HRD",
        noWhatsapp: "6281234567890",
        role: "Admin",
        status: "Aktif",
        createdAt: nowWib,
      },
      {
        id: "TC-001",
        nama: "Serda Budi Santoso",
        password: "123456",
        divisi: "Pengamanan",
        jabatan: "Danru Regu Alpha",
        noWhatsapp: "6281298765431",
        role: "Karyawan",
        status: "Aktif",
        createdAt: nowWib,
      },
      {
        id: "TC-002",
        nama: "Kopda Dedi Pratama",
        password: "123456",
        divisi: "Pengamanan",
        jabatan: "Anggota Regu Alpha",
        noWhatsapp: "6281298765432",
        role: "Karyawan",
        status: "Aktif",
        createdAt: nowWib,
      },
      {
        id: "TC-003",
        nama: "Praka Eko Wijaya",
        password: "123456",
        divisi: "Patroli",
        jabatan: "Petugas Patroli Bravo",
        noWhatsapp: "6281298765433",
        role: "Karyawan",
        status: "Aktif",
        createdAt: nowWib,
      },
      {
        id: "TC-004",
        nama: "Sertu Rahmat Hidayat",
        password: "123456",
        divisi: "Logistik",
        jabatan: "Staf Perbekalan",
        noWhatsapp: "6281298765434",
        role: "Karyawan",
        status: "Aktif",
        createdAt: nowWib,
      },
      {
        id: "TC-005",
        nama: "Siti Rahmawati, S.E.",
        password: "123456",
        divisi: "Sekwan",
        jabatan: "Staf Administrasi Sekwan",
        noWhatsapp: "6281298765435",
        role: "Karyawan",
        status: "Aktif",
        createdAt: nowWib,
      },
    ]).onConflictDoNothing();
  }
}

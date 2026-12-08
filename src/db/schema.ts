import { pgTable, text, integer, bigint, timestamp, index } from "drizzle-orm/pg-core";

export const dataKaryawan = pgTable("data_karyawan", {
  id: text("id").primaryKey(),
  nama: text("nama").notNull(),
  password: text("password").notNull(),
  divisi: text("divisi").notNull(),
  jabatan: text("jabatan").notNull(),
  noWhatsapp: text("no_whatsapp").notNull().default(""),
  role: text("role").notNull().default("Karyawan"),
  status: text("status").notNull().default("Aktif"),
  createdAt: text("created_at").notNull(),
});

export const logPresensi = pgTable(
  "log_presensi",
  {
    logId: text("log_id").primaryKey(),
    tanggal: text("tanggal").notNull(),
    karyawanId: text("karyawan_id").notNull(),
    nama: text("nama").notNull(),
    divisi: text("divisi").notNull(),
    shift: text("shift").notNull(),
    jamMasuk: text("jam_masuk").notNull(),
    fotoMasuk: text("foto_masuk").notNull().default(""),
    lokasiMasuk: text("lokasi_masuk").notNull().default(""),
    jarakMasuk: text("jarak_masuk").notNull().default(""),
    statusMasuk: text("status_masuk").notNull().default("Tepat Waktu"),
    alasanTerlambat: text("alasan_terlambat").notNull().default(""),
    alasanLuarRadiusMasuk: text("alasan_luar_radius_masuk").notNull().default(""),
    jamPulang: text("jam_pulang").notNull().default(""),
    fotoPulang: text("foto_pulang").notNull().default(""),
    lokasiPulang: text("lokasi_pulang").notNull().default(""),
    jarakPulang: text("jarak_pulang").notNull().default(""),
    statusPulang: text("status_pulang").notNull().default(""),
    alasanPulangCepat: text("alasan_pulang_cepat").notNull().default(""),
    totalJamKerja: text("total_jam_kerja").notNull().default(""),
    statusApprovalPulang: text("status_approval_pulang").notNull().default(""),
    catatanPengawasPulang: text("catatan_pengawas_pulang").notNull().default(""),
    disetujuiPulangOleh: text("disetujui_pulang_oleh").notNull().default(""),
    waktuApprovalPulang: text("waktu_approval_pulang").notNull().default(""),
  },
  (table) => [
    index("idx_log_presensi_tanggal").on(table.tanggal),
    index("idx_log_presensi_karyawan_tgl").on(table.karyawanId, table.tanggal),
    index("idx_log_presensi_approval").on(table.statusApprovalPulang),
  ]
);

export const pengajuanIzin = pgTable(
  "pengajuan_izin",
  {
    izinId: text("izin_id").primaryKey(),
    tanggalPengajuan: text("tanggal_pengajuan").notNull(),
    karyawanId: text("karyawan_id").notNull(),
    nama: text("nama").notNull(),
    divisi: text("divisi").notNull(),
    jenisIzin: text("jenis_izin").notNull(),
    tanggalMulai: text("tanggal_mulai").notNull(),
    tanggalSelesai: text("tanggal_selesai").notNull(),
    jumlahHari: integer("jumlah_hari").notNull().default(1),
    keterangan: text("keterangan").notNull(),
    lampiranUrl: text("lampiran_url").notNull().default(""),
    statusApproval: text("status_approval").notNull().default("Menunggu Persetujuan"),
    catatanAdmin: text("catatan_admin").notNull().default(""),
    approvedAt: text("approved_at").notNull().default(""),
  },
  (table) => [
    index("idx_pengajuan_izin_status").on(table.statusApproval),
    index("idx_pengajuan_izin_dates").on(table.tanggalMulai, table.tanggalSelesai),
  ]
);

export const pengaduanDisiplin = pgTable(
  "pengaduan_disiplin",
  {
    aduanId: text("aduan_id").primaryKey(),
    tanggalLapor: text("tanggal_lapor").notNull(),
    pelaporId: text("pelapor_id").notNull(),
    namaPelapor: text("nama_pelapor").notNull(),
    terlaporId: text("terlapor_id").notNull().default(""),
    namaTerlapor: text("nama_terlapor").notNull(),
    divisiTerlapor: text("divisi_terlapor").notNull().default(""),
    jenisPelanggaran: text("jenis_pelanggaran").notNull(),
    tanggalKejadian: text("tanggal_kejadian").notNull(),
    lokasiKejadian: text("lokasi_kejadian").notNull().default(""),
    deskripsi: text("deskripsi").notNull(),
    buktiFotoUrl: text("bukti_foto_url").notNull().default(""),
    statusInvestigasi: text("status_investigasi").notNull().default("Menunggu Peninjauan"),
    catatanSanksi: text("catatan_sanksi").notNull().default(""),
    diperiksaOleh: text("diperiksa_oleh").notNull().default(""),
    waktuTindakLanjut: text("waktu_tindak_lanjut").notNull().default(""),
  },
  (table) => [index("idx_pengaduan_status").on(table.statusInvestigasi)]
);

export const pengaturanSistem = pgTable("pengaturan_sistem", {
  kunci: text("kunci").primaryKey(),
  nilai: text("nilai").notNull(),
  keterangan: text("keterangan").notNull().default(""),
});

export const sessionTokens = pgTable(
  "session_tokens",
  {
    token: text("token").primaryKey(),
    userId: text("user_id").notNull(),
    role: text("role").notNull(),
    expiresAt: bigint("expires_at", { mode: "number" }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("idx_session_expires").on(table.expiresAt)]
);

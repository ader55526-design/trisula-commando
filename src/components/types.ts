export interface UserProfile {
  id: string;
  nama: string;
  divisi: string;
  jabatan: string;
  noWhatsApp: string;
  role: "Admin" | "Karyawan";
  sessionToken: string;
}

export interface SystemConfig {
  NamaInstansi: string;
  LokasiKantorLat: number;
  LokasiKantorLng: number;
  RadiusMeter: number;
  Shift1Mulai: string;
  Shift1Selesai: string;
  Shift2Mulai: string;
  Shift2Selesai: string;
  Shift3Mulai: string;
  Shift3Selesai: string;
  ShiftSekwanMulai: string;
  ShiftSekwanSelesai: string;
  StandarKerjaLapanganMenit: number;
  StandarKerjaSekwanMenit: number;
  IstirahatMenit: number;
  BackgroundLoginURL: string;
  NomorWAAdmin: string;
  MaxShiftPerHari: number;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ActiveSession {
  logId: string;
  tanggal: string;
  shift: string;
  jamMasuk: string;
  jamMasukEpochMs: number;
  standarMinimalMenit: number;
  statusMasuk: string;
  isLintasHari?: boolean;
}

export interface PersonalHistoryItem {
  logId: string;
  tanggal: string;
  shift: string;
  jamMasuk: string;
  statusMasuk: string;
  jamPulang: string;
  statusPulang: string;
  totalJam: string;
  statusApprovalPulang: string;
}

export interface AdminDashboardData {
  todayStr: string;
  filterDate: string;
  config: SystemConfig;
  pagination?: PaginationMeta;
  kpi: {
    totalPersonel: number;
    hadir: number;
    tepatWaktu: number;
    terlambat: number;
    izinSakit: number;
    alpha: number;
    aduanPending: number;
  };
  tren7Hari: {
    labels: string[];
    tepatWaktu: number[];
    terlambat: number[];
  };
  logPresensiHariIni: Array<{
    logId: string;
    tanggal: string;
    id: string;
    nama: string;
    divisi: string;
    shift: string;
    jamMasuk: string;
    statusMasuk: string;
    hasFotoMasuk: boolean;
    jamPulang: string;
    statusPulang: string;
    hasFotoPulang: boolean;
    lokasiPulang: string;
    alasanTerlambat: string;
    alasanLuarRadius: string;
    alasanPulangCepat: string;
    totalJam: string;
    statusApprovalPulang: string;
    catatanPengawasPulang: string;
    disetujuiPulangOleh: string;
  }>;
  pendingIzinList: Array<{
    izinId: string;
    tanggalPengajuan: string;
    karyawanId: string;
    nama: string;
    divisi: string;
    jenisIzin: string;
    tanggalMulai: string;
    tanggalSelesai: string;
    jumlahHari: number;
    keterangan: string;
    hasLampiran: boolean;
  }>;
  pendingPulangDaruratList: Array<{
    logId: string;
    tanggal: string;
    id: string;
    nama: string;
    divisi: string;
    shift: string;
    jamMasuk: string;
    jamPulang: string;
    lokasiPulang: string;
    jarakPulang: string;
    statusPulang: string;
    alasanPulangCepat: string;
    totalJam: string;
    statusApprovalPulang: string;
  }>;
  datesWithActivity: string[];
}

export interface ToastMessage {
  id: number;
  text: string;
  type: "success" | "error" | "info" | "warning";
}

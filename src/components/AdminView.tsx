"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  MapPin,
  Printer,
  RefreshCw,
  ShieldAlert,
  Upload,
  Users,
} from "lucide-react";
import type { AdminDashboardData, SystemConfig, UserProfile } from "./types";
import { getWibPartsClient } from "./client-time";

interface AdminViewProps {
  user: UserProfile;
  config: SystemConfig;
  onConfigUpdate: (cfg: SystemConfig) => void;
  onAuthExpired: (msg?: string) => void;
  onPreviewMedia: (url: string, title: string) => void;
  showToast: (text: string, type?: "success" | "error" | "info" | "warning") => void;
}

interface PengaduanItem {
  aduanId: string;
  tanggalLapor: string;
  pelapor: string;
  namaTerlapor: string;
  divisiTerlapor: string;
  jenisPelanggaran: string;
  tanggalKejadian: string;
  lokasiKejadian: string;
  deskripsi: string;
  buktiFotoUrl: string;
  statusInvestigasi: string;
  catatanSanksi: string;
}

interface KaryawanItem {
  id: string;
  nama: string;
  divisi: string;
  jabatan: string;
  noWhatsApp: string;
  role: string;
  status: string;
}

interface RekapItem {
  logId: string;
  tanggal: string;
  nama: string;
  divisi: string;
  shift: string;
  jamMasuk: string;
  statusMasuk: string;
  jamPulang: string;
  totalJam: string;
  statusApprovalPulang: string;
}

export default function AdminView({
  user,
  config,
  onConfigUpdate,
  onAuthExpired,
  onPreviewMedia,
  showToast,
}: AdminViewProps) {
  const [tab, setTab] = useState<
    "monitoring" | "approval" | "disiplin" | "pengaturan" | "rekap" | "personel"
  >("monitoring");

  const todayWib = getWibPartsClient(0).todayStr;
  const [selectedDate, setSelectedDate] = useState(todayWib);
  const [calYear, setCalYear] = useState(() => parseInt(todayWib.slice(0, 4), 10));
  const [calMonth, setCalMonth] = useState(() => parseInt(todayWib.slice(5, 7), 10) - 1);

  const [dash, setDash] = useState<AdminDashboardData | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);

  // Settings form state
  const [cfgLat, setCfgLat] = useState(String(config.LokasiKantorLat));
  const [cfgLng, setCfgLng] = useState(String(config.LokasiKantorLng));
  const [cfgRadius, setCfgRadius] = useState(String(config.RadiusMeter));
  const [cfgBgUrl, setCfgBgUrl] = useState(config.BackgroundLoginURL || "");
  const [geoQuery, setGeoQuery] = useState("");

  const [s1M, setS1M] = useState(config.Shift1Mulai);
  const [s1S, setS1S] = useState(config.Shift1Selesai);
  const [s2M, setS2M] = useState(config.Shift2Mulai);
  const [s2S, setS2S] = useState(config.Shift2Selesai);
  const [s3M, setS3M] = useState(config.Shift3Mulai);
  const [s3S, setS3S] = useState(config.Shift3Selesai);
  const [skwM, setSkwM] = useState(config.ShiftSekwanMulai);
  const [skwS, setSkwS] = useState(config.ShiftSekwanSelesai);
  const [stdLap, setStdLap] = useState(String(config.StandarKerjaLapanganMenit));
  const [stdSek, setStdSek] = useState(String(config.StandarKerjaSekwanMenit));
  const [istirahat, setIstirahat] = useState(String(config.IstirahatMenit));

  // CSV Import State
  const [importSheet, setImportSheet] = useState<
    "DataKaryawan" | "LogPresensi" | "PengajuanIzin" | "PengaduanDisiplin" | "PengaturanSistem"
  >("DataKaryawan");
  const [csvText, setCsvText] = useState("");
  const [importingCsv, setImportingCsv] = useState(false);
  const [importResult, setImportResult] = useState("");

  // Disiplin State
  const [aduanList, setAduanList] = useState<PengaduanItem[]>([]);

  // Rekap State
  const [filterTglAwal, setFilterTglAwal] = useState(todayWib.slice(0, 8) + "01");
  const [filterTglAkhir, setFilterTglAkhir] = useState(todayWib);
  const [filterDivisi, setFilterDivisi] = useState("SEMUA");
  const [filterStatus, setFilterStatus] = useState("SEMUA");
  const [rekapList, setRekapList] = useState<RekapItem[]>([]);
  const [rekapSummary, setRekapSummary] = useState({
    totalHadir: 0,
    totalTerlambat: 0,
    persentaseKetepatan: "0%",
  });

  // Personel State
  const [karyawanList, setKaryawanList] = useState<KaryawanItem[]>([]);
  const [newNama, setNewNama] = useState("");
  const [newDivisi, setNewDivisi] = useState("Pengamanan");
  const [newJabatan, setNewJabatan] = useState("Anggota");
  const [newWa, setNewWa] = useState("");
  const [newRole, setNewRole] = useState("Karyawan");
  const [newPin, setNewPin] = useState("123456");

  const authHeaders = useCallback(
    () => ({
      "Content-Type": "application/json",
      Authorization: `Bearer ${user.sessionToken}`,
    }),
    [user.sessionToken]
  );

  const loadDashboard = useCallback(
    async (dateOverride?: string) => {
      const target = dateOverride || selectedDate;
      setLoadingDash(true);
      try {
        const res = await fetch(
          `/api/admin/dashboard?date=${encodeURIComponent(target)}`,
          { headers: { Authorization: `Bearer ${user.sessionToken}` } }
        );
        const data = await res.json();
        if (data.authExpired) return onAuthExpired(data.message);
        if (data.success) {
          setDash(data);
          if (data.config) {
            onConfigUpdate(data.config);
            setCfgLat(String(data.config.LokasiKantorLat));
            setCfgLng(String(data.config.LokasiKantorLng));
            setCfgRadius(String(data.config.RadiusMeter));
            setCfgBgUrl(data.config.BackgroundLoginURL || "");
            setS1M(data.config.Shift1Mulai);
            setS1S(data.config.Shift1Selesai);
            setS2M(data.config.Shift2Mulai);
            setS2S(data.config.Shift2Selesai);
            setS3M(data.config.Shift3Mulai);
            setS3S(data.config.Shift3Selesai);
            setSkwM(data.config.ShiftSekwanMulai);
            setSkwS(data.config.ShiftSekwanSelesai);
            setStdLap(String(data.config.StandarKerjaLapanganMenit));
            setStdSek(String(data.config.StandarKerjaSekwanMenit));
            setIstirahat(String(data.config.IstirahatMenit));
          }
        } else {
          showToast(data.message || "Gagal memuat dashboard.", "error");
        }
      } catch {
        showToast("Gagal menghubungi server dashboard.", "error");
      } finally {
        setLoadingDash(false);
      }
    },
    [selectedDate, user.sessionToken, onAuthExpired, onConfigUpdate, showToast]
  );

  const loadPengaduan = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/pengaduan", {
        headers: { Authorization: `Bearer ${user.sessionToken}` },
      });
      const data = await res.json();
      if (data.authExpired) return onAuthExpired(data.message);
      if (data.success) setAduanList(data.list || []);
    } catch {
      showToast("Gagal memuat pengaduan.", "error");
    }
  }, [user.sessionToken, onAuthExpired, showToast]);

  const loadKaryawan = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/karyawan", {
        headers: { Authorization: `Bearer ${user.sessionToken}` },
      });
      const data = await res.json();
      if (data.authExpired) return onAuthExpired(data.message);
      if (data.success) setKaryawanList(data.list || []);
    } catch {
      showToast("Gagal memuat daftar personel.", "error");
    }
  }, [user.sessionToken, onAuthExpired, showToast]);

  const loadRekap = useCallback(async () => {
    try {
      const qs = new URLSearchParams({
        tglAwal: filterTglAwal,
        tglAkhir: filterTglAkhir,
        divisi: filterDivisi,
        status: filterStatus,
      });
      const res = await fetch(`/api/admin/rekap?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${user.sessionToken}` },
      });
      const data = await res.json();
      if (data.authExpired) return onAuthExpired(data.message);
      if (data.success) {
        setRekapList(data.list || []);
        setRekapSummary(
          data.summary || { totalHadir: 0, totalTerlambat: 0, persentaseKetepatan: "0%" }
        );
      }
    } catch {
      showToast("Gagal memuat rekapitulasi.", "error");
    }
  }, [
    filterTglAwal,
    filterTglAkhir,
    filterDivisi,
    filterStatus,
    user.sessionToken,
    onAuthExpired,
    showToast,
  ]);

  useEffect(() => {
    loadDashboard(selectedDate);
  }, [loadDashboard, selectedDate]);

  useEffect(() => {
    if (tab === "disiplin") loadPengaduan();
    if (tab === "personel") loadKaryawan();
    if (tab === "rekap") loadRekap();
  }, [tab, loadPengaduan, loadKaryawan, loadRekap]);

  async function handleApproveIzin(izinId: string, keputusan: "Disetujui" | "Ditolak") {
    try {
      const res = await fetch("/api/admin/approvals", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          type: "IZIN",
          izinId,
          keputusan,
          catatanAdmin: "Diputuskan oleh Admin",
        }),
      });
      const data = await res.json();
      if (data.authExpired) return onAuthExpired(data.message);
      showToast(data.message, data.success ? "success" : "error");
      if (data.success) loadDashboard();
    } catch {
      showToast("Gagal memproses approval izin.", "error");
    }
  }

  async function handleApprovePulang(logId: string, keputusan: "Disetujui" | "Ditolak") {
    const catatan = prompt(
      `Catatan Pengawas untuk kepulangan ${logId} (${keputusan}):`,
      keputusan === "Disetujui" ? "Disetujui oleh Pengawas" : "Ditolak oleh Pengawas"
    );
    if (catatan === null) return;
    try {
      const res = await fetch("/api/admin/approvals", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          type: "PULANG_DARURAT",
          logId,
          keputusan,
          catatanPengawas: catatan,
        }),
      });
      const data = await res.json();
      if (data.authExpired) return onAuthExpired(data.message);
      showToast(data.message, data.success ? "success" : "error");
      if (data.success) loadDashboard();
    } catch {
      showToast("Gagal memproses persetujuan kepulangan.", "error");
    }
  }

  async function handleUpdateAduan(aduanId: string) {
    const status = prompt(
      "Status baru (Dalam Investigasi / Sanksi Diberikan / Selesai - Tidak Terbukti):",
      "Sanksi Diberikan"
    );
    if (!status) return;
    const catatanSanksi = prompt("Catatan Putusan / Sanksi Komando:", "") ?? "";
    try {
      const res = await fetch("/api/admin/pengaduan", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ aduanId, status, catatanSanksi }),
      });
      const data = await res.json();
      if (data.authExpired) return onAuthExpired(data.message);
      showToast(data.message, data.success ? "success" : "error");
      loadPengaduan();
      loadDashboard();
    } catch {
      showToast("Gagal memperbarui putusan.", "error");
    }
  }

  async function handleCariAlamat() {
    if (!geoQuery.trim()) return;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(geoQuery)}`
      );
      const arr = await res.json();
      if (arr && arr.length > 0) {
        setCfgLat(String(parseFloat(arr[0].lat).toFixed(6)));
        setCfgLng(String(parseFloat(arr[0].lon).toFixed(6)));
        showToast(`Lokasi ditemukan: ${arr[0].display_name.slice(0, 60)}`, "success");
      } else {
        showToast("Alamat tidak ditemukan. Coba kata kunci lebih spesifik.", "warning");
      }
    } catch {
      showToast("Gagal mencari alamat.", "error");
    }
  }

  async function handleSaveLokasi(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          type: "LOKASI",
          latitude: cfgLat,
          longitude: cfgLng,
          radius: cfgRadius,
          backgroundLoginUrl: cfgBgUrl,
        }),
      });
      const data = await res.json();
      if (data.authExpired) return onAuthExpired(data.message);
      showToast(data.message, data.success ? "success" : "error");
      if (data.success) loadDashboard();
    } catch {
      showToast("Gagal menyimpan lokasi.", "error");
    }
  }

  async function handleSaveShift(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          type: "SHIFT",
          Shift1Mulai: s1M,
          Shift1Selesai: s1S,
          Shift2Mulai: s2M,
          Shift2Selesai: s2S,
          Shift3Mulai: s3M,
          Shift3Selesai: s3S,
          ShiftSekwanMulai: skwM,
          ShiftSekwanSelesai: skwS,
          StandarKerjaLapanganMenit: stdLap,
          StandarKerjaSekwanMenit: stdSek,
          IstirahatMenit: istirahat,
        }),
      });
      const data = await res.json();
      if (data.authExpired) return onAuthExpired(data.message);
      showToast(data.message, data.success ? "success" : "error");
      if (data.success) loadDashboard();
    } catch {
      showToast("Gagal menyimpan shift & standar kerja.", "error");
    }
  }

  async function handleImportCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    showToast(`File ${file.name} dimuat (${text.length} karakter). Klik IMPORT KE NEON.`, "info");
    e.target.value = "";
  }

  async function handleRunCsvImport(e: React.FormEvent) {
    e.preventDefault();
    if (!csvText.trim()) {
      showToast("Pilih file .csv dari Google Sheets atau tempel datanya terlebih dahulu.", "warning");
      return;
    }
    setImportingCsv(true);
    setImportResult("");
    try {
      const res = await fetch("/api/admin/import-csv", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ targetSheet: importSheet, csvText }),
      });
      const data = await res.json();
      if (data.authExpired) return onAuthExpired(data.message);
      setImportResult(data.message || "Selesai");
      showToast(data.message, data.success ? "success" : "error");
      if (data.success) {
        loadDashboard();
        loadKaryawan();
      }
    } catch {
      showToast("Gagal menghubungi endpoint import CSV.", "error");
    } finally {
      setImportingCsv(false);
    }
  }

  async function handleTambahPersonel(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/karyawan", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          action: "TAMBAH",
          nama: newNama,
          divisi: newDivisi,
          jabatan: newJabatan,
          noWhatsApp: newWa,
          role: newRole,
          pin: newPin,
        }),
      });
      const data = await res.json();
      if (data.authExpired) return onAuthExpired(data.message);
      showToast(data.message, data.success ? "success" : "error");
      if (data.success) {
        setNewNama("");
        setNewWa("");
        loadKaryawan();
        loadDashboard();
      }
    } catch {
      showToast("Gagal menambah personel.", "error");
    }
  }

  async function handleTogglePersonel(targetId: string) {
    if (!confirm(`Ubah status aktif/nonaktif akun ${targetId}?`)) return;
    try {
      const res = await fetch("/api/admin/karyawan", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ action: "TOGGLE_STATUS", targetId }),
      });
      const data = await res.json();
      if (data.authExpired) return onAuthExpired(data.message);
      showToast(data.message, data.success ? "success" : "error");
      loadKaryawan();
      loadDashboard();
    } catch {
      showToast("Gagal mengubah status.", "error");
    }
  }

  async function handleResetPin(targetId: string) {
    const pinBaru = prompt(`Masukkan PIN baru untuk ${targetId}:`, "123456");
    if (!pinBaru) return;
    try {
      const res = await fetch("/api/admin/karyawan", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ action: "RESET_PIN", targetId, pinBaru }),
      });
      const data = await res.json();
      if (data.authExpired) return onAuthExpired(data.message);
      showToast(data.message, data.success ? "success" : "error");
    } catch {
      showToast("Gagal reset PIN.", "error");
    }
  }

  function exportRekapCsv() {
    if (rekapList.length === 0) {
      showToast("Tidak ada data rekap untuk diekspor.", "warning");
      return;
    }
    const headers = ["LogID", "Tanggal", "Nama", "Divisi", "Shift", "JamMasuk", "StatusMasuk", "JamPulang", "TotalJam", "ApprovalPulang"];
    const csvRows = [
      headers.join(","),
      ...rekapList.map((r) =>
        [
          r.logId,
          r.tanggal,
          `"${r.nama}"`,
          r.divisi,
          r.shift,
          r.jamMasuk,
          r.statusMasuk,
          r.jamPulang,
          r.totalJam,
          `"${r.statusApprovalPulang}"`,
        ].join(",")
      ),
    ];
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Rekap_Trisula_${filterTglAwal}_sd_${filterTglAkhir}.csv`;
    a.click();
  }

  // Calendar grid days
  const firstDayOfMonth = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const activeDatesSet = new Set(dash?.datesWithActivity || []);
  const monthNames = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
  ];

  const kpi = dash?.kpi || {
    totalPersonel: 0,
    hadir: 0,
    tepatWaktu: 0,
    terlambat: 0,
    izinSakit: 0,
    alpha: 0,
    aduanPending: 0,
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-5 space-y-5">
      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 no-print">
        <div className="hud-card p-4">
          <div className="font-mono-hud text-xs text-slate-400">TOTAL PERSONEL AKTIF</div>
          <div className="font-hud text-3xl font-black text-white mt-1">{kpi.totalPersonel}</div>
        </div>
        <div className="hud-card p-4 border-emerald-500/40">
          <div className="font-mono-hud text-xs text-emerald-300">TEPAT WAKTU</div>
          <div className="font-hud text-3xl font-black text-[#00ff9d] mt-1">{kpi.tepatWaktu}</div>
        </div>
        <div className="hud-card p-4 border-red-500/40">
          <div className="font-mono-hud text-xs text-red-300">TERLAMBAT</div>
          <div className="font-hud text-3xl font-black text-[#ff2a44] mt-1">{kpi.terlambat}</div>
        </div>
        <div className="hud-card p-4 border-sky-500/40">
          <div className="font-mono-hud text-xs text-sky-300">IZIN / ALPHA</div>
          <div className="font-hud text-3xl font-black text-[#38bdf8] mt-1">
            {kpi.izinSakit} / {kpi.alpha}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 no-print">
        <button
          type="button"
          onClick={() => setTab("monitoring")}
          className={`btn-hud text-xs ${tab === "monitoring" ? "" : "btn-hud-ghost"}`}
        >
          <Activity className="w-4 h-4" /> Log Monitoring
        </button>
        <button
          type="button"
          onClick={() => setTab("approval")}
          className={`btn-hud text-xs ${tab === "approval" ? "" : "btn-hud-ghost"}`}
        >
          <CheckCircle2 className="w-4 h-4" /> Approval (
          {(dash?.pendingIzinList.length || 0) + (dash?.pendingPulangDaruratList.length || 0)})
        </button>
        <button
          type="button"
          onClick={() => setTab("disiplin")}
          className={`btn-hud text-xs ${tab === "disiplin" ? "" : "btn-hud-ghost"}`}
        >
          <ShieldAlert className="w-4 h-4" /> Pengaduan ({kpi.aduanPending})
        </button>
        <button
          type="button"
          onClick={() => setTab("pengaturan")}
          className={`btn-hud text-xs ${tab === "pengaturan" ? "" : "btn-hud-ghost"}`}
        >
          <FileSpreadsheet className="w-4 h-4" /> Pengaturan &amp; Import CSV
        </button>
        <button
          type="button"
          onClick={() => setTab("rekap")}
          className={`btn-hud text-xs ${tab === "rekap" ? "" : "btn-hud-ghost"}`}
        >
          <Download className="w-4 h-4" /> Rekap &amp; Laporan
        </button>
        <button
          type="button"
          onClick={() => setTab("personel")}
          className={`btn-hud text-xs ${tab === "personel" ? "" : "btn-hud-ghost"}`}
        >
          <Users className="w-4 h-4" /> Kelola Personel
        </button>
      </div>

      {/* TAB: MONITORING + CALENDAR + TREND */}
      {tab === "monitoring" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Calendar Filter */}
            <div className="lg:col-span-4 hud-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-hud text-sm font-bold text-white flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#ff2a44]" /> {monthNames[calMonth]} {calYear}
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (calMonth === 0) {
                        setCalMonth(11);
                        setCalYear((y) => y - 1);
                      } else setCalMonth((m) => m - 1);
                    }}
                    className="btn-hud btn-hud-ghost px-2 py-1 text-xs"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(todayWib);
                      setCalYear(parseInt(todayWib.slice(0, 4), 10));
                      setCalMonth(parseInt(todayWib.slice(5, 7), 10) - 1);
                    }}
                    className="btn-hud btn-hud-ghost px-2 py-1 text-[10px]"
                  >
                    Hari Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (calMonth === 11) {
                        setCalMonth(0);
                        setCalYear((y) => y + 1);
                      } else setCalMonth((m) => m + 1);
                    }}
                    className="btn-hud btn-hud-ghost px-2 py-1 text-xs"
                  >
                    ›
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-mono-hud text-slate-400">
                {["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"].map((d) => (
                  <div key={d}>{d}</div>
                ))}
                {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
                  <div key={`empty-${idx}`} />
                ))}
                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const dayNum = idx + 1;
                  const ymd = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(
                    dayNum
                  ).padStart(2, "0")}`;
                  const isSel = ymd === selectedDate;
                  const hasLog = activeDatesSet.has(ymd);
                  return (
                    <button
                      key={ymd}
                      type="button"
                      onClick={() => setSelectedDate(ymd)}
                      className={`py-1.5 rounded text-xs font-mono-hud relative border transition ${
                        isSel
                          ? "bg-[#ff2a44] text-white border-white/50 font-bold"
                          : "bg-white/5 border-white/10 text-slate-200 hover:border-[#ff2a44]/60"
                      }`}
                    >
                      {dayNum}
                      {hasLog && (
                        <span className="block w-1.5 h-1.5 rounded-full bg-[#00ff9d] mx-auto mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 7-Day Trend Bar Chart */}
            <div className="lg:col-span-8 hud-card p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-hud text-sm font-bold text-white">
                    TREN KEHADIRAN 7 HARI TERAKHIR
                  </h3>
                  <div className="font-mono-hud text-xs text-slate-400">
                    Menampilkan log tanggal: <span className="text-white">{selectedDate}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => loadDashboard(selectedDate)}
                  disabled={loadingDash}
                  className="btn-hud btn-hud-ghost text-xs py-1.5 px-3"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingDash ? "animate-spin" : ""}`} /> Refresh
                </button>
              </div>
              <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4 border-b border-white/10 pb-2">
                {(dash?.tren7Hari.labels || []).map((lbl, i) => {
                  const tp = dash?.tren7Hari.tepatWaktu[i] || 0;
                  const tl = dash?.tren7Hari.terlambat[i] || 0;
                  const maxVal = Math.max(
                    1,
                    ...(dash?.tren7Hari.tepatWaktu || [1]),
                    ...(dash?.tren7Hari.terlambat || [1])
                  );
                  return (
                    <div key={lbl} className="flex flex-col items-center gap-1 h-full justify-end">
                      <div className="flex items-end gap-1 h-24">
                        <div
                          title={`Tepat Waktu: ${tp}`}
                          className="w-3 bg-[#00ff9d] rounded-t"
                          style={{ height: `${Math.max(6, (tp / maxVal) * 100)}%` }}
                        />
                        <div
                          title={`Terlambat: ${tl}`}
                          className="w-3 bg-[#ff2a44] rounded-t"
                          style={{ height: `${Math.max(6, (tl / maxVal) * 100)}%` }}
                        />
                      </div>
                      <span className="font-mono-hud text-[10px] text-slate-400">{lbl}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Table Log Monitoring */}
          <div className="hud-card p-5 overflow-x-auto">
            <h3 className="font-hud text-base font-bold text-white mb-3">
              LOG MONITORING PRESENSI ({selectedDate})
            </h3>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-slate-400 font-mono-hud">
                  <th className="py-2 pr-3">PERSONEL</th>
                  <th className="py-2 pr-3">SHIFT</th>
                  <th className="py-2 pr-3">MASUK / PULANG</th>
                  <th className="py-2 pr-3">STATUS &amp; DURASI</th>
                  <th className="py-2 pr-3">FOTO</th>
                  <th className="py-2">KETERANGAN</th>
                </tr>
              </thead>
              <tbody>
                {!dash || dash.logPresensiHariIni.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      Belum ada rekaman presensi pada tanggal {selectedDate}.
                    </td>
                  </tr>
                ) : (
                  dash.logPresensiHariIni.map((row) => (
                    <tr key={row.logId} className="border-b border-white/5 hover:bg-white/5">
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-white">{row.nama}</div>
                        <div className="font-mono-hud text-[11px] text-slate-400">
                          {row.id} • {row.divisi}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="badge-hud badge-info">{row.shift}</span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono-hud">
                        <div>IN: {row.jamMasuk}</div>
                        <div className="text-slate-400">OUT: {row.jamPulang || "-"}</div>
                      </td>
                      <td className="py-2.5 pr-3 space-y-1">
                        <div>
                          <span
                            className={`badge-hud ${
                              row.statusMasuk === "Terlambat" ? "badge-late" : "badge-ontime"
                            }`}
                          >
                            {row.statusMasuk}
                          </span>
                        </div>
                        {row.jamPulang ? (
                          <div className="flex flex-wrap gap-1">
                            <span
                              className={`badge-hud ${
                                row.statusPulang === "Selesai Shift" ? "badge-ontime" : "badge-warn"
                              }`}
                            >
                              {row.statusPulang} ({row.totalJam})
                            </span>
                            {row.statusApprovalPulang === "Menunggu Persetujuan Pengawas" && (
                              <span className="badge-hud badge-late">Butuh Approval Pengawas</span>
                            )}
                            {row.statusApprovalPulang === "Disetujui" && (
                              <span className="badge-hud badge-ontime">Disetujui Pengawas</span>
                            )}
                          </div>
                        ) : (
                          <span className="badge-hud badge-info">BERTUGAS</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 space-x-1.5">
                        {row.fotoMasuk && (
                          <button
                            type="button"
                            onClick={() => onPreviewMedia(row.fotoMasuk, `Foto Masuk - ${row.nama}`)}
                            className="btn-hud btn-hud-ghost px-2 py-1 text-[10px]"
                          >
                            Masuk
                          </button>
                        )}
                        {row.fotoPulang && (
                          <button
                            type="button"
                            onClick={() =>
                              onPreviewMedia(row.fotoPulang, `Foto Pulang - ${row.nama}`)
                            }
                            className="btn-hud btn-hud-ghost px-2 py-1 text-[10px]"
                          >
                            Pulang
                          </button>
                        )}
                      </td>
                      <td className="py-2.5 text-[11px] text-slate-300 space-y-0.5">
                        {row.statusMasuk === "Terlambat" && row.alasanTerlambat && (
                          <div className="text-red-300">Telat: {row.alasanTerlambat}</div>
                        )}
                        {row.alasanLuarRadius && (
                          <div className="text-yellow-300">Luar Pos: {row.alasanLuarRadius}</div>
                        )}
                        {row.alasanPulangCepat && (
                          <div className="text-sky-300">Pulang Cepat: {row.alasanPulangCepat}</div>
                        )}
                        {!(row.statusMasuk === "Terlambat" && row.alasanTerlambat) &&
                          !row.alasanLuarRadius &&
                          !row.alasanPulangCepat && <span>-</span>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: APPROVAL IZIN & PULANG DARURAT */}
      {tab === "approval" && (
        <div className="space-y-5">
          <div className="hud-card p-5 overflow-x-auto">
            <h3 className="font-hud text-base font-bold text-white mb-3">
              PERSETUJUAN KEPULANGAN DARURAT / PULANG LEBIH AWAL (
              {dash?.pendingPulangDaruratList.length || 0})
            </h3>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-slate-400 font-mono-hud">
                  <th className="py-2 pr-3">ID LOG</th>
                  <th className="py-2 pr-3">PERSONEL</th>
                  <th className="py-2 pr-3">SHIFT &amp; JAM</th>
                  <th className="py-2 pr-3">DURASI</th>
                  <th className="py-2 pr-3">ALASAN</th>
                  <th className="py-2">PUTUSAN PENGAWAS</th>
                </tr>
              </thead>
              <tbody>
                {!dash || dash.pendingPulangDaruratList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-400">
                      Tidak ada pengajuan kepulangan darurat yang menunggu persetujuan.
                    </td>
                  </tr>
                ) : (
                  dash.pendingPulangDaruratList.map((item) => (
                    <tr key={item.logId} className="border-b border-white/5">
                      <td className="py-2.5 pr-3 font-mono-hud">{item.logId}</td>
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-white">{item.nama}</div>
                        <div className="text-slate-400">
                          {item.id} ({item.divisi})
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono-hud">
                        {item.shift} • {item.jamMasuk} / {item.jamPulang}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="badge-hud badge-late">{item.statusPulang}</span>
                      </td>
                      <td className="py-2.5 pr-3 max-w-xs">{item.alasanPulangCepat}</td>
                      <td className="py-2.5 flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleApprovePulang(item.logId, "Disetujui")}
                          className="btn-hud btn-hud-green px-2.5 py-1 text-[10px]"
                        >
                          SETUJUI
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApprovePulang(item.logId, "Ditolak")}
                          className="btn-hud px-2.5 py-1 text-[10px]"
                        >
                          TOLAK
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="hud-card p-5 overflow-x-auto">
            <h3 className="font-hud text-base font-bold text-white mb-3">
              ANTRIAN PERMOHONAN IZIN / SAKIT / CUTI ({dash?.pendingIzinList.length || 0})
            </h3>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-slate-400 font-mono-hud">
                  <th className="py-2 pr-3">PERSONEL</th>
                  <th className="py-2 pr-3">JENIS &amp; PERIODE</th>
                  <th className="py-2 pr-3">KETERANGAN</th>
                  <th className="py-2 pr-3">BUKTI</th>
                  <th className="py-2">AKSI</th>
                </tr>
              </thead>
              <tbody>
                {!dash || dash.pendingIzinList.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-400">
                      Semua permohonan izin telah diproses.
                    </td>
                  </tr>
                ) : (
                  dash.pendingIzinList.map((iz) => (
                    <tr key={iz.izinId} className="border-b border-white/5">
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-white">{iz.nama}</div>
                        <div className="text-slate-400">
                          {iz.karyawanId} • {iz.divisi}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono-hud">
                        <span className="badge-hud badge-info">{iz.jenisIzin}</span>
                        <div className="mt-1">
                          {iz.tanggalMulai} s/d {iz.tanggalSelesai} ({iz.jumlahHari} hari)
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 max-w-xs">{iz.keterangan}</td>
                      <td className="py-2.5 pr-3">
                        {iz.lampiranUrl ? (
                          <button
                            type="button"
                            onClick={() => onPreviewMedia(iz.lampiranUrl, `Lampiran ${iz.izinId}`)}
                            className="btn-hud btn-hud-ghost px-2 py-1 text-[10px]"
                          >
                            Lihat Surat
                          </button>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="py-2.5 flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleApproveIzin(iz.izinId, "Disetujui")}
                          className="btn-hud btn-hud-green px-2.5 py-1 text-[10px]"
                        >
                          SETUJUI
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApproveIzin(iz.izinId, "Ditolak")}
                          className="btn-hud px-2.5 py-1 text-[10px]"
                        >
                          TOLAK
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: PENGADUAN DISIPLIN */}
      {tab === "disiplin" && (
        <div className="hud-card p-5 overflow-x-auto">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-hud text-base font-bold text-white">
              DAFTAR LAPORAN KEDISIPLINAN PERSONEL
            </h3>
            <button
              type="button"
              onClick={loadPengaduan}
              className="btn-hud btn-hud-ghost text-xs py-1 px-3"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/15 text-slate-400 font-mono-hud">
                <th className="py-2 pr-3">ID &amp; PELAPOR</th>
                <th className="py-2 pr-3">TERLAPOR</th>
                <th className="py-2 pr-3">JENIS &amp; KRONOLOGI</th>
                <th className="py-2 pr-3">STATUS</th>
                <th className="py-2">AKSI</th>
              </tr>
            </thead>
            <tbody>
              {aduanList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    Belum ada laporan pengaduan kedisiplinan.
                  </td>
                </tr>
              ) : (
                aduanList.map((a) => (
                  <tr key={a.aduanId} className="border-b border-white/5">
                    <td className="py-2.5 pr-3">
                      <div className="font-mono-hud text-white">{a.aduanId}</div>
                      <div className="text-slate-400">{a.pelapor}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-white">{a.namaTerlapor}</div>
                      <div className="text-slate-400">{a.divisiTerlapor}</div>
                    </td>
                    <td className="py-2.5 pr-3 max-w-sm">
                      <div className="text-yellow-300 font-semibold">{a.jenisPelanggaran}</div>
                      <div className="text-slate-300 mt-0.5">{a.deskripsi}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="badge-hud badge-warn">{a.statusInvestigasi}</span>
                      {a.catatanSanksi && (
                        <div className="text-[11px] text-slate-300 mt-1">{a.catatanSanksi}</div>
                      )}
                    </td>
                    <td className="py-2.5 space-x-1">
                      {a.buktiFotoUrl && (
                        <button
                          type="button"
                          onClick={() => onPreviewMedia(a.buktiFotoUrl, `Bukti ${a.aduanId}`)}
                          className="btn-hud btn-hud-ghost px-2 py-1 text-[10px]"
                        >
                          Foto
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleUpdateAduan(a.aduanId)}
                        className="btn-hud px-2.5 py-1 text-[10px]"
                      >
                        Tindak
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: PENGATURAN LOKASI, SHIFT & IMPORT CSV GOOGLE SHEETS */}
      {tab === "pengaturan" && (
        <div className="space-y-5">
          {/* IMPORT CSV WIDGET */}
          <div className="hud-card p-5 border-[#00ff9d]/40 space-y-4">
            <div className="flex items-start justify-between flex-wrap gap-2">
              <div>
                <h3 className="font-hud text-base font-bold text-[#00ff9d] flex items-center gap-2">
                  <Upload className="w-4 h-4" /> IMPORT DATA GOOGLE SHEETS (.CSV) KE NEON POSTGRESQL
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  Ekspor tab di Google Sheets Anda via{" "}
                  <strong>File → Download → Comma Separated Values (.csv)</strong>, lalu pilih
                  target tabel dan unggah di bawah untuk langsung masuk ke database Neon.
                </p>
              </div>
            </div>

            <form onSubmit={handleRunCsvImport} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono-hud text-xs text-slate-300 mb-1">
                    Pilih Tab / Tabel Tujuan Neon
                  </label>
                  <select
                    className="input-hud"
                    value={importSheet}
                    onChange={(e) =>
                      setImportSheet(
                        e.target.value as
                          | "DataKaryawan"
                          | "LogPresensi"
                          | "PengajuanIzin"
                          | "PengaduanDisiplin"
                          | "PengaturanSistem"
                      )
                    }
                  >
                    <option value="DataKaryawan">1. DataKaryawan (Personel &amp; Akun)</option>
                    <option value="LogPresensi">2. LogPresensi (Riwayat Absen)</option>
                    <option value="PengajuanIzin">3. PengajuanIzin (Izin / Sakit / Cuti)</option>
                    <option value="PengaduanDisiplin">4. PengaduanDisiplin</option>
                    <option value="PengaturanSistem">5. PengaturanSistem</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono-hud text-xs text-slate-300 mb-1">
                    Pilih File .CSV dari Komputer / HP
                  </label>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleImportCsvFile}
                    className="input-hud text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block font-mono-hud text-xs text-slate-300 mb-1">
                  Atau Tempel (Paste) Isi CSV Langsung di Sini
                </label>
                <textarea
                  rows={4}
                  className="input-hud font-mono-hud text-xs"
                  placeholder="ID,Nama,Password,Divisi,Jabatan,NoWhatsApp,Role,Status&#10;TC-010,Budi,123456,Pengamanan,Anggota,628123,Karyawan,Aktif"
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  type="submit"
                  disabled={importingCsv}
                  className="btn-hud btn-hud-green text-xs"
                >
                  <Upload className="w-4 h-4" />
                  {importingCsv ? "MENGIMPOR KE NEON..." : `IMPORT ${importSheet} KE NEON`}
                </button>
                {importResult && (
                  <span className="text-xs text-emerald-300 font-mono-hud">{importResult}</span>
                )}
              </div>
            </form>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Location Settings */}
            <form onSubmit={handleSaveLokasi} className="hud-card p-5 space-y-3">
              <h3 className="font-hud text-base font-bold text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#ff2a44]" /> LOKASI KANTOR &amp; GEOFENCE
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  className="input-hud text-xs"
                  placeholder="Cari alamat kantor (Nominatim OSM)..."
                  value={geoQuery}
                  onChange={(e) => setGeoQuery(e.target.value)}
                />
                <button
                  type="button"
                  onClick={handleCariAlamat}
                  className="btn-hud btn-hud-ghost text-xs shrink-0"
                >
                  Cari
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-mono-hud text-[11px] text-slate-300 mb-1">
                    Latitude
                  </label>
                  <input
                    type="text"
                    className="input-hud font-mono-hud text-xs"
                    value={cfgLat}
                    onChange={(e) => setCfgLat(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="block font-mono-hud text-[11px] text-slate-300 mb-1">
                    Longitude
                  </label>
                  <input
                    type="text"
                    className="input-hud font-mono-hud text-xs"
                    value={cfgLng}
                    onChange={(e) => setCfgLng(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="block font-mono-hud text-[11px] text-slate-300 mb-1">
                    Radius (m)
                  </label>
                  <input
                    type="number"
                    className="input-hud font-mono-hud text-xs"
                    value={cfgRadius}
                    onChange={(e) => setCfgRadius(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block font-mono-hud text-[11px] text-slate-300 mb-1">
                  URL Gambar Background Login Kustom (Opsional)
                </label>
                <input
                  type="text"
                  className="input-hud text-xs"
                  placeholder="Kosongkan untuk banner kartun Trisula bawaan"
                  value={cfgBgUrl}
                  onChange={(e) => setCfgBgUrl(e.target.value)}
                />
              </div>
              <button type="submit" className="btn-hud w-full text-xs">
                SIMPAN KOORDINAT &amp; RADIUS KE NEON
              </button>
            </form>

            {/* Shift & Standard Work Hours */}
            <form onSubmit={handleSaveShift} className="hud-card p-5 space-y-3">
              <h3 className="font-hud text-base font-bold text-white">
                JADWAL SHIFT &amp; STANDAR JAM KERJA
              </h3>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="block text-slate-300 mb-1">Shift 1 (Pagi)</label>
                  <div className="flex gap-1.5">
                    <input type="time" className="input-hud" value={s1M} onChange={(e) => setS1M(e.target.value)} />
                    <input type="time" className="input-hud" value={s1S} onChange={(e) => setS1S(e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">Shift 2 (Siang)</label>
                  <div className="flex gap-1.5">
                    <input type="time" className="input-hud" value={s2M} onChange={(e) => setS2M(e.target.value)} />
                    <input type="time" className="input-hud" value={s2S} onChange={(e) => setS2S(e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="block text-red-300 mb-1">Shift 3 (Malam)</label>
                  <div className="flex gap-1.5">
                    <input type="time" className="input-hud" value={s3M} onChange={(e) => setS3M(e.target.value)} />
                    <input type="time" className="input-hud" value={s3S} onChange={(e) => setS3S(e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="block text-sky-300 mb-1">Shift Sekwan</label>
                  <div className="flex gap-1.5">
                    <input type="time" className="input-hud" value={skwM} onChange={(e) => setSkwM(e.target.value)} />
                    <input type="time" className="input-hud" value={skwS} onChange={(e) => setSkwS(e.target.value)} />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <label className="block text-slate-300 mb-1">Standar 1/2/3 (Mnt)</label>
                  <input type="number" className="input-hud" value={stdLap} onChange={(e) => setStdLap(e.target.value)} min={60} max={1440} />
                </div>
                <div>
                  <label className="block text-sky-300 mb-1">Standar Sekwan (Mnt)</label>
                  <input type="number" className="input-hud" value={stdSek} onChange={(e) => setStdSek(e.target.value)} min={60} max={1440} />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">Istirahat (Mnt)</label>
                  <input type="number" className="input-hud" value={istirahat} onChange={(e) => setIstirahat(e.target.value)} min={0} max={240} />
                </div>
              </div>
              <button type="submit" className="btn-hud w-full text-xs">
                SIMPAN JADWAL SHIFT &amp; STANDAR KERJA
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB: REKAP */}
      {tab === "rekap" && (
        <div className="hud-card p-5 space-y-4">
          <div className="flex flex-wrap gap-2 items-end no-print">
            <div>
              <label className="block font-mono-hud text-[11px] text-slate-400 mb-1">Dari Tanggal</label>
              <input type="date" className="input-hud text-xs" value={filterTglAwal} onChange={(e) => setFilterTglAwal(e.target.value)} />
            </div>
            <div>
              <label className="block font-mono-hud text-[11px] text-slate-400 mb-1">Sampai</label>
              <input type="date" className="input-hud text-xs" value={filterTglAkhir} onChange={(e) => setFilterTglAkhir(e.target.value)} />
            </div>
            <div>
              <label className="block font-mono-hud text-[11px] text-slate-400 mb-1">Divisi</label>
              <select className="input-hud text-xs" value={filterDivisi} onChange={(e) => setFilterDivisi(e.target.value)}>
                <option value="SEMUA">SEMUA</option>
                <option value="Pengamanan">Pengamanan</option>
                <option value="Patroli">Patroli</option>
                <option value="Logistik">Logistik</option>
                <option value="Sekwan">Sekwan</option>
              </select>
            </div>
            <div>
              <label className="block font-mono-hud text-[11px] text-slate-400 mb-1">Status</label>
              <select className="input-hud text-xs" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                <option value="SEMUA">SEMUA</option>
                <option value="Tepat Waktu">Tepat Waktu</option>
                <option value="Terlambat">Terlambat</option>
              </select>
            </div>
            <button type="button" onClick={loadRekap} className="btn-hud text-xs">
              Terapkan Filter
            </button>
            <button type="button" onClick={exportRekapCsv} className="btn-hud btn-hud-green text-xs">
              <Download className="w-3.5 h-3.5" /> Ekspor CSV
            </button>
            <button type="button" onClick={() => window.print()} className="btn-hud btn-hud-ghost text-xs">
              <Printer className="w-3.5 h-3.5" /> Cetak PDF
            </button>
          </div>

          <div className="flex gap-4 font-mono-hud text-xs text-slate-300">
            <span>Total Hadir: <strong className="text-white">{rekapSummary.totalHadir}</strong></span>
            <span>Terlambat: <strong className="text-red-400">{rekapSummary.totalTerlambat}</strong></span>
            <span>Ketepatan: <strong className="text-emerald-400">{rekapSummary.persentaseKetepatan}</strong></span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-slate-400 font-mono-hud">
                  <th className="py-2 pr-3">TANGGAL</th>
                  <th className="py-2 pr-3">NAMA</th>
                  <th className="py-2 pr-3">DIVISI</th>
                  <th className="py-2 pr-3">SHIFT</th>
                  <th className="py-2 pr-3">MASUK</th>
                  <th className="py-2 pr-3">PULANG</th>
                  <th className="py-2 pr-3">TOTAL JAM</th>
                  <th className="py-2">STATUS</th>
                </tr>
              </thead>
              <tbody>
                {rekapList.map((r) => (
                  <tr key={r.logId} className="border-b border-white/5">
                    <td className="py-2 pr-3 font-mono-hud">{r.tanggal}</td>
                    <td className="py-2 pr-3 font-semibold text-white">{r.nama}</td>
                    <td className="py-2 pr-3">{r.divisi}</td>
                    <td className="py-2 pr-3">{r.shift}</td>
                    <td className="py-2 pr-3 font-mono-hud">{r.jamMasuk}</td>
                    <td className="py-2 pr-3 font-mono-hud">{r.jamPulang || "-"}</td>
                    <td className="py-2 pr-3 font-mono-hud">{r.totalJam || "-"}</td>
                    <td className="py-2">{r.statusMasuk}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: KELOLA PERSONEL */}
      {tab === "personel" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleTambahPersonel} className="lg:col-span-4 hud-card p-5 space-y-3">
            <h3 className="font-hud text-sm font-bold text-white">TAMBAH PERSONEL BARU</h3>
            <input type="text" className="input-hud text-xs" placeholder="Nama Lengkap" value={newNama} onChange={(e) => setNewNama(e.target.value)} required />
            <div className="grid grid-cols-2 gap-2">
              <select className="input-hud text-xs" value={newDivisi} onChange={(e) => setNewDivisi(e.target.value)}>
                <option value="Pengamanan">Pengamanan</option>
                <option value="Patroli">Patroli</option>
                <option value="Logistik">Logistik</option>
                <option value="Sekwan">Sekwan</option>
                <option value="Markas Komando">Markas Komando</option>
              </select>
              <input type="text" className="input-hud text-xs" placeholder="Jabatan" value={newJabatan} onChange={(e) => setNewJabatan(e.target.value)} />
            </div>
            <input type="text" className="input-hud text-xs" placeholder="No. WhatsApp (628...)" value={newWa} onChange={(e) => setNewWa(e.target.value)} />
            <div className="grid grid-cols-2 gap-2">
              <select className="input-hud text-xs" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
                <option value="Karyawan">Karyawan</option>
                <option value="Admin">Admin</option>
              </select>
              <input type="text" className="input-hud text-xs" placeholder="PIN Awal" value={newPin} onChange={(e) => setNewPin(e.target.value)} />
            </div>
            <button type="submit" className="btn-hud w-full text-xs">
              DAFTARKAN PERSONEL
            </button>
          </form>

          <div className="lg:col-span-8 hud-card p-5 overflow-x-auto">
            <h3 className="font-hud text-sm font-bold text-white mb-3">
              DAFTAR PERSONEL TERDAFTAR ({karyawanList.length})
            </h3>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-slate-400 font-mono-hud">
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 pr-3">NAMA &amp; DIVISI</th>
                  <th className="py-2 pr-3">ROLE</th>
                  <th className="py-2 pr-3">STATUS</th>
                  <th className="py-2">AKSI</th>
                </tr>
              </thead>
              <tbody>
                {karyawanList.map((k) => (
                  <tr key={k.id} className="border-b border-white/5">
                    <td className="py-2 pr-3 font-mono-hud">{k.id}</td>
                    <td className="py-2 pr-3">
                      <div className="font-bold text-white">{k.nama}</div>
                      <div className="text-slate-400">{k.divisi} • {k.jabatan}</div>
                    </td>
                    <td className="py-2 pr-3">
                      <span className={`badge-hud ${k.role === "Admin" ? "badge-late" : "badge-info"}`}>
                        {k.role}
                      </span>
                    </td>
                    <td className="py-2 pr-3">
                      <span className={`badge-hud ${k.status === "Aktif" ? "badge-ontime" : "badge-warn"}`}>
                        {k.status}
                      </span>
                    </td>
                    <td className="py-2 flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleTogglePersonel(k.id)}
                        className="btn-hud btn-hud-ghost px-2 py-1 text-[10px]"
                      >
                        Aktif/Nonaktif
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResetPin(k.id)}
                        className="btn-hud px-2 py-1 text-[10px]"
                      >
                        Reset PIN
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

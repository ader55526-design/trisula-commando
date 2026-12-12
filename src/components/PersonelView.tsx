"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  FolderOpen,
  MapPin,
  RefreshCw,
  Send,
  AlertTriangle,
  FileText,
  History,
  CheckCircle2,
  Clock,
} from "lucide-react";
import type {
  ActiveSession,
  PaginationMeta,
  PersonalHistoryItem,
  SystemConfig,
  UserProfile,
} from "./types";
import PaginationBar from "./PaginationBar";
import {
  compressImageFile,
  formatDurasiLengkapClient,
  getShiftScheduleClient,
  getStandarMinimalMenitClient,
  getWibPartsClient,
  hitungDurasiMenitClient,
  hitungJarakMeterClient,
  hitungSisaMenitJadwalClient,
  normalisasiJamClient,
} from "./client-time";

interface PersonelViewProps {
  user: UserProfile;
  config: SystemConfig;
  serverOffsetMs: number;
  onSyncServerTime: (serverNowMs: number) => void;
  onConfigUpdate: (cfg: SystemConfig) => void;
  onAuthExpired: (msg?: string) => void;
  showToast: (text: string, type?: "success" | "error" | "info" | "warning") => void;
}

export default function PersonelView({
  user,
  config,
  serverOffsetMs,
  onSyncServerTime,
  onConfigUpdate,
  onAuthExpired,
  showToast,
}: PersonelViewProps) {
  const [activeTab, setActiveTab] = useState<"presensi" | "izin" | "aduan" | "riwayat">(
    "presensi"
  );
  const [aksi, setAksi] = useState<"MASUK" | "PULANG">("MASUK");
  const isSekwan = user.divisi.toLowerCase().includes("sekwan");
  const [shift, setShift] = useState<string>(isSekwan ? "Shift Sekwan" : "Shift 1");

  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [sesiAktif, setSesiAktif] = useState<ActiveSession | null>(null);
  const [totalSesiHariIni, setTotalSesiHariIni] = useState(0);
  const [maxShiftPerHari, setMaxShiftPerHari] = useState(2);
  const [riwayat, setRiwayat] = useState<PersonalHistoryItem[]>([]);
  const [historyPagination, setHistoryPagination] = useState<PaginationMeta | undefined>(
    undefined
  );

  // Tick every 20s for real-time work duration updates
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 20000);
    return () => clearInterval(id);
  }, []);

  // GPS State
  const [gps, setGps] = useState<{ lat: number | null; lng: number | null; acc: number | null }>({
    lat: null,
    lng: null,
    acc: null,
  });
  const [gpsError, setGpsError] = useState("");

  // Form Presensi Inputs
  const [selfieBase64, setSelfieBase64] = useState("");
  const [alasanTerlambat, setAlasanTerlambat] = useState("");
  const [alasanLuarRadius, setAlasanLuarRadius] = useState("");
  const [alasanPulangCepat, setAlasanPulangCepat] = useState("");
  const [submittingPresensi, setSubmittingPresensi] = useState(false);

  const camInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const izinFileRef = useRef<HTMLInputElement>(null);
  const aduanFileRef = useRef<HTMLInputElement>(null);

  // Form Izin
  const [jenisIzin, setJenisIzin] = useState("Izin");
  const [tglMulai, setTglMulai] = useState("");
  const [tglSelesai, setTglSelesai] = useState("");
  const [ketIzin, setKetIzin] = useState("");
  const [lampiranIzin, setLampiranIzin] = useState("");
  const [waLink, setWaLink] = useState("");
  const [submittingIzin, setSubmittingIzin] = useState(false);

  // Form Aduan
  const [isAnonim, setIsAnonim] = useState(false);
  const [namaTerlapor, setNamaTerlapor] = useState("");
  const [divisiTerlapor, setDivisiTerlapor] = useState("Pengamanan");
  const [jenisPelanggaran, setJenisPelanggaran] = useState("Tidak Berada di Pos / Meninggalkan Tugas");
  const [tglKejadian, setTglKejadian] = useState("");
  const [lokasiKejadian, setLokasiKejadian] = useState("");
  const [deskripsiAduan, setDeskripsiAduan] = useState("");
  const [buktiAduan, setBuktiAduan] = useState("");
  const [submittingAduan, setSubmittingAduan] = useState(false);

  // Refs to prevent callback/offset identity changes from re-triggering mount effects
  const serverOffsetRef = useRef(serverOffsetMs);
  serverOffsetRef.current = serverOffsetMs;
  const onSyncServerTimeRef = useRef(onSyncServerTime);
  onSyncServerTimeRef.current = onSyncServerTime;
  const onConfigUpdateRef = useRef(onConfigUpdate);
  onConfigUpdateRef.current = onConfigUpdate;
  const onAuthExpiredRef = useRef(onAuthExpired);
  onAuthExpiredRef.current = onAuthExpired;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const gpsBusyRef = useRef(false);
  const bootstrappedSessionRef = useRef("");

  const calibrateGps = useCallback((notify = false) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("Perangkat / browser tidak mendukung GPS.");
      return;
    }
    if (gpsBusyRef.current) return;
    gpsBusyRef.current = true;
    setGpsError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        gpsBusyRef.current = false;
        setGps({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          acc: Math.round(pos.coords.accuracy),
        });
        if (notify) {
          showToastRef.current("Koordinat GPS terkalibrasi.", "success");
        }
      },
      (err) => {
        gpsBusyRef.current = false;
        setGpsError(
          err.code === 1
            ? "Izin lokasi ditolak. Aktifkan izin lokasi di browser HP Anda."
            : "Sinyal GPS lemah. Tekan tombol Kalibrasi GPS di tempat terbuka."
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }
    );
  }, []);

  const fetchInitialData = useCallback(
    async (silent = false, historyPage = 1) => {
      if (!silent) {
        setLoadState("loading");
        setLoadError("");
      }
      try {
        const res = await fetch(
          `/api/personel/init?userId=${encodeURIComponent(
            user.id
          )}&historyPage=${historyPage}&historyPageSize=10`,
          {
            headers: {
              Authorization: `Bearer ${user.sessionToken}`,
            },
          }
        );
        const data = await res.json();
        if (data.authExpired) {
          onAuthExpiredRef.current(data.message);
          return;
        }
        if (!data.success) {
          setLoadState("error");
          setLoadError(data.message || "Data presensi gagal dibaca dari database.");
          return;
        }

        const effectiveOffset = data.serverNowMs
          ? data.serverNowMs - Date.now()
          : serverOffsetRef.current;

        setLoadState("ready");
        setLoadError("");
        if (data.serverNowMs) onSyncServerTimeRef.current(data.serverNowMs);
        if (data.config) onConfigUpdateRef.current(data.config);
        setSesiAktif(data.sesiAktif || null);
        setTotalSesiHariIni(data.totalSesiHariIni || 0);
        setMaxShiftPerHari(data.maxShiftPerHari || 2);
        setRiwayat(data.riwayatPribadi || []);
        setHistoryPagination(data.historyPagination);

        if (data.sesiAktif) {
          setShift(data.sesiAktif.shift || "Shift 1");
          setAksi("PULANG");
        } else {
          setAksi("MASUK");
          if (!isSekwan) {
            const h = getWibPartsClient(effectiveOffset).hours;
            if (h >= 5 && h < 13) setShift("Shift 1");
            else if (h >= 13 && h < 21) setShift("Shift 2");
            else setShift("Shift 3");
          } else {
            setShift("Shift Sekwan");
          }
        }
      } catch {
        setLoadState("error");
        setLoadError("Koneksi internet terputus saat membaca database Neon.");
      }
    },
    [user.id, user.sessionToken, isSekwan]
  );

  useEffect(() => {
    const sessionKey = `${user.id}:${user.sessionToken}`;
    if (bootstrappedSessionRef.current === sessionKey) return;
    bootstrappedSessionRef.current = sessionKey;
    void fetchInitialData(false);
    calibrateGps(false);
  }, [user.id, user.sessionToken, fetchInitialData, calibrateGps]);

  const gpsInfo = useMemo(() => {
    if (gps.lat === null || gps.lng === null) {
      return { ready: false, jarak: null, inRadius: false };
    }
    const jarak = hitungJarakMeterClient(
      gps.lat,
      gps.lng,
      config.LokasiKantorLat,
      config.LokasiKantorLng
    );
    return { ready: true, jarak, inRadius: jarak <= config.RadiusMeter };
  }, [gps.lat, gps.lng, config.LokasiKantorLat, config.LokasiKantorLng, config.RadiusMeter]);

  // Evaluate late status when MASUK
  const wibNow = useMemo(() => {
    void tick;
    return getWibPartsClient(serverOffsetMs);
  }, [serverOffsetMs, tick]);

  const isTerlambat = useMemo(() => {
    if (aksi !== "MASUK") return false;
    const sched = getShiftScheduleClient(config, shift);
    const p = sched.mulai.split(":");
    const targetMenit = (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
    let nowMenit = wibNow.totalMinutes;
    if (shift === "Shift 3" && nowMenit < 720) nowMenit += 1440;
    return nowMenit > targetMenit;
  }, [aksi, config, shift, wibNow.totalMinutes]);

  // Evaluate 4-color work duration card when PULANG
  const durasiCard = useMemo(() => {
    if (aksi !== "PULANG") return null;
    if (loadState === "loading") {
      return {
        tone: "gray" as const,
        header: "⏳ MEMUAT DATA PRESENSI",
        badge: "SINKRONISASI SERVER",
        duration: "",
        status: "Sedang membaca waktu check-in Anda dari database Neon...",
        detail: "Mohon tunggu sebentar sebelum melakukan check-out.",
        requireReason: false,
        showRetry: false,
      };
    }
    if (loadState === "error") {
      return {
        tone: "red" as const,
        header: "⚠️ DATA GAGAL DIBACA",
        badge: "GANGGUAN KONEKSI",
        duration: "",
        status: "Gagal sinkronisasi data check-in dari server.",
        detail:
          (loadError || "Periksa koneksi internet Anda, lalu tekan tombol Coba Lagi.") +
          " Sistem tidak menganggap ini sebagai kepulangan darurat.",
        requireReason: false,
        showRetry: true,
      };
    }
    if (!sesiAktif) {
      return {
        tone: "gray" as const,
        header: "ℹ️ BELUM CHECK-IN",
        badge: "TIDAK ADA SESI AKTIF",
        duration: "",
        status: "Anda belum melakukan absensi masuk (check-in).",
        detail: "Silakan pilih tombol ABSEN MASUK di atas dan kirim selfie masuk terlebih dahulu.",
        requireReason: false,
        showRetry: false,
      };
    }
    const jamNorm = normalisasiJamClient(sesiAktif.jamMasuk);
    if (!jamNorm) {
      return {
        tone: "red" as const,
        header: "⚠️ DATA WAKTU MASUK TIDAK TERBACA",
        badge: "BELUM TERSINKRONISASI",
        duration: "",
        status: "Data waktu check-in belum terbaca valid dari server.",
        detail: "Tekan Coba Lagi untuk sinkronisasi. Alasan darurat tidak diwajibkan.",
        requireReason: false,
        showRetry: true,
      };
    }

    const durasiMenit = hitungDurasiMenitClient(sesiAktif, wibNow);
    if (durasiMenit === null) {
      return {
        tone: "red" as const,
        header: "⚠️ GAGAL MENGHITUNG DURASI KERJA",
        badge: "PERLU SINKRONISASI",
        duration: "",
        status: "Format waktu check-in belum tersinkronisasi.",
        detail: "Tekan Coba Lagi untuk memuat ulang data.",
        requireReason: false,
        showRetry: true,
      };
    }

    const shiftSesi = sesiAktif.shift || shift;
    const sched = getShiftScheduleClient(config, shiftSesi);
    const stdMenit = getStandarMinimalMenitClient(config, shiftSesi);
    const stdJam = Math.floor(stdMenit / 60);
    const stdMnt = stdMenit % 60;
    const standarLabel = `Standar minimal: ${String(stdJam).padStart(2, "0")} Jam${
      stdMnt > 0 ? ` ${String(stdMnt).padStart(2, "0")} Menit` : ""
    }`;

    const durFmt = formatDurasiLengkapClient(durasiMenit);
    const sisaMenit = hitungSisaMenitJadwalClient(
      sesiAktif.tanggal || wibNow.todayStr,
      jamNorm,
      sched.mulai,
      sched.selesai,
      wibNow.todayStr,
      wibNow.timeStr
    );
    const belumPenuhSekwan = shiftSesi === "Shift Sekwan" && durasiMenit < stdMenit;
    const memenuhi = sisaMenit <= 0 && !belumPenuhSekwan;

    if (memenuhi) {
      return {
        tone: "green" as const,
        header: "✅ DURASI KERJA ANDA",
        badge: standarLabel,
        duration: durFmt.label,
        status: "Jam kerja memenuhi standar.",
        detail: `Waktu kerja telah mencapai ketentuan ${shiftSesi} (${sched.selesai} WIB). Proses absen pulang normal diizinkan.`,
        requireReason: false,
        showRetry: false,
      };
    }

    let infoKurang = "";
    if (sisaMenit > 0) {
      const jk = Math.floor(sisaMenit / 60);
      const mk = sisaMenit % 60;
      infoKurang = `Jadwal pulang resmi ${shiftSesi} pukul ${sched.selesai} WIB (kurang ${
        jk > 0 ? `${jk} Jam ` : ""
      }${mk} Menit). `;
    } else if (belumPenuhSekwan) {
      const ks = stdMenit - durasiMenit;
      const jks = Math.floor(ks / 60);
      const mks = ks % 60;
      infoKurang = `Kurang ${jks > 0 ? `${jks} Jam ` : ""}${mks} Menit lagi untuk standar ${stdJam} Jam. `;
    }

    return {
      tone: "yellow" as const,
      header: "⏱️ DURASI KERJA ANDA",
      badge: standarLabel,
      duration: durFmt.label,
      status: "Waktu kerja belum memenuhi standar.",
      detail:
        infoKurang +
        "Silakan lanjutkan pekerjaan atau ajukan kepulangan lebih awal dengan alasan yang sebenarnya.",
      requireReason: true,
      durasiMenit,
      showRetry: false,
    };
  }, [aksi, loadState, loadError, sesiAktif, wibNow, config, shift]);

  async function handleFilePick(
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (b64: string) => void
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      showToast("Mengompresi foto...", "info");
      const b64 = await compressImageFile(file);
      setter(b64);
      showToast("Foto siap dikirim!", "success");
    } catch {
      showToast("Gagal memproses gambar. Coba pilih file lain.", "error");
    } finally {
      e.target.value = "";
    }
  }

  async function handleSubmitPresensi(e: React.FormEvent) {
    e.preventDefault();
    if (!selfieBase64) {
      showToast("Wajib mengambil foto selfie verifikasi terlebih dahulu!", "error");
      return;
    }
    if (!gpsInfo.ready || gps.lat === null || gps.lng === null) {
      showToast("Koordinat GPS belum terbaca. Tekan Kalibrasi GPS terlebih dahulu!", "error");
      return;
    }
    if (!gpsInfo.inRadius && !alasanLuarRadius.trim()) {
      showToast("Posisi di luar radius pos! Wajib isi alasan penugasan luar.", "error");
      return;
    }
    if (aksi === "MASUK" && isTerlambat && !alasanTerlambat.trim()) {
      showToast("Waktu masuk melewati jadwal shift! Wajib isi alasan keterlambatan.", "error");
      return;
    }
    if (aksi === "PULANG") {
      if (loadState !== "ready") {
        showToast("Tunggu atau tekan Coba Lagi hingga data check-in terbaca dari server.", "warning");
        return;
      }
      if (!sesiAktif) {
        showToast("Anda belum melakukan check-in aktif.", "error");
        return;
      }
      if (durasiCard?.requireReason && !alasanPulangCepat.trim()) {
        showToast("Durasi kerja belum memenuhi standar. Wajib isi alasan kepulangan.", "error");
        return;
      }
    }

    setSubmittingPresensi(true);
    try {
      const res = await fetch("/api/presensi", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.sessionToken}`,
        },
        body: JSON.stringify({
          sessionToken: user.sessionToken,
          userId: user.id,
          jenisAksi: aksi,
          shift: aksi === "PULANG" && sesiAktif ? sesiAktif.shift : shift,
          latitude: gps.lat,
          longitude: gps.lng,
          fotoBase64: selfieBase64,
          alasanTerlambat: aksi === "MASUK" && isTerlambat ? alasanTerlambat.trim() : "",
          alasanLuarRadius: !gpsInfo.inRadius ? alasanLuarRadius.trim() : "",
          alasanPulangCepat:
            aksi === "PULANG" && durasiCard?.requireReason ? alasanPulangCepat.trim() : "",
        }),
      });
      const data = await res.json();
      if (data.authExpired) {
        onAuthExpired(data.message);
        return;
      }
      if (data.success) {
        showToast(data.message, "success");
        setSelfieBase64("");
        setAlasanTerlambat("");
        setAlasanLuarRadius("");
        setAlasanPulangCepat("");
        await fetchInitialData(false);
      } else {
        showToast(data.message || "Gagal menyimpan presensi.", "error");
      }
    } catch {
      showToast("Koneksi terputus saat mengirim presensi ke Neon.", "error");
    } finally {
      setSubmittingPresensi(false);
    }
  }

  async function handleSubmitIzin(e: React.FormEvent) {
    e.preventDefault();
    if (!tglMulai || !tglSelesai || !ketIzin.trim()) {
      showToast("Lengkapi tanggal dan keterangan izin.", "error");
      return;
    }
    setSubmittingIzin(true);
    try {
      const res = await fetch("/api/izin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.sessionToken}`,
        },
        body: JSON.stringify({
          sessionToken: user.sessionToken,
          userId: user.id,
          jenisIzin,
          tanggalMulai: tglMulai,
          tanggalSelesai: tglSelesai,
          keterangan: ketIzin.trim(),
          lampiranBase64: lampiranIzin,
        }),
      });
      const data = await res.json();
      if (data.authExpired) return onAuthExpired(data.message);
      if (data.success) {
        showToast(data.message, "success");
        setWaLink(data.waLink || "");
        setKetIzin("");
        setLampiranIzin("");
      } else {
        showToast(data.message || "Gagal mengajukan izin.", "error");
      }
    } catch {
      showToast("Gagal mengirim pengajuan izin.", "error");
    } finally {
      setSubmittingIzin(false);
    }
  }

  async function handleSubmitAduan(e: React.FormEvent) {
    e.preventDefault();
    if (!namaTerlapor.trim() || !deskripsiAduan.trim()) {
      showToast("Nama personel terlapor dan kronologi wajib diisi.", "error");
      return;
    }
    setSubmittingAduan(true);
    try {
      const res = await fetch("/api/pengaduan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.sessionToken}`,
        },
        body: JSON.stringify({
          sessionToken: user.sessionToken,
          pelaporId: user.id,
          isAnonim,
          namaTerlapor: namaTerlapor.trim(),
          divisiTerlapor,
          jenisPelanggaran,
          tanggalKejadian: tglKejadian || wibNow.todayStr,
          lokasiKejadian: lokasiKejadian.trim(),
          deskripsi: deskripsiAduan.trim(),
          buktiBase64: buktiAduan,
        }),
      });
      const data = await res.json();
      if (data.authExpired) return onAuthExpired(data.message);
      if (data.success) {
        showToast(data.message, "success");
        setNamaTerlapor("");
        setLokasiKejadian("");
        setDeskripsiAduan("");
        setBuktiAduan("");
      } else {
        showToast(data.message || "Gagal mengirim pengaduan.", "error");
      }
    } catch {
      showToast("Gagal terhubung ke server.", "error");
    } finally {
      setSubmittingAduan(false);
    }
  }

  const toneClasses = {
    gray: "bg-slate-800/60 border-slate-500 text-slate-200",
    green: "bg-emerald-950/60 border-[#00ff9d] text-emerald-300",
    yellow: "bg-amber-950/60 border-yellow-400 text-yellow-200",
    red: "bg-red-950/65 border-[#ff2a44] text-red-200",
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-4 py-5 space-y-5">
      {/* Personel Identity & Session Bar */}
      <div className="hud-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="font-hud text-lg font-bold text-white">{user.nama}</div>
          <div className="font-mono-hud text-xs text-slate-400">
            {user.divisi} // {user.jabatan} ({user.id})
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {loadState === "loading" && (
            <span className="badge-hud badge-info">MEMUAT DATA CHECK-IN...</span>
          )}
          {loadState === "error" && (
            <span className="badge-hud badge-late">GAGAL MEMUAT DATA</span>
          )}
          {loadState === "ready" && sesiAktif && (
            <span className="badge-hud badge-late">
              <span className="pulse-dot" />
              SEDANG BERTUGAS ({sesiAktif.shift} — MASUK {sesiAktif.jamMasuk})
            </span>
          )}
          {loadState === "ready" && !sesiAktif && (
            <span className="badge-hud badge-ontime">
              {totalSesiHariIni >= maxShiftPerHari
                ? `KUOTA ${maxShiftPerHari} SHIFT SELESAI`
                : totalSesiHariIni === 1
                ? "SESI 1 SELESAI // SIAP SESI 2"
                : "BELUM CHECK-IN"}
            </span>
          )}
        </div>
      </div>

      {/* Sub-Navigation */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("presensi")}
          className={`btn-hud text-xs ${activeTab === "presensi" ? "" : "btn-hud-ghost"}`}
        >
          <Camera className="w-4 h-4" /> Presensi Selfie
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("izin")}
          className={`btn-hud text-xs ${activeTab === "izin" ? "" : "btn-hud-ghost"}`}
        >
          <FileText className="w-4 h-4" /> Izin / Sakit / Cuti
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("aduan")}
          className={`btn-hud text-xs ${activeTab === "aduan" ? "" : "btn-hud-ghost"}`}
        >
          <AlertTriangle className="w-4 h-4" /> Pengaduan Disiplin
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("riwayat")}
          className={`btn-hud text-xs ${activeTab === "riwayat" ? "" : "btn-hud-ghost"}`}
        >
          <History className="w-4 h-4" /> Riwayat Saya ({riwayat.length})
        </button>
      </div>

      {/* TAB 1: PRESENSI */}
      {activeTab === "presensi" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Form Left */}
          <form onSubmit={handleSubmitPresensi} className="lg:col-span-7 hud-card p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setAksi("MASUK");
                  setAlasanPulangCepat("");
                }}
                className={`btn-hud ${aksi === "MASUK" ? "" : "btn-hud-ghost"}`}
              >
                ABSEN MASUK
              </button>
              <button
                type="button"
                onClick={() => {
                  setAksi("PULANG");
                  setAlasanTerlambat("");
                }}
                className={`btn-hud ${aksi === "PULANG" ? "" : "btn-hud-ghost"}`}
              >
                ABSEN PULANG
              </button>
            </div>

            {aksi === "MASUK" && (
              <div className="space-y-3">
                {sesiAktif && (
                  <div className="p-3.5 rounded-lg border border-red-500/60 bg-red-950/60 text-xs text-red-200 space-y-2">
                    <div className="font-bold text-red-100">
                      ⚠️ Sesi {sesiAktif.shift} (Masuk {sesiAktif.jamMasuk}) Belum Absen Pulang
                    </div>
                    <p className="opacity-90 leading-relaxed">
                      Anda tidak bisa melakukan Absen Masuk shift baru sebelum menyelesaikan Absen Pulang sesi aktif terlebih dahulu.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setAksi("PULANG");
                        setAlasanTerlambat("");
                      }}
                      className="btn-hud text-[11px] py-1.5 px-3"
                    >
                      LANJUT KE ABSEN PULANG →
                    </button>
                  </div>
                )}

                {!sesiAktif && totalSesiHariIni >= maxShiftPerHari && (
                  <div className="p-3.5 rounded-lg border border-amber-400/50 bg-amber-950/50 text-xs text-amber-200">
                    Kuota maksimal {maxShiftPerHari} sesi shift hari ini sudah terpenuhi.
                  </div>
                )}

                <div>
                  <label className="block font-mono-hud text-xs text-slate-300 mb-1">
                    PILIH SHIFT OPERASIONAL
                  </label>
                  <select
                    className="input-hud"
                    value={shift}
                    disabled={isSekwan}
                    onChange={(e) => setShift(e.target.value)}
                  >
                    {isSekwan ? (
                      <option value="Shift Sekwan">
                        Shift Khusus Sekwan ({config.ShiftSekwanMulai} - {config.ShiftSekwanSelesai} WIB)
                      </option>
                    ) : (
                      <>
                        <option value="Shift 1">
                          Shift 1 ({config.Shift1Mulai} - {config.Shift1Selesai} WIB)
                        </option>
                        <option value="Shift 2">
                          Shift 2 ({config.Shift2Mulai} - {config.Shift2Selesai} WIB)
                        </option>
                        <option value="Shift 3">
                          Shift 3 Malam ({config.Shift3Mulai} - {config.Shift3Selesai} WIB)
                        </option>
                      </>
                    )}
                  </select>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {isSekwan
                      ? "Terkunci ke Shift Sekwan sesuai divisi Anda."
                      : `Hanya Shift 1/2/3 tersedia sesuai Divisi ${user.divisi} (Shift Sekwan khusus staf Sekwan).`}
                  </p>
                </div>
              </div>
            )}

            {/* 4-Color Duration Status Card on PULANG */}
            {aksi === "PULANG" && durasiCard && (
              <div className={`p-4 rounded-lg border ${toneClasses[durasiCard.tone]} space-y-2`}>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-mono-hud text-xs font-bold tracking-wider">
                    {durasiCard.header}
                  </span>
                  <span className="font-mono-hud text-[11px] px-2 py-0.5 rounded bg-black/30 border border-current">
                    {durasiCard.badge}
                  </span>
                </div>
                {durasiCard.duration && (
                  <div className="font-hud text-2xl font-black text-white tracking-wide">
                    {durasiCard.duration}
                  </div>
                )}
                <div className="text-sm">
                  <strong>Status:</strong> {durasiCard.status}
                </div>
                <div className="text-xs opacity-90 leading-relaxed">{durasiCard.detail}</div>
                {durasiCard.showRetry && (
                  <button
                    type="button"
                    onClick={() => fetchInitialData(false)}
                    className="btn-hud btn-hud-ghost text-xs py-1.5 px-3 mt-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> COBA LAGI MUAT DATA
                  </button>
                )}
                {!sesiAktif && loadState === "ready" && (
                  <button
                    type="button"
                    onClick={() => {
                      setAksi("MASUK");
                      setAlasanPulangCepat("");
                    }}
                    className="btn-hud text-xs py-1.5 px-3 mt-1"
                  >
                    PINDAH KE ABSEN MASUK →
                  </button>
                )}
              </div>
            )}

            {/* Camera & Gallery */}
            <div className="space-y-2">
              <div className="border-2 border-dashed border-white/20 rounded-lg min-h-[210px] flex items-center justify-center bg-black/40 overflow-hidden p-3">
                {selfieBase64 ? (
                  <img
                    src={selfieBase64}
                    alt="Preview Selfie"
                    className="max-h-64 rounded-md object-contain"
                  />
                ) : (
                  <div className="text-center text-slate-400 space-y-1">
                    <Camera className="w-10 h-10 text-[#ff2a44] mx-auto" />
                    <div className="font-hud text-sm text-white">KAMERA SELFIE VERIFIKASI</div>
                    <div className="text-xs">Ambil foto selfie atau pilih dari galeri HP</div>
                  </div>
                )}
              </div>
              <input
                ref={camInputRef}
                type="file"
                accept="image/*"
                capture="user"
                className="hidden"
                onChange={(e) => handleFilePick(e, setSelfieBase64)}
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFilePick(e, setSelfieBase64)}
              />
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => camInputRef.current?.click()}
                  className="btn-hud text-xs"
                >
                  <Camera className="w-4 h-4" /> KAMERA SELFIE HP
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-hud btn-hud-ghost text-xs"
                >
                  <FolderOpen className="w-4 h-4" /> FILE / GALERI HP
                </button>
              </div>
            </div>

            {/* Conditional Reasons */}
            {aksi === "MASUK" && isTerlambat && (
              <div>
                <label className="block font-mono-hud text-xs text-yellow-300 mb-1">
                  ⚠️ Alasan Keterlambatan (Wajib diisi)
                </label>
                <textarea
                  rows={2}
                  className="input-hud"
                  placeholder="Jelaskan alasan keterlambatan Anda..."
                  value={alasanTerlambat}
                  onChange={(e) => setAlasanTerlambat(e.target.value)}
                />
              </div>
            )}

            {gpsInfo.ready && !gpsInfo.inRadius && (
              <div>
                <label className="block font-mono-hud text-xs text-red-300 mb-1">
                  📍 Alasan Absen Di Luar Radius ({gpsInfo.jarak}m &gt; {config.RadiusMeter}m)
                </label>
                <textarea
                  rows={2}
                  className="input-hud"
                  placeholder="Jelaskan tugas lapangan / posisi penugasan luar..."
                  value={alasanLuarRadius}
                  onChange={(e) => setAlasanLuarRadius(e.target.value)}
                />
              </div>
            )}

            {aksi === "PULANG" && durasiCard?.requireReason && (
              <div>
                <label className="block font-mono-hud text-xs text-yellow-300 mb-1">
                  📝 Alasan Kepulangan Darurat / Lebih Awal (Perlu Persetujuan Pengawas)
                </label>
                <textarea
                  rows={2}
                  className="input-hud"
                  placeholder="Tuliskan alasan sebenarnya kepulangan lebih awal..."
                  value={alasanPulangCepat}
                  onChange={(e) => setAlasanPulangCepat(e.target.value)}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={
                submittingPresensi ||
                loadState !== "ready" ||
                (aksi === "MASUK" && (sesiAktif !== null || totalSesiHariIni >= maxShiftPerHari)) ||
                (aksi === "PULANG" && !sesiAktif)
              }
              className="btn-hud btn-hud-green w-full py-3 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
              {submittingPresensi ? "MENGIRIM KE NEON CLOUD..." : `KIRIM ABSEN ${aksi}`}
            </button>
          </form>

          {/* GPS & Info Right */}
          <div className="lg:col-span-5 space-y-4">
            <div className="hud-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-hud text-sm font-bold text-white flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#ff2a44]" /> TELEMETRI GPS
                </span>
                <button
                  type="button"
                  onClick={() => calibrateGps(true)}
                  className="btn-hud btn-hud-ghost text-[11px] py-1 px-2.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Kalibrasi GPS
                </button>
              </div>

              {gpsError ? (
                <div className="p-3 rounded bg-red-950/60 border border-red-500/40 text-xs text-red-200">
                  {gpsError}
                </div>
              ) : gpsInfo.ready ? (
                <div className="space-y-2 text-xs font-mono-hud">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Koordinat Anda:</span>
                    <span className="text-white">
                      {gps.lat?.toFixed(6)}, {gps.lng?.toFixed(6)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Jarak ke Pos:</span>
                    <span className="text-white">
                      {gpsInfo.jarak} m (Batas: {config.RadiusMeter} m)
                    </span>
                  </div>
                  <div className="pt-1">
                    {gpsInfo.inRadius ? (
                      <span className="badge-hud badge-ontime">
                        <CheckCircle2 className="w-3.5 h-3.5" /> DALAM RADIUS AMAN
                      </span>
                    ) : (
                      <span className="badge-hud badge-late">
                        <AlertTriangle className="w-3.5 h-3.5" /> DI LUAR RADIUS POS
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-400">Mengambil kunci sinyal satelit GPS...</div>
              )}
            </div>

            <div className="hud-card p-5 space-y-2 text-xs text-slate-300">
              <div className="font-hud text-sm font-bold text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#38bdf8]" /> KETENTUAN JAM KERJA AKTIF
              </div>
              <p>
                • Shift Lapangan (1/2/3): Standar{" "}
                <strong>{Math.floor(config.StandarKerjaLapanganMenit / 60)} Jam</strong> (
                {config.StandarKerjaLapanganMenit} menit) / mengikuti jam pulang resmi shift.
              </p>
              <p>
                • Shift Sekwan: Standar{" "}
                <strong>{Math.floor(config.StandarKerjaSekwanMenit / 60)} Jam</strong> (
                {config.StandarKerjaSekwanMenit} menit termasuk istirahat {config.IstirahatMenit}{" "}
                menit).
              </p>
              <p>• Batas maksimal: {config.MaxShiftPerHari} sesi per hari, mendukung Shift 3 lintas tengah malam.</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: IZIN */}
      {activeTab === "izin" && (
        <div className="hud-card p-5 max-w-2xl space-y-4">
          <h3 className="font-hud text-base font-bold text-white">
            PENGAJUAN IZIN / SAKIT / CUTI
          </h3>
          <form onSubmit={handleSubmitIzin} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-mono-hud text-xs text-slate-300 mb-1">Jenis</label>
                <select
                  className="input-hud"
                  value={jenisIzin}
                  onChange={(e) => setJenisIzin(e.target.value)}
                >
                  <option value="Izin">Izin Keperluan</option>
                  <option value="Sakit">Sakit</option>
                  <option value="Cuti">Cuti</option>
                </select>
              </div>
              <div>
                <label className="block font-mono-hud text-xs text-slate-300 mb-1">
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  className="input-hud"
                  value={tglMulai}
                  onChange={(e) => setTglMulai(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block font-mono-hud text-xs text-slate-300 mb-1">
                  Tanggal Selesai
                </label>
                <input
                  type="date"
                  className="input-hud"
                  value={tglSelesai}
                  onChange={(e) => setTglSelesai(e.target.value)}
                  required
                />
              </div>
            </div>
            <div>
              <label className="block font-mono-hud text-xs text-slate-300 mb-1">
                Keterangan Lengkap
              </label>
              <textarea
                rows={3}
                className="input-hud"
                value={ketIzin}
                onChange={(e) => setKetIzin(e.target.value)}
                placeholder="Tuliskan alasan permohonan..."
                required
              />
            </div>
            <div>
              <input
                ref={izinFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFilePick(e, setLampiranIzin)}
              />
              <button
                type="button"
                onClick={() => izinFileRef.current?.click()}
                className="btn-hud btn-hud-ghost text-xs"
              >
                <FolderOpen className="w-4 h-4" />
                {lampiranIzin ? "Lampiran Foto Terpasang ✓" : "Upload Foto Surat Dokter / Bukti"}
              </button>
            </div>
            <button type="submit" disabled={submittingIzin} className="btn-hud w-full">
              {submittingIzin ? "MENGIRIM..." : "KIRIM PERMOHONAN IZIN"}
            </button>
          </form>
          {waLink && (
            <div className="p-3 rounded bg-emerald-950/60 border border-emerald-500/50 flex items-center justify-between gap-3">
              <span className="text-xs text-emerald-200">
                Permohonan tersimpan! Lanjutkan konfirmasi cepat ke Komandan:
              </span>
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-hud btn-hud-green text-xs shrink-0"
              >
                KIRIM WHATSAPP
              </a>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PENGADUAN DISIPLIN */}
      {activeTab === "aduan" && (
        <div className="hud-card p-5 max-w-2xl space-y-4">
          <h3 className="font-hud text-base font-bold text-white">
            LAPORAN PELANGGARAN KEDISIPLINAN PERSONEL
          </h3>
          <form onSubmit={handleSubmitAduan} className="space-y-3">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isAnonim}
                onChange={(e) => setIsAnonim(e.target.checked)}
              />
              Sembunyikan identitas pelapor (Kirim sebagai ANONIM)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-mono-hud text-xs text-slate-300 mb-1">
                  Nama Terlapor
                </label>
                <input
                  type="text"
                  className="input-hud"
                  value={namaTerlapor}
                  onChange={(e) => setNamaTerlapor(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block font-mono-hud text-xs text-slate-300 mb-1">Divisi</label>
                <select
                  className="input-hud"
                  value={divisiTerlapor}
                  onChange={(e) => setDivisiTerlapor(e.target.value)}
                >
                  <option value="Pengamanan">Pengamanan</option>
                  <option value="Patroli">Patroli</option>
                  <option value="Logistik">Logistik</option>
                  <option value="Sekwan">Sekwan</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-mono-hud text-xs text-slate-300 mb-1">
                  Jenis Pelanggaran
                </label>
                <select
                  className="input-hud"
                  value={jenisPelanggaran}
                  onChange={(e) => setJenisPelanggaran(e.target.value)}
                >
                  <option value="Tidak Berada di Pos / Meninggalkan Tugas">
                    Tidak Berada di Pos / Meninggalkan Tugas
                  </option>
                  <option value="Terlambat / Tidak Apel">Terlambat / Tidak Apel</option>
                  <option value="Atribut / Seragam Tidak Lengkap">
                    Atribut / Seragam Tidak Lengkap
                  </option>
                  <option value="Indisipliner / Etika Tugas">Indisipliner / Etika Tugas</option>
                </select>
              </div>
              <div>
                <label className="block font-mono-hud text-xs text-slate-300 mb-1">
                  Tanggal Kejadian
                </label>
                <input
                  type="date"
                  className="input-hud"
                  value={tglKejadian}
                  onChange={(e) => setTglKejadian(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="block font-mono-hud text-xs text-slate-300 mb-1">
                Lokasi Kejadian
              </label>
              <input
                type="text"
                className="input-hud"
                value={lokasiKejadian}
                onChange={(e) => setLokasiKejadian(e.target.value)}
                placeholder="Pos Gerbang Utama / Area Sekwan"
              />
            </div>
            <div>
              <label className="block font-mono-hud text-xs text-slate-300 mb-1">
                Kronologi Kejadian
              </label>
              <textarea
                rows={3}
                className="input-hud"
                value={deskripsiAduan}
                onChange={(e) => setDeskripsiAduan(e.target.value)}
                required
              />
            </div>
            <div>
              <input
                ref={aduanFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFilePick(e, setBuktiAduan)}
              />
              <button
                type="button"
                onClick={() => aduanFileRef.current?.click()}
                className="btn-hud btn-hud-ghost text-xs"
              >
                <FolderOpen className="w-4 h-4" />
                {buktiAduan ? "Bukti Foto Siap ✓" : "Lampirkan Bukti Foto (Opsional)"}
              </button>
            </div>
            <button type="submit" disabled={submittingAduan} className="btn-hud w-full">
              {submittingAduan ? "MENGIRIM LAPORAN..." : "KIRIM LAPORAN KEDISIPLINAN"}
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: RIWAYAT */}
      {activeTab === "riwayat" && (
        <div className="hud-card p-5 overflow-x-auto">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-hud text-base font-bold text-white">
              RIWAYAT PRESENSI PRIBADI
            </h3>
            <button
              type="button"
              onClick={() => fetchInitialData(false)}
              className="btn-hud btn-hud-ghost text-xs py-1 px-3"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/15 text-slate-400 font-mono-hud">
                <th className="py-2 pr-3">TANGGAL</th>
                <th className="py-2 pr-3">SHIFT</th>
                <th className="py-2 pr-3">MASUK</th>
                <th className="py-2 pr-3">PULANG</th>
                <th className="py-2 pr-3">DURASI</th>
                <th className="py-2">STATUS</th>
              </tr>
            </thead>
            <tbody>
              {riwayat.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Belum ada catatan presensi di database Neon.
                  </td>
                </tr>
              ) : (
                riwayat.map((r) => (
                  <tr key={r.logId} className="border-b border-white/5 hover:bg-white/5">
                    <td className="py-2.5 pr-3 font-mono-hud">{r.tanggal}</td>
                    <td className="py-2.5 pr-3">
                      <span className="badge-hud badge-info">{r.shift}</span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono-hud">{r.jamMasuk}</td>
                    <td className="py-2.5 pr-3 font-mono-hud">{r.jamPulang || "-"}</td>
                    <td className="py-2.5 pr-3 font-mono-hud text-white">{r.totalJam || "-"}</td>
                    <td className="py-2.5 space-y-1">
                      <div>
                        <span
                          className={`badge-hud ${
                            r.statusMasuk === "Terlambat" ? "badge-late" : "badge-ontime"
                          }`}
                        >
                          {r.statusMasuk}
                        </span>
                      </div>
                      {r.statusPulang && (
                        <div className="text-[11px] text-slate-300">
                          {r.statusPulang}
                          {r.statusApprovalPulang ? ` • ${r.statusApprovalPulang}` : ""}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <PaginationBar
            pagination={historyPagination}
            loading={loadState === "loading"}
            onPageChange={(nextPage) => fetchInitialData(true, nextPage)}
          />
        </div>
      )}
    </div>
  );
}

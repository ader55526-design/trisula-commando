"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { LogOut, X } from "lucide-react";
import type { SystemConfig, ToastMessage, UserProfile } from "./types";
import { getWibPartsClient } from "./client-time";
import LoginView from "./LoginView";

const PersonelView = dynamic(() => import("./PersonelView"), {
  loading: () => (
    <div className="max-w-5xl mx-auto w-full p-6">
      <div className="hud-card p-6 animate-pulse space-y-4">
        <div className="h-6 bg-white/10 rounded w-1/3" />
        <div className="h-32 bg-white/5 rounded" />
      </div>
    </div>
  ),
});

const AdminView = dynamic(() => import("./AdminView"), {
  loading: () => (
    <div className="max-w-7xl mx-auto w-full p-6">
      <div className="hud-card p-6 animate-pulse space-y-4">
        <div className="grid grid-cols-4 gap-3">
          <div className="h-20 bg-white/10 rounded" />
          <div className="h-20 bg-white/10 rounded" />
          <div className="h-20 bg-white/10 rounded" />
          <div className="h-20 bg-white/10 rounded" />
        </div>
        <div className="h-64 bg-white/5 rounded" />
      </div>
    </div>
  ),
});

const DEFAULT_CONFIG: SystemConfig = {
  NamaInstansi: "TRISULA COMMANDO TACTICAL SQUAD",
  LokasiKantorLat: -6.358299,
  LokasiKantorLng: 107.091335,
  RadiusMeter: 50,
  Shift1Mulai: "06:30",
  Shift1Selesai: "14:30",
  Shift2Mulai: "14:30",
  Shift2Selesai: "22:30",
  Shift3Mulai: "22:30",
  Shift3Selesai: "06:30",
  ShiftSekwanMulai: "07:30",
  ShiftSekwanSelesai: "16:30",
  StandarKerjaLapanganMenit: 480,
  StandarKerjaSekwanMenit: 540,
  IstirahatMenit: 60,
  BackgroundLoginURL: "",
  NomorWAAdmin: "6281234567890",
  MaxShiftPerHari: 2,
};

function WibClock({ serverOffsetMs }: { serverOffsetMs: number }) {
  const [clockText, setClockText] = useState("--:--:-- WIB");

  useEffect(() => {
    const updateClock = () => {
      const wib = getWibPartsClient(serverOffsetMs);
      setClockText(`${wib.timeFullStr} WIB`);
    };
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, [serverOffsetMs]);

  return (
    <span className="badge-hud badge-late font-mono-hud">
      <span className="pulse-dot" />
      {clockText}
    </span>
  );
}

export default function TrisulaApp() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [config, setConfig] = useState<SystemConfig>(DEFAULT_CONFIG);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [modalMedia, setModalMedia] = useState<{
    url: string;
    title: string;
    loading?: boolean;
  } | null>(null);

  // Client-side memory cache for lazy-loaded photos so re-opening is instant (0ms)
  const mediaCacheRef = useRef<Map<string, string>>(new Map());
  const toastTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const showToast = useCallback(
    (text: string, type: ToastMessage["type"] = "info") => {
      const cleanText = text.trim();
      if (!cleanText) return;
      const id = Date.now() + Math.floor(Math.random() * 10000);

      setToasts((prev) => {
        // Deduplicate identical active message and cap stack to max 3 notifications
        const filtered = prev.filter((t) => !(t.text === cleanText && t.type === type));
        const removed = prev.filter((t) => t.text === cleanText && t.type === type);
        for (const r of removed) {
          const oldTimer = toastTimersRef.current.get(r.id);
          if (oldTimer) {
            clearTimeout(oldTimer);
            toastTimersRef.current.delete(r.id);
          }
        }
        const next = [...filtered, { id, text: cleanText, type }];
        if (next.length > 3) {
          const dropped = next.slice(0, next.length - 3);
          for (const d of dropped) {
            const oldTimer = toastTimersRef.current.get(d.id);
            if (oldTimer) {
              clearTimeout(oldTimer);
              toastTimersRef.current.delete(d.id);
            }
          }
          return next.slice(-3);
        }
        return next;
      });

      const timer = setTimeout(() => {
        toastTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
      toastTimersRef.current.set(id, timer);
    },
    []
  );

  useEffect(() => {
    try {
      const saved = localStorage.getItem("trisula_user_v3");
      if (saved) {
        const parsed = JSON.parse(saved) as UserProfile;
        if (parsed && parsed.id && parsed.sessionToken) {
          setUser(parsed);
        } else {
          localStorage.removeItem("trisula_user_v3");
        }
      }
    } catch {
      localStorage.removeItem("trisula_user_v3");
    }

    fetch("/api/config")
      .then((r) => r.json())
      .then((data) => {
        if (data?.success && data.config) {
          setConfig((prev) => ({ ...prev, ...data.config }));
        }
      })
      .catch(() => {});
  }, []);

  const handleConfigUpdate = useCallback((c: SystemConfig) => {
    setConfig((prev) => ({ ...prev, ...c }));
  }, []);

  const handleLoginSuccess = useCallback((u: UserProfile, cfg?: SystemConfig) => {
    localStorage.setItem("trisula_user_v3", JSON.stringify(u));
    setUser(u);
    if (cfg) setConfig((prev) => ({ ...prev, ...cfg }));
  }, []);

  const userTokenRef = useRef<string | undefined>(undefined);
  userTokenRef.current = user?.sessionToken;

  const handleLogout = useCallback(
    async (expiredMsg?: string) => {
      const token = userTokenRef.current;
      localStorage.removeItem("trisula_user_v3");
      mediaCacheRef.current.clear();
      setUser(null);
      if (token) {
        fetch("/api/auth/logout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionToken: token }),
        }).catch(() => {});
      }
      showToast(expiredMsg || "Sesi berhasil diakhiri.", expiredMsg ? "error" : "info");
    },
    [showToast]
  );

  const handleAuthExpired = useCallback(
    (msg?: string) => {
      void handleLogout(msg || "Sesi Anda berakhir. Silakan login ulang.");
    },
    [handleLogout]
  );

  const handleSyncServerTime = useCallback((serverNowMs: number) => {
    if (serverNowMs > 0) setServerOffsetMs(serverNowMs - Date.now());
  }, []);

  // Lazy-load media only when user clicks preview, cached in browser RAM
  const handlePreviewLazyMedia = useCallback(
    async (
      type: "presensi_masuk" | "presensi_pulang" | "izin" | "aduan",
      id: string,
      title: string
    ) => {
      if (!user) return;
      const cacheKey = `${type}:${id}`;
      const hit = mediaCacheRef.current.get(cacheKey);
      if (hit) {
        setModalMedia({ url: hit, title, loading: false });
        return;
      }

      setModalMedia({ url: "", title, loading: true });
      try {
        const res = await fetch(
          `/api/media?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`,
          { headers: { Authorization: `Bearer ${user.sessionToken}` } }
        );
        const data = await res.json();
        if (data.authExpired) {
          setModalMedia(null);
          handleLogout(data.message);
          return;
        }
        if (data.success && data.url) {
          mediaCacheRef.current.set(cacheKey, data.url);
          setModalMedia({ url: data.url, title, loading: false });
        } else {
          setModalMedia(null);
          showToast(data.message || "Foto/lampiran tidak ditemukan.", "warning");
        }
      } catch {
        setModalMedia(null);
        showToast("Gagal memuat foto dari server.", "error");
      }
    },
    [user, handleLogout, showToast]
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#07090e]/92 backdrop-blur-md border-b border-[#ff2a44]/30 px-4 py-3 no-print">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <img
              src="/images/logo-trisula.jpg"
              alt="Logo Trisula"
              className="w-10 h-10 rounded-md object-cover border border-[#ff2a44]/60"
            />
            <div>
              <div className="font-hud text-sm sm:text-base font-black tracking-wider text-white">
                TRISULA <span className="text-[#ff2a44]">COMMANDO</span>
              </div>
              <div className="font-mono-hud text-[10px] text-slate-400">
                TACTICAL PERSONNEL SYSTEM // NEON v3.1 TURBO
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <WibClock serverOffsetMs={serverOffsetMs} />
            {user && (
              <>
                <span className="badge-hud badge-info hidden sm:inline-flex">
                  {user.nama} ({user.id})
                </span>
                <button
                  type="button"
                  onClick={() => handleLogout()}
                  className="btn-hud btn-hud-ghost text-[11px] py-1.5 px-3"
                >
                  <LogOut className="w-3.5 h-3.5" /> LOGOUT
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col justify-center">
        {!user ? (
          <LoginView
            config={config}
            onLoginSuccess={handleLoginSuccess}
            showToast={showToast}
          />
        ) : user.role === "Admin" ? (
          <AdminView
            user={user}
            config={config}
            onConfigUpdate={handleConfigUpdate}
            onAuthExpired={handleAuthExpired}
            onPreviewLazyMedia={handlePreviewLazyMedia}
            showToast={showToast}
          />
        ) : (
          <PersonelView
            user={user}
            config={config}
            serverOffsetMs={serverOffsetMs}
            onSyncServerTime={handleSyncServerTime}
            onConfigUpdate={handleConfigUpdate}
            onAuthExpired={handleAuthExpired}
            showToast={showToast}
          />
        )}
      </main>

      {/* Toasts */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm no-print">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-lg border text-xs shadow-lg backdrop-blur-md ${
              t.type === "success"
                ? "bg-emerald-950/90 border-emerald-400 text-emerald-100"
                : t.type === "error"
                ? "bg-red-950/90 border-red-500 text-red-100"
                : t.type === "warning"
                ? "bg-amber-950/90 border-yellow-400 text-amber-100"
                : "bg-slate-900/95 border-sky-400 text-slate-100"
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>

      {/* Lazy Media Preview Modal */}
      {modalMedia && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setModalMedia(null)}
        >
          <div
            className="hud-card max-w-xl w-full p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="font-hud text-sm font-bold text-white">{modalMedia.title}</span>
              <button
                type="button"
                onClick={() => setModalMedia(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {modalMedia.loading ? (
              <div className="h-64 flex flex-col items-center justify-center bg-black/50 rounded space-y-2">
                <div className="w-8 h-8 border-2 border-[#ff2a44] border-t-transparent rounded-full animate-spin" />
                <span className="font-mono-hud text-xs text-slate-300">
                  Memuat foto secara lazy loading...
                </span>
              </div>
            ) : (
              <img
                src={modalMedia.url}
                alt={modalMedia.title}
                className="w-full max-h-[70vh] object-contain rounded bg-black"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

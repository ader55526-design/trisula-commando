"use client";

import React, { useCallback, useEffect, useState } from "react";
import { LogOut, X } from "lucide-react";
import type { SystemConfig, ToastMessage, UserProfile } from "./types";
import { getWibPartsClient } from "./client-time";
import LoginView from "./LoginView";
import PersonelView from "./PersonelView";
import AdminView from "./AdminView";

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

export default function TrisulaApp() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [config, setConfig] = useState<SystemConfig>(DEFAULT_CONFIG);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [clockText, setClockText] = useState("--:--:-- WIB");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [modalMedia, setModalMedia] = useState<{ url: string; title: string } | null>(null);

  const showToast = useCallback(
    (text: string, type: ToastMessage["type"] = "info") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, text, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  // Restore saved session & fetch public config from Neon on load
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

  // Live WIB Clock
  useEffect(() => {
    const updateClock = () => {
      const wib = getWibPartsClient(serverOffsetMs);
      setClockText(`${wib.timeFullStr} WIB`);
    };
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, [serverOffsetMs]);

  const handleLoginSuccess = useCallback((u: UserProfile, cfg?: SystemConfig) => {
    localStorage.setItem("trisula_user_v3", JSON.stringify(u));
    setUser(u);
    if (cfg) setConfig((prev) => ({ ...prev, ...cfg }));
  }, []);

  const handleLogout = useCallback(
    async (expiredMsg?: string) => {
      const token = user?.sessionToken;
      localStorage.removeItem("trisula_user_v3");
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
    [user?.sessionToken, showToast]
  );

  const handleSyncServerTime = useCallback((serverNowMs: number) => {
    if (serverNowMs > 0) setServerOffsetMs(serverNowMs - Date.now());
  }, []);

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
                TACTICAL PERSONNEL SYSTEM // NEON v3.0
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="badge-hud badge-late font-mono-hud">
              <span className="pulse-dot" />
              {clockText}
            </span>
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
            onConfigUpdate={(c) => setConfig((prev) => ({ ...prev, ...c }))}
            onAuthExpired={(msg) => handleLogout(msg)}
            onPreviewMedia={(url, title) => setModalMedia({ url, title })}
            showToast={showToast}
          />
        ) : (
          <PersonelView
            user={user}
            config={config}
            serverOffsetMs={serverOffsetMs}
            onSyncServerTime={handleSyncServerTime}
            onConfigUpdate={(c) => setConfig((prev) => ({ ...prev, ...c }))}
            onAuthExpired={(msg) => handleLogout(msg)}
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

      {/* Media Preview Modal */}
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
            <img
              src={modalMedia.url}
              alt={modalMedia.title}
              className="w-full max-h-[70vh] object-contain rounded bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}

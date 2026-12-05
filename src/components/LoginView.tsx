"use client";

import React, { useState } from "react";
import { Eye, EyeOff, Lock, ShieldCheck, Radio, Camera, Database } from "lucide-react";
import type { SystemConfig, UserProfile } from "./types";

interface LoginViewProps {
  config: SystemConfig;
  onLoginSuccess: (user: UserProfile, cfg?: SystemConfig) => void;
  showToast: (text: string, type?: "success" | "error" | "info" | "warning") => void;
}

export default function LoginView({ config, onLoginSuccess, showToast }: LoginViewProps) {
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const heroBg = config.BackgroundLoginURL?.trim() || "/images/bg-trisula-cartoon.jpg";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    if (!userId.trim() || !password.trim()) {
      setErrorMsg("ID Personel / NIK dan Password wajib diisi.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: userId.trim(), password: password.trim() }),
      });
      const data = await res.json();
      if (data.success && data.user) {
        showToast(data.message || "Login berhasil!", "success");
        onLoginSuccess(data.user, data.config);
      } else {
        setErrorMsg(data.message || "Kombinasi ID atau Password tidak cocok.");
      }
    } catch {
      setErrorMsg("Gagal menghubungi server Neon. Periksa koneksi internet Anda.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-6 lg:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Tactical Hero Banner */}
        <div className="lg:col-span-7 hud-card relative overflow-hidden min-h-[300px] lg:min-h-[480px] flex flex-col justify-between p-6">
          <div
            className="absolute inset-0 bg-cover bg-center opacity-55 transition-all duration-500"
            style={{ backgroundImage: `url('${heroBg}')` }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#07090e] via-[#07090e]/65 to-[#07090e]/35" />

          <div className="relative z-10 flex items-center justify-between gap-2 flex-wrap">
            <span className="badge-hud badge-late">
              <span className="pulse-dot" />
              UNIT KESIAPSIAGAAN OPERASIONAL
            </span>
            <span className="badge-hud badge-info">NEON POSTGRESQL CLOUD // v3.0</span>
          </div>

          <div className="relative z-10 mt-auto space-y-3">
            <h1 className="font-hud text-2xl sm:text-4xl font-black tracking-wider text-white drop-shadow-[0_0_18px_rgba(255,42,68,0.6)]">
              TRISULA <span className="text-[#ff2a44]">COMMANDO</span>
            </h1>
            <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              Sistem Presensi Selfie Biometrik, Geofencing GPS Satelit, Multi-Shift 24/7, dan
              Monitoring Kedisiplinan Terpadu — Profesional, Disiplin, dan Loyal.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <span className="badge-hud badge-ontime">
                <Radio className="w-3.5 h-3.5" /> Multi-Shift 24 Jam
              </span>
              <span className="badge-hud badge-info">
                <Camera className="w-3.5 h-3.5" /> Biometrik Selfie
              </span>
              <span className="badge-hud badge-warn">
                <Database className="w-3.5 h-3.5" /> Server Singapore
              </span>
            </div>
          </div>
        </div>

        {/* Login Card */}
        <div className="lg:col-span-5 hud-card p-6 sm:p-7 flex flex-col justify-center">
          <div className="flex items-center gap-3 mb-5 pb-4 border-b border-white/10">
            <img
              src="/images/logo-trisula.jpg"
              alt="Insignia Trisula Commando"
              className="w-14 h-14 rounded-lg object-cover border border-[#ff2a44]/60 shadow-[0_0_15px_rgba(255,42,68,0.35)]"
            />
            <div>
              <div className="font-hud text-xs tracking-widest text-[#ff2a44] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> SECURITY LEVEL 4
              </div>
              <h2 className="font-hud text-lg font-bold text-white tracking-wide">
                AUTENTIKASI PERSONEL
              </h2>
            </div>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-md bg-red-950/70 border border-red-500/60 text-red-200 text-sm">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block font-mono-hud text-xs uppercase tracking-wider text-slate-300 mb-1.5">
                ID Personel / NIK / Nama / No. WA
              </label>
              <input
                type="text"
                className="input-hud"
                placeholder="Contoh: TC-001 atau TC-ADM01"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                autoComplete="username"
              />
            </div>

            <div>
              <label className="block font-mono-hud text-xs uppercase tracking-wider text-slate-300 mb-1.5">
                Password / PIN Akses
              </label>
              <div className="relative">
                <input
                  type={showPass ? "text" : "password"}
                  className="input-hud pr-11"
                  placeholder="Masukkan PIN atau Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((p) => !p)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                  aria-label="Lihat Password"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-hud w-full py-3">
              <Lock className="w-4 h-4" />
              {loading ? "MEMVERIFIKASI AKSES..." : "BUKA AKSES SISTEM"}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-white/10">
            <div className="font-mono-hud text-[11px] text-slate-400 uppercase mb-2">
              Isi Cepat Akun Awal Sistem:
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setUserId("TC-ADM01");
                  setPassword("admin123");
                  setErrorMsg("");
                }}
                className="btn-hud btn-hud-ghost text-[10px] py-1.5 px-2"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserId("TC-001");
                  setPassword("123456");
                  setErrorMsg("");
                }}
                className="btn-hud btn-hud-ghost text-[10px] py-1.5 px-2"
              >
                Personel
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserId("TC-005");
                  setPassword("123456");
                  setErrorMsg("");
                }}
                className="btn-hud btn-hud-ghost text-[10px] py-1.5 px-2"
              >
                Sekwan
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

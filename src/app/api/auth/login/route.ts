import { NextResponse } from "next/server";
import { getDb, dataKaryawan } from "@/db";
import { ensureDatabaseSeeded } from "@/db/seed";
import { buatSesiServer, isStatusAktif, type AuthenticatedUser } from "@/lib/auth";
import { getServerConfig } from "@/lib/config-server";

export async function POST(req: Request) {
  try {
    await ensureDatabaseSeeded();
    const body = await req.json().catch(() => ({}));
    const userId = String(body.userId || body.id || "").trim();
    const password = String(body.password || body.pass || "").trim();

    if (!userId || !password) {
      return NextResponse.json({
        success: false,
        message: "ID Pengguna / NIK dan Password wajib diisi.",
      });
    }

    const db = getDb();
    const rows = await db.select().from(dataKaryawan);
    const inputCleanId = userId.toLowerCase();
    const inputCleanWa = userId.replace(/[^0-9]/g, "");

    for (const row of rows) {
      const rawId = String(row.id || "").trim();
      if (!rawId) continue;

      const rawNama = String(row.nama || "").trim();
      const rawPass = String(row.password || "").trim();
      const rawWa = String(row.noWhatsapp || "").trim().replace(/[^0-9]/g, "");

      const isMatch =
        rawId.toLowerCase() === inputCleanId ||
        rawNama.toLowerCase() === inputCleanId ||
        (inputCleanWa.length >= 8 && rawWa === inputCleanWa);

      if (isMatch) {
        if (rawPass !== password && rawPass !== "") {
          return NextResponse.json({
            success: false,
            message: `Password / PIN yang Anda masukkan salah untuk akun '${rawId}' (${rawNama}).`,
          });
        }

        if (!isStatusAktif(row.status)) {
          return NextResponse.json({
            success: false,
            message: `Akun Anda saat ini berstatus '${row.status}'. Hubungi Komandan/Admin untuk pengaktifan.`,
          });
        }

        const role: "Admin" | "Karyawan" =
          String(row.role || "").trim().toLowerCase() === "admin" ? "Admin" : "Karyawan";

        const userProfile: AuthenticatedUser = {
          id: rawId,
          nama: rawNama,
          divisi: row.divisi,
          jabatan: row.jabatan,
          noWhatsApp: row.noWhatsapp,
          role,
        };

        const sessionToken = await buatSesiServer(userProfile);
        const config = await getServerConfig();

        return NextResponse.json({
          success: true,
          message: `Akses Diterima. Selamat datang, ${userProfile.nama}`,
          sessionToken,
          user: { ...userProfile, sessionToken },
          config,
        });
      }
    }

    return NextResponse.json({
      success: false,
      message: `ID '${userId}' tidak ditemukan di database. Pastikan ID/NIK/Nama/No WA sudah benar atau hubungi Admin.`,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gangguan sistem login";
    return NextResponse.json(
      { success: false, message: `Terjadi gangguan sistem login: ${msg}` },
      { status: 500 }
    );
  }
}

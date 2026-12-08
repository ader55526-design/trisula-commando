import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, logPresensi, pengaduanDisiplin, pengajuanIzin } from "@/db";
import { extractTokenFromRequest, verifikasiSesiServer } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const token =
      extractTokenFromRequest(req) || url.searchParams.get("sessionToken") || "";
    const auth = await verifikasiSesiServer(token, false);
    if (!auth.valid) {
      return NextResponse.json(
        { success: false, authExpired: auth.authExpired, message: auth.message },
        { status: 401 }
      );
    }

    const type = String(url.searchParams.get("type") || "").trim();
    const id = String(url.searchParams.get("id") || "").trim();
    if (!type || !id) {
      return NextResponse.json({ success: false, message: "Parameter media tidak lengkap." });
    }

    const db = getDb();
    let mediaUrl = "";

    if (type === "presensi_masuk" || type === "presensi_pulang") {
      const rows = await db
        .select({
          karyawanId: logPresensi.karyawanId,
          fotoMasuk: logPresensi.fotoMasuk,
          fotoPulang: logPresensi.fotoPulang,
        })
        .from(logPresensi)
        .where(eq(logPresensi.logId, id))
        .limit(1);
      const row = rows[0];
      if (!row) {
        return NextResponse.json({ success: false, message: "Log tidak ditemukan." });
      }
      if (auth.user.role !== "Admin" && row.karyawanId !== auth.user.id) {
        return NextResponse.json({ success: false, message: "Akses media ditolak." }, { status: 403 });
      }
      mediaUrl = type === "presensi_masuk" ? row.fotoMasuk : row.fotoPulang;
    } else if (type === "izin") {
      const rows = await db
        .select({ karyawanId: pengajuanIzin.karyawanId, lampiranUrl: pengajuanIzin.lampiranUrl })
        .from(pengajuanIzin)
        .where(eq(pengajuanIzin.izinId, id))
        .limit(1);
      const row = rows[0];
      if (!row) return NextResponse.json({ success: false, message: "Izin tidak ditemukan." });
      if (auth.user.role !== "Admin" && row.karyawanId !== auth.user.id) {
        return NextResponse.json({ success: false, message: "Akses media ditolak." }, { status: 403 });
      }
      mediaUrl = row.lampiranUrl;
    } else if (type === "aduan") {
      if (auth.user.role !== "Admin") {
        return NextResponse.json({ success: false, message: "Akses ditolak." }, { status: 403 });
      }
      const rows = await db
        .select({ buktiFotoUrl: pengaduanDisiplin.buktiFotoUrl })
        .from(pengaduanDisiplin)
        .where(eq(pengaduanDisiplin.aduanId, id))
        .limit(1);
      mediaUrl = rows[0]?.buktiFotoUrl || "";
    }

    return NextResponse.json(
      { success: true, url: mediaUrl },
      {
        headers: {
          "Cache-Control": "private, max-age=3600",
        },
      }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memuat media";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

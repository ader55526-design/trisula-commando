import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, dataKaryawan } from "@/db";
import { extractTokenFromRequest, verifikasiSesiServer } from "@/lib/auth";
import { generateSequentialId, getWibParts } from "@/lib/attendance";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const token =
      extractTokenFromRequest(req) || url.searchParams.get("sessionToken") || "";
    const auth = await verifikasiSesiServer(token, true);
    if (!auth.valid) {
      return NextResponse.json({
        success: false,
        authExpired: auth.authExpired,
        message: auth.message,
      });
    }

    const db = getDb();
    const rows = await db.select().from(dataKaryawan);
    const list = rows.map((r) => ({
      id: r.id,
      nama: r.nama,
      divisi: r.divisi,
      jabatan: r.jabatan,
      noWhatsApp: r.noWhatsapp,
      role: r.role,
      status: r.status,
    }));

    return NextResponse.json({ success: true, list });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memuat data personel";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = extractTokenFromRequest(req, body);
    const auth = await verifikasiSesiServer(token, true);
    if (!auth.valid) {
      return NextResponse.json({
        success: false,
        authExpired: auth.authExpired,
        message: auth.message,
      });
    }

    const action = String(body.action || "").trim();
    const db = getDb();

    if (action === "TAMBAH") {
      const nama = String(body.nama || "").trim();
      const divisi = String(body.divisi || "Pengamanan").trim();
      const jabatan = String(body.jabatan || "Anggota").trim();
      const noWhatsapp = String(body.noWhatsApp || "").trim();
      const role = body.role === "Admin" ? "Admin" : "Karyawan";
      const pin = String(body.pin || "123456").trim();

      if (!nama) {
        return NextResponse.json({ success: false, message: "Nama personel wajib diisi." });
      }

      const all = await db.select({ id: dataKaryawan.id }).from(dataKaryawan);
      const prefix = role === "Admin" ? "TC-ADM" : "TC-";
      const newId = generateSequentialId(
        all.map((r) => r.id),
        prefix
      );
      const wib = getWibParts();

      await db.insert(dataKaryawan).values({
        id: newId,
        nama,
        password: pin,
        divisi,
        jabatan,
        noWhatsapp,
        role,
        status: "Aktif",
        createdAt: wib.dateTimeStr,
      });

      return NextResponse.json({
        success: true,
        message: `Personel baru berhasil didaftarkan dengan ID: ${newId}`,
      });
    }

    if (action === "TOGGLE_STATUS") {
      const targetId = String(body.targetId || "").trim();
      const rows = await db
        .select()
        .from(dataKaryawan)
        .where(eq(dataKaryawan.id, targetId));
      if (rows.length === 0) {
        return NextResponse.json({ success: false, message: "Personel tidak ditemukan." });
      }
      const statusBaru = rows[0].status === "Aktif" ? "Nonaktif" : "Aktif";
      await db
        .update(dataKaryawan)
        .set({ status: statusBaru })
        .where(eq(dataKaryawan.id, targetId));

      return NextResponse.json({
        success: true,
        message: `Status akun ${targetId} diubah menjadi ${statusBaru}`,
      });
    }

    if (action === "RESET_PIN") {
      const targetId = String(body.targetId || "").trim();
      const pinBaru = String(body.pinBaru || "123456").trim();
      const rows = await db
        .select({ id: dataKaryawan.id })
        .from(dataKaryawan)
        .where(eq(dataKaryawan.id, targetId));
      if (rows.length === 0) {
        return NextResponse.json({ success: false, message: "Personel tidak ditemukan." });
      }
      await db
        .update(dataKaryawan)
        .set({ password: pinBaru })
        .where(eq(dataKaryawan.id, targetId));

      return NextResponse.json({
        success: true,
        message: `PIN untuk ${targetId} berhasil direset.`,
      });
    }

    return NextResponse.json({ success: false, message: "Aksi kelola personel tidak valid." });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal mengelola personel";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

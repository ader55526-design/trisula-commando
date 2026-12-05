import crypto from "crypto";
import { eq, lt } from "drizzle-orm";
import { getDb, dataKaryawan, sessionTokens } from "@/db";
import { ensureDatabaseSeeded } from "@/db/seed";

export interface AuthenticatedUser {
  id: string;
  nama: string;
  divisi: string;
  jabatan: string;
  noWhatsApp: string;
  role: "Admin" | "Karyawan";
}

export function isStatusAktif(rawStatus: string | null | undefined): boolean {
  const stLow = String(rawStatus || "").trim().toLowerCase();
  if (!stLow) return true;
  return stLow === "aktif" || stLow === "active" || stLow === "on" || stLow === "enabled";
}

export async function buatSesiServer(user: AuthenticatedUser): Promise<string> {
  await ensureDatabaseSeeded();
  const db = getDb();
  const token = `${crypto.randomUUID()}-${Date.now()}`;
  const nowMs = Date.now();
  const expiresAt = nowMs + 24 * 60 * 60 * 1000;

  // Opportunistic prune of expired sessions
  await db.delete(sessionTokens).where(lt(sessionTokens.expiresAt, nowMs)).catch(() => {});

  await db.insert(sessionTokens).values({
    token,
    userId: user.id,
    role: user.role,
    expiresAt,
  });

  return token;
}

export async function hapusSesiServer(token: string | null | undefined): Promise<void> {
  const t = String(token || "").trim();
  if (!t) return;
  const db = getDb();
  await db.delete(sessionTokens).where(eq(sessionTokens.token, t)).catch(() => {});
}

export function extractTokenFromRequest(
  req: Request,
  body?: { sessionToken?: string }
): string {
  const authHeader = req.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }
  const headerToken = req.headers.get("x-trisula-token") || "";
  if (headerToken.trim()) return headerToken.trim();
  if (body && body.sessionToken) return String(body.sessionToken).trim();
  return "";
}

export async function verifikasiSesiServer(
  sessionToken: string,
  wajibAdmin = false,
  claimedUserId?: string
): Promise<
  | { valid: true; user: AuthenticatedUser }
  | { valid: false; authExpired: boolean; message: string }
> {
  const cleanToken = String(sessionToken || "").trim();
  if (!cleanToken) {
    return {
      valid: false,
      authExpired: true,
      message: "Token sesi tidak ditemukan atau sudah berakhir. Silakan login ulang.",
    };
  }

  await ensureDatabaseSeeded();
  const db = getDb();
  const sessRows = await db
    .select()
    .from(sessionTokens)
    .where(eq(sessionTokens.token, cleanToken))
    .limit(1);

  const sess = sessRows[0];
  if (!sess || sess.expiresAt < Date.now()) {
    if (sess) {
      await db.delete(sessionTokens).where(eq(sessionTokens.token, cleanToken)).catch(() => {});
    }
    return {
      valid: false,
      authExpired: true,
      message: "Sesi login Anda telah berakhir. Silakan login kembali.",
    };
  }

  if (claimedUserId && String(claimedUserId).trim() !== sess.userId) {
    return {
      valid: false,
      authExpired: false,
      message: "Identitas pengguna tidak sesuai dengan sesi autentikasi server!",
    };
  }

  const userRows = await db
    .select()
    .from(dataKaryawan)
    .where(eq(dataKaryawan.id, sess.userId))
    .limit(1);

  const row = userRows[0];
  if (!row) {
    return {
      valid: false,
      authExpired: true,
      message: "Akun tidak lagi terdaftar di database. Silakan login ulang.",
    };
  }

  if (!isStatusAktif(row.status)) {
    return {
      valid: false,
      authExpired: true,
      message: "Akun Anda dinonaktifkan oleh Admin. Akses ditolak.",
    };
  }

  const realRole: "Admin" | "Karyawan" =
    String(row.role || "").trim().toLowerCase() === "admin" ? "Admin" : "Karyawan";

  if (wajibAdmin && realRole !== "Admin") {
    return {
      valid: false,
      authExpired: false,
      message: "Akses ditolak! Fitur ini hanya diizinkan untuk Admin / Pengawas.",
    };
  }

  return {
    valid: true,
    user: {
      id: row.id,
      nama: row.nama,
      divisi: row.divisi,
      jabatan: row.jabatan,
      noWhatsApp: row.noWhatsapp,
      role: realRole,
    },
  };
}

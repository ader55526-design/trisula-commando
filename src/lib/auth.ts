import crypto from "crypto";
import { eq, lt } from "drizzle-orm";
import { getDb, dataKaryawan, sessionTokens } from "@/db";

export interface AuthenticatedUser {
  id: string;
  nama: string;
  divisi: string;
  jabatan: string;
  noWhatsApp: string;
  role: "Admin" | "Karyawan";
}

// Short-lived in-memory cache per warm serverless instance (avoids 2 extra DB round-trips per tab/page click)
const sessionCache = new Map<string, { user: AuthenticatedUser; expiresAt: number; cacheUntil: number }>();

export function isStatusAktif(rawStatus: string | null | undefined): boolean {
  const stLow = String(rawStatus || "").trim().toLowerCase();
  if (!stLow) return true;
  return stLow === "aktif" || stLow === "active" || stLow === "on" || stLow === "enabled";
}

export function invalidateUserSessionCache(userId?: string) {
  if (!userId) {
    sessionCache.clear();
    return;
  }
  for (const [k, v] of sessionCache.entries()) {
    if (v.user.id === userId) sessionCache.delete(k);
  }
}

export async function buatSesiServer(user: AuthenticatedUser): Promise<string> {
  const db = getDb();
  const token = `${crypto.randomUUID()}-${Date.now()}`;
  const nowMs = Date.now();
  const expiresAt = nowMs + 24 * 60 * 60 * 1000;

  // Fire-and-forget cleanup of expired tokens without blocking login
  void db.delete(sessionTokens).where(lt(sessionTokens.expiresAt, nowMs)).catch(() => {});

  await db.insert(sessionTokens).values({
    token,
    userId: user.id,
    role: user.role,
    expiresAt,
  });

  sessionCache.set(token, {
    user,
    expiresAt,
    cacheUntil: nowMs + 30_000,
  });

  return token;
}

export async function hapusSesiServer(token: string | null | undefined): Promise<void> {
  const t = String(token || "").trim();
  if (!t) return;
  sessionCache.delete(t);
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

  const nowMs = Date.now();
  const cached = sessionCache.get(cleanToken);
  if (cached && cached.cacheUntil > nowMs && cached.expiresAt > nowMs) {
    if (claimedUserId && String(claimedUserId).trim() !== cached.user.id) {
      return {
        valid: false,
        authExpired: false,
        message: "Identitas pengguna tidak sesuai dengan sesi autentikasi server!",
      };
    }
    if (wajibAdmin && cached.user.role !== "Admin") {
      return {
        valid: false,
        authExpired: false,
        message: "Akses ditolak! Fitur ini hanya diizinkan untuk Admin / Pengawas.",
      };
    }
    return { valid: true, user: cached.user };
  }

  // Single JOIN query instead of 4 sequential queries
  const db = getDb();
  const joined = await db
    .select({
      expiresAt: sessionTokens.expiresAt,
      id: dataKaryawan.id,
      nama: dataKaryawan.nama,
      divisi: dataKaryawan.divisi,
      jabatan: dataKaryawan.jabatan,
      noWhatsapp: dataKaryawan.noWhatsapp,
      role: dataKaryawan.role,
      status: dataKaryawan.status,
    })
    .from(sessionTokens)
    .innerJoin(dataKaryawan, eq(sessionTokens.userId, dataKaryawan.id))
    .where(eq(sessionTokens.token, cleanToken))
    .limit(1);

  const row = joined[0];
  if (!row || row.expiresAt < nowMs) {
    sessionCache.delete(cleanToken);
    if (row) {
      void db.delete(sessionTokens).where(eq(sessionTokens.token, cleanToken)).catch(() => {});
    }
    return {
      valid: false,
      authExpired: true,
      message: "Sesi login Anda telah berakhir. Silakan login kembali.",
    };
  }

  if (claimedUserId && String(claimedUserId).trim() !== row.id) {
    return {
      valid: false,
      authExpired: false,
      message: "Identitas pengguna tidak sesuai dengan sesi autentikasi server!",
    };
  }

  if (!isStatusAktif(row.status)) {
    sessionCache.delete(cleanToken);
    return {
      valid: false,
      authExpired: true,
      message: "Akun Anda dinonaktifkan oleh Admin. Akses ditolak.",
    };
  }

  const realRole: "Admin" | "Karyawan" =
    String(row.role || "").trim().toLowerCase() === "admin" ? "Admin" : "Karyawan";

  const user: AuthenticatedUser = {
    id: row.id,
    nama: row.nama,
    divisi: row.divisi,
    jabatan: row.jabatan,
    noWhatsApp: row.noWhatsapp,
    role: realRole,
  };

  sessionCache.set(cleanToken, {
    user,
    expiresAt: row.expiresAt,
    cacheUntil: nowMs + 30_000,
  });

  if (wajibAdmin && realRole !== "Admin") {
    return {
      valid: false,
      authExpired: false,
      message: "Akses ditolak! Fitur ini hanya diizinkan untuk Admin / Pengawas.",
    };
  }

  return { valid: true, user };
}

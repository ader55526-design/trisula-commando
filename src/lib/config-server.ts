import { getDb, pengaturanSistem } from "@/db";
import { ensureDatabaseSeeded } from "@/db/seed";
import { parsePengaturanRows, type TrisulaConfig } from "./attendance";

let cachedConfig: { data: TrisulaConfig; expiresAt: number } | null = null;

export function invalidateConfigCache() {
  cachedConfig = null;
}

export async function getServerConfig(forceFresh = false): Promise<TrisulaConfig> {
  const now = Date.now();
  if (!forceFresh && cachedConfig && cachedConfig.expiresAt > now) {
    return cachedConfig.data;
  }

  const db = getDb();
  let rows = await db.select().from(pengaturanSistem);
  if (rows.length === 0) {
    await ensureDatabaseSeeded();
    rows = await db.select().from(pengaturanSistem);
  }

  const parsed = parsePengaturanRows(rows);
  cachedConfig = { data: parsed, expiresAt: now + 60_000 };
  return parsed;
}

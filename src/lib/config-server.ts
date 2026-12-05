import { getDb, pengaturanSistem } from "@/db";
import { ensureDatabaseSeeded } from "@/db/seed";
import { parsePengaturanRows, type TrisulaConfig } from "./attendance";

export async function getServerConfig(): Promise<TrisulaConfig> {
  await ensureDatabaseSeeded();
  const db = getDb();
  const rows = await db.select().from(pengaturanSistem);
  return parsePengaturanRows(rows);
}

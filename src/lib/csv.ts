export function parseCsvMatrix(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (!text.trim()) return [];

  // Auto-detect delimiter (comma vs semicolon on first header line)
  const firstNewline = text.indexOf("\n");
  const headerLine = firstNewline === -1 ? text : text.slice(0, firstNewline);
  const commaCount = (headerLine.match(/,/g) || []).length;
  const semiCount = (headerLine.match(/;/g) || []).length;
  const delimiter = semiCount > commaCount ? ";" : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      if (row.some((c) => c.trim() !== "")) {
        rows.push(row);
      }
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell);
  if (row.some((c) => c.trim() !== "")) {
    rows.push(row);
  }

  return rows;
}

export function normalizeHeaderKey(header: string): string {
  return String(header || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function csvRowsToObjects(rawText: string): Array<Record<string, string>> {
  const matrix = parseCsvMatrix(rawText);
  if (matrix.length < 2) return [];
  const headers = matrix[0].map(normalizeHeaderKey);
  const items: Array<Record<string, string>> = [];

  for (let r = 1; r < matrix.length; r++) {
    const vals = matrix[r];
    if (!vals.some((v) => v.trim() !== "")) continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      const k = headers[c];
      if (k) obj[k] = (vals[c] ?? "").trim();
    }
    items.push(obj);
  }
  return items;
}

export function pickField(row: Record<string, string>, aliases: string[], fallback = ""): string {
  for (const a of aliases) {
    const key = normalizeHeaderKey(a);
    if (row[key] !== undefined && row[key] !== "") {
      return row[key];
    }
  }
  return fallback;
}

const PDF_DATA_URL = /^data:application\/pdf;base64,/;
const MAX_PAGES = 30;

export const isPdfDataUrl = (file: unknown): file is string =>
  typeof file === "string" && PDF_DATA_URL.test(file);

const decode = (dataUrl: string) =>
  Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(",") + 1)), (c) =>
    c.charCodeAt(0)
  );

// tablextract joins these with path.sep, and pdfjs rejects a trailing "\" on Windows.
async function pdfjsAssetUrls() {
  const { createRequire } = await import("node:module");
  const pkg = createRequire(import.meta.url).resolve("pdfjs-dist/package.json");
  const root = pkg.replaceAll("\\", "/").replace(/package\.json$/, "");
  return {
    cMapUrl: `${root}cmaps/`,
    standardFontDataUrl: `${root}standard_fonts/`,
  };
}

/**
 * Data tables from text PDFs as compact JSON, or null when there are none (scans, images,
 * prose) or extraction fails, so the caller falls back to the vision model.
 */
export async function pdfTablesAsJson(
  files: (string | ArrayBuffer)[]
): Promise<string | null> {
  if (files.length === 0 || !files.every(isPdfDataUrl)) return null;
  try {
    // tablextract reads its model and the pdfjs worker from node_modules at runtime.
    const { extractPdf } = await import("@context-dot-dev/tablextract/pdf");
    const assets = await pdfjsAssetUrls();
    const tables = [];
    for (const file of files) {
      for (const table of await extractPdf(decode(file), {
        maxPages: MAX_PAGES,
        ...assets,
      })) {
        if (table.kind !== "data" || table.records.length === 0) continue;
        tables.push({
          page: table.page,
          caption: table.caption,
          notes: table.notes,
          rows: table.records.map((record) =>
            record.path.length > 0
              ? { section: record.path.join(" > "), ...record.cells }
              : record.cells
          ),
        });
      }
    }
    return tables.length > 0 ? JSON.stringify(tables) : null;
  } catch (error) {
    console.warn("[parsing] tablextract failed, using vision", error);
    return null;
  }
}

import { z } from "zod";

// Ported from apps/server http-hostel.ts. A regex reader instead of node-html-parser keeps this
// runtime-neutral; the page is a plain server-rendered table.

type SiteFunctionary = {
  name: string;
  email: string;
  role: string;
  phoneNumber: string;
};

export type SiteHostel = {
  name: string;
  slug: string;
  gender: "male" | "female" | "guest_hostel";
  warden: { name: string; email: string; phoneNumber: string };
  administrators: SiteFunctionary[];
};

const HOSTELS_PAGE_URL = "https://nith.ac.in/hostel-management";
const SATPURA = "satpura-&-aravali-girls-hostel";

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decode(text: string) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n =
        code[1] === "x" || code[1] === "X"
          ? Number.parseInt(code.slice(2), 16)
          : Number.parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

// Repeat until stable: one pass leaves a tag behind for input like "<scr<script>ipt>".
function stripTags(html: string) {
  let out = html;
  let previous: string;
  do {
    previous = out;
    out = out.replace(/<[^>]*>/g, "");
  } while (out !== previous);
  return out;
}

const textOf = (html: string) => decode(stripTags(html));

type Row = { classes: string[]; cells: string[] };

function rowsOf(table: string): Row[] {
  return [...table.matchAll(/<tr\b([^>]*)>([\s\S]*?)<\/tr>/gi)].map(
    ([, attrs, body]) => ({
      classes: (/\bclass\s*=\s*["']([^"']*)["']/i.exec(attrs)?.[1] ?? "")
        .split(/\s+/)
        .filter(Boolean),
      cells: [...body.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(([, c]) =>
        textOf(c)
      ),
    })
  );
}

const isEmail = (value: string | undefined) =>
  z.string().email().safeParse(value).success;

function hostelsFromTable(table: string): SiteHostel[] {
  const hostels: SiteHostel[] = [];
  let current: SiteHostel | null = null;

  for (const row of rowsOf(table)) {
    if (row.classes.includes("thcolor")) continue;
    if (row.classes.includes("info")) {
      const name = row.cells[0]?.trim();
      if (!name) continue;
      if (current) hostels.push(current);
      const lower = name.toLowerCase();
      current = {
        name,
        gender: lower.includes("boy")
          ? "male"
          : lower.includes("girl")
            ? "female"
            : "guest_hostel",
        slug: lower.replace(/\s+/g, "-"),
        warden: { name: "", email: "", phoneNumber: "" },
        administrators: [],
      };
      continue;
    }
    if (!current || row.cells.length < 4) continue;
    const name = row.cells[1]?.trim() ?? "";
    const role = (row.cells[2]?.trim().toLowerCase() ?? "")
      .split(" ")
      .join("_");
    const email = row.cells[4]?.trim() ?? "";
    const phoneNumber = row.cells[3]?.trim() ?? "";
    // Satpura lists two addresses in one cell: assistant warden first, warden second.
    const satpura = current.slug === SATPURA;

    if (role === "warden") {
      current.warden = {
        name,
        email: satpura ? (email.split("\n")[1] ?? email) : email,
        phoneNumber,
      };
    } else if (
      name &&
      role &&
      isEmail(satpura ? email.split("\n")[0] : email)
    ) {
      current.administrators.push({
        name,
        role,
        email: satpura ? email.split("\n")[0] : email,
        phoneNumber,
      });
    } else {
      console.warn("Skipping invalid administrator row:", {
        name,
        email,
        role,
      });
    }
  }
  if (current) hostels.push(current);
  return hostels;
}

/** Hostels and their staff as listed on the college's hostel management page. */
export async function fetchHostelsFromSite(): Promise<
  { ok: true; hostels: SiteHostel[] } | { ok: false; message: string }
> {
  try {
    const response = await fetch(HOSTELS_PAGE_URL, { cache: "no-store" });
    if (!response.ok) {
      return { ok: false, message: "Failed to fetch functionary list" };
    }
    const html = await response.text();
    const start = html.search(/\bid\s*=\s*["']content["']/i);
    if (start === -1) {
      return { ok: false, message: "Invalid page structure: Missing #content" };
    }
    const tables = html.slice(start).match(/<table\b[\s\S]*?<\/table>/gi) ?? [];
    if (tables.length < 2) {
      return {
        ok: false,
        message: "Invalid page structure: Expected at least 2 tables",
      };
    }
    return { ok: true, hostels: hostelsFromTable(tables[1]) };
  } catch (error) {
    console.error("Error fetching hostel data:", error);
    return { ok: false, message: "Failed to fetch functionary list" };
  }
}

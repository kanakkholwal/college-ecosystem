import { createFileRoute } from "@tanstack/react-router";
import { eq } from "drizzle-orm";
import { db } from "~/db/connect";
import { outpasses } from "~/db/schema";
import { authorizeHostelManager } from "~/lib/hostel-access";
import { findOutpasses } from "~/lib/hostel-db";
import type { OutPassType } from "~/types/hostel";

const toInt = (value: string | null, fallback: number) =>
  Number.parseInt(value ?? "", 10) || fallback;

async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const slug = searchParams.get("slug");
  if (!slug) {
    return Response.json(
      { message: "No hostel slug provided" },
      { status: 400 }
    );
  }

  const access = await authorizeHostelManager(slug);
  if (!access.ok) {
    return Response.json({ message: access.error }, { status: access.status });
  }

  try {
    const page = Math.max(1, toInt(searchParams.get("page"), 1));
    const limit = Math.min(
      100,
      Math.max(1, toInt(searchParams.get("limit"), 10))
    );
    const hostelId = access.hostel._id;

    const mine = eq(outpasses.hostelId, hostelId);
    const [rows, totalCount] = await Promise.all([
      findOutpasses(mine, { limit, offset: (page - 1) * limit }),
      db.$count(outpasses, mine),
    ]);

    const groupedOutPasses: Record<string, OutPassType[]> = {};
    for (const outPass of rows) {
      groupedOutPasses[outPass.status] ??= [];
      groupedOutPasses[outPass.status].push(outPass);
    }

    return Response.json(
      {
        totalPages: Math.ceil(totalCount / limit),
        currentPage: page,
        totalCount,
        groupedOutPasses,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Error fetching outpass list:", error);
    return Response.json(
      { message: "An error occurred while fetching data" },
      { status: 500 }
    );
  }
}

export const Route = createFileRoute("/api/outpass/list")({
  server: {
    handlers: {
      GET: ({ request }) => GET(request),
    },
  },
});

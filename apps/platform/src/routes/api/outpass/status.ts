import { createFileRoute } from "@tanstack/react-router";
import {
  getOutPassById,
  getOutPassHistoryByRollNo,
} from "~/actions/hostel.outpass";
import { isValidRollNumber } from "~/constants/core.departments";
import { isObjectIdString } from "~/constants/hostel_n_outpass";
import { authorizeGate } from "~/lib/hostel-access";

const noStore = { "Cache-Control": "no-store" };

async function GET(request: Request) {
  const identifier = new URL(request.url).searchParams
    .get("identifier")
    ?.trim();
  if (!identifier) {
    return Response.json(
      { identifier: "unknown", message: "No identifier provided" },
      { status: 400 }
    );
  }
  const isRollNo = isValidRollNumber(identifier);
  if (!isRollNo && !isObjectIdString(identifier)) {
    return Response.json(
      {
        identifier: "unknown",
        message: "Enter a roll number or scan an outpass barcode",
      },
      { status: 400 }
    );
  }

  const access = await authorizeGate();
  if (!access.ok) {
    return Response.json(
      { identifier: "unknown", message: access.error },
      { status: access.status }
    );
  }

  const lookupFailed = (message: string) =>
    Response.json({ identifier: "unknown", message }, { status: 500 });

  if (isRollNo) {
    const history = await getOutPassHistoryByRollNo(identifier);
    if (!history.ok) return lookupFailed(history.error);
    return Response.json(
      { identifier: "rollNo", history: history.data },
      { status: 200, headers: noStore }
    );
  }
  const outpass = await getOutPassById(identifier);
  if (!outpass.ok) return lookupFailed(outpass.error);
  return Response.json(
    { identifier: "id", outpass: outpass.data },
    { status: 200, headers: noStore }
  );
}

export const Route = createFileRoute("/api/outpass/status")({
  server: {
    handlers: {
      GET: ({ request }) => GET(request),
    },
  },
});

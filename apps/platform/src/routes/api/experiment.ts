import { createFileRoute } from "@tanstack/react-router";

async function GET(_request: Request) {
  try {
    return Response.json(
      {
        result: "success",
        message: "Ranks assigned successfully.",
        data: [],
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    if (error instanceof Error) {
      console.error(error.message);
      return Response.json(
        {
          result: "fail",
          message: error.message,
        },
        {
          status: 500,
        }
      );
    }
    return Response.json(
      {
        result: "fail",
        message: "Internal Server Error",
      },
      {
        status: 500,
      }
    );
  }
}

export const Route = createFileRoute("/api/experiment")({
  server: {
    handlers: {
      GET: ({ request }) => GET(request),
    },
  },
});

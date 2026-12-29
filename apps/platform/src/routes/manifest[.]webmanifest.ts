import { createFileRoute } from "@tanstack/react-router";
import { appConfig, orgConfig } from "~/project.config";

function manifest() {
  return {
    id: "college-platform",
    name: appConfig.name,
    short_name: orgConfig.shortName,
    description: appConfig.description,
    // "any" for install prompts and splash screens, "maskable" for adaptive launcher icons.
    icons: [192, 512].flatMap((size) =>
      (["any", "maskable"] as const).map((purpose) => ({
        src: `/favicon/web-app-manifest-${size}x${size}.png`,
        sizes: `${size}x${size}`,
        type: "image/png",
        purpose,
      }))
    ),
    shortcuts: [
      { name: "Results", url: "/results" },
      { name: "Notice board", url: "/notice-board" },
      { name: "Spaces", url: "/spaces" },
      { name: "Free classrooms", url: "/classroom-availability" },
    ].map((s) => ({
      ...s,
      icons: [
        { src: "/favicon/web-app-manifest-192x192.png", sizes: "192x192" },
      ],
    })),
    theme_color: "#0d9488",
    background_color: "#0d9488",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
  };
}

export const Route = createFileRoute("/manifest.webmanifest")({
  server: {
    handlers: {
      GET: () =>
        Response.json(manifest(), {
          headers: { "Content-Type": "application/manifest+json" },
        }),
    },
  },
});

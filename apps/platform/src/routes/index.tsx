import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  return (
    <main className="grid min-h-svh place-items-center p-6">
      <div className="max-w-md space-y-3 text-center">
        <h1 className="text-2xl font-semibold">College Ecosystem</h1>
        <p className="text-muted-foreground">
          TanStack Start scaffold. Routes land here in Phase 4.
        </p>
      </div>
    </main>
  );
}

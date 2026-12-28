"use client";

import type { ErrorComponentProps } from "@tanstack/react-router";
import { useEffect } from "react";
import { ProblemState } from "./problem-state";

export default function ErrorBoundary({ error, reset }: ErrorComponentProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <ProblemState variant="error" error={error} reset={reset} />;
}

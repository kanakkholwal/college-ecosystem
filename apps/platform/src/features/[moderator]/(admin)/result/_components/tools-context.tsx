"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { toast } from "@/components/ui/toast";

export const MAIL_FIELD_ID = "mail-targets";

export const RESULT_KEYS = {
  overview: ["result/overview"],
  flagged: ["result/flagged"],
} as const;

type LookupRequest = { rollNo: string; key: number };

type ResultTools = {
  mailInput: string;
  setMailInput: (value: string) => void;
  mailTo: (rollNo: string) => void;
  lookupRequest: LookupRequest | null;
  lookUp: (rollNo: string) => void;
  reloadCounts: () => void;
};

const ResultToolsContext = createContext<ResultTools | null>(null);

/** Lets a record's `...` menu hand its roll number to the lookup or the mailer elsewhere on the page. */
export function ResultToolsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const [mailInput, setMailInput] = useState("");
  const [lookupRequest, setLookupRequest] = useState<LookupRequest | null>(
    null
  );

  const mailTo = useCallback((rollNo: string) => {
    setMailInput((prev) => {
      const tokens = prev.split(/[\s,;]+/).filter(Boolean);
      if (tokens.includes(rollNo)) return prev;
      return tokens.length ? `${prev.trim()}, ${rollNo}` : rollNo;
    });
    toast.info(`${rollNo} added to the result email`);
    requestAnimationFrame(() => {
      const field = document.getElementById(MAIL_FIELD_ID);
      field?.scrollIntoView({ behavior: "smooth", block: "center" });
      field?.focus({ preventScroll: true });
    });
  }, []);

  const lookUp = useCallback((rollNo: string) => {
    setLookupRequest({ rollNo, key: Date.now() });
  }, []);

  // router.refresh() only re-runs route loaders; this page reads through React Query.
  const reloadCounts = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: RESULT_KEYS.overview });
    void queryClient.invalidateQueries({ queryKey: RESULT_KEYS.flagged });
  }, [queryClient]);

  const value = useMemo(
    () => ({
      mailInput,
      setMailInput,
      mailTo,
      lookupRequest,
      lookUp,
      reloadCounts,
    }),
    [mailInput, mailTo, lookupRequest, lookUp, reloadCounts]
  );

  return (
    <ResultToolsContext.Provider value={value}>
      {children}
    </ResultToolsContext.Provider>
  );
}

export function useResultTools() {
  const ctx = useContext(ResultToolsContext);
  if (!ctx) throw new Error("useResultTools needs a ResultToolsProvider");
  return ctx;
}

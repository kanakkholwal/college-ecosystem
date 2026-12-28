"use client";

import { useEffect } from "react";
import { useCookieWithUtils } from "@/hooks/use-cookie";

export function HostelCookieSetter({ hostelSlug }: { hostelSlug: string }) {
  const { value, setCookie } = useCookieWithUtils("hostel:slug");

  useEffect(() => {
    if (value !== hostelSlug) {
      setCookie(hostelSlug);
    }
  }, [value, hostelSlug, setCookie]);

  return null;
}

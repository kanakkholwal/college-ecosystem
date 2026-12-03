import { getCookies, getRequest } from "@tanstack/react-start/server";

/** Headers of the request being handled. */
export function requestHeaders(): Headers {
  return getRequest().headers;
}

/** Cookies of the request being handled. */
export function requestCookies(): Record<string, string> {
  return getCookies();
}

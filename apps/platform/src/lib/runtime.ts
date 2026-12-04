/** True inside Cloudflare Workers, where sockets cannot outlive the request that opened them. */
export const onWorkers =
  typeof navigator !== "undefined" &&
  navigator.userAgent === "Cloudflare-Workers";

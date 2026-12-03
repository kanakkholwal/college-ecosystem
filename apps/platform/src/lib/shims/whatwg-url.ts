// Workers ship a spec-compliant URL; the npm polyfill pulls `punycode/`, which the dev module runner cannot load.
export const URL = globalThis.URL;
export const URLSearchParams = globalThis.URLSearchParams;

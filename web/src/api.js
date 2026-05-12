/**
 * API base URL resolution:
 * 1) VITE_API_URL in web/.env (e.g. http://127.0.0.1:4000 or /api) always wins.
 * 2) Browser on localhost / 127.0.0.1 → direct http://127.0.0.1:4000
 *    (fixes vite preview & cases where import.meta.env.DEV is false but UI is still local).
 * 3) import.meta.env.DEV → direct API (Vite dev server).
 * 4) Else → same-origin /api (production behind nginx, etc.)
 */
function getApiBase() {
  const explicit = import.meta.env.VITE_API_URL;
  if (explicit != null && String(explicit).trim() !== "") {
    return String(explicit).replace(/\/$/, "");
  }

  if (typeof window !== "undefined") {
    const h = window.location.hostname;
    if (
      h === "localhost" ||
      h === "127.0.0.1" ||
      h === "::1" ||
      h === "[::1]"
    ) {
      return "http://127.0.0.1:4000";
    }
  }

  if (import.meta.env.DEV) {
    return "http://127.0.0.1:4000";
  }

  return "/api";
}

export function apiUrl(path) {
  const base = getApiBase();
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${base}${p}`;
}

export async function apiFetch(path, options = {}) {
  const token = sessionStorage.getItem("token");
  const headers = { ...options.headers };
  if (!headers["Content-Type"] && options.body && typeof options.body === "string") {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const url = apiUrl(path);
  const res = await fetch(url, { ...options, headers });
  return res;
}

/**
 * Reads response as text and parses JSON safely (avoids empty-body JSON errors).
 */
export async function parseResponseJson(response) {
  const text = await response.text();
  const ct = response.headers.get("content-type") || "";
  const finalUrl = response.url || "";

  if (!text.trim()) {
    if (response.status === 502 || response.status === 503 || response.status === 504) {
      return {
        message: `API unreachable (HTTP ${response.status}). ${finalUrl ? `URL: ${finalUrl}` : ""} Start: cd api && npm start`
      };
    }
    return {
      message: `Empty response (HTTP ${response.status}). ${finalUrl ? `URL: ${finalUrl}` : ""}`
    };
  }

  try {
    return JSON.parse(text);
  } catch {
    const looksHtml = /^\s*</.test(text);
    const snippet = text.replace(/\s+/g, " ").slice(0, 120);
    const hint = looksHtml
      ? `HTTP ${response.status}, ${ct}. Snippet: ${snippet}. If this contains "Cannot POST", Express had no matching POST route (404). Request URL: ${finalUrl || "unknown"}. Otherwise check DevTools Network → Response.`
      : `Non-JSON (HTTP ${response.status}, ${ct}). URL: ${finalUrl}. Preview: ${snippet}`;

    return {
      message: `Response was not JSON. ${hint}`
    };
  }
}

import { auth } from "@/lib/firebase";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export type BackendWakeState = "waking" | "ready" | "unavailable";

let backendState: BackendWakeState = "waking";
let wakePromise: Promise<boolean> | null = null;
const listeners = new Set<(state: BackendWakeState) => void>();

function notifyListeners(next: BackendWakeState) {
  backendState = next;
  listeners.forEach((cb) => cb(next));
}

export function subscribeBackendStatus(
  cb: (state: BackendWakeState) => void
): () => void {
  listeners.add(cb);
  cb(backendState);
  return () => {
    listeners.delete(cb);
  };
}

export function getBackendStatus(): BackendWakeState {
  return backendState;
}

async function pingHealthOnce(timeoutMs = 8000): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_URL}/api/health`, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return false;
    const data = await res.json().catch(() => null);
    return data?.status === "ok";
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Deduplicated background wake-up for Render's free-tier cold start.
 * Polls /api/health every 4s up to maxWaitMs (default 120s) and stops once ready.
 */
export function ensureBackendReady(
  maxWaitMs = 120_000,
  forceRetry = false
): Promise<boolean> {
  if (backendState === "ready" && !forceRetry) {
    return Promise.resolve(true);
  }
  if (wakePromise) {
    return wakePromise;
  }

  notifyListeners("waking");
  wakePromise = (async () => {
    const deadline = Date.now() + maxWaitMs;
    while (Date.now() < deadline) {
      const ok = await pingHealthOnce(8000);
      if (ok) {
        notifyListeners("ready");
        return true;
      }
      if (Date.now() + 4000 >= deadline) break;
      await new Promise((r) => setTimeout(r, 4000));
    }
    notifyListeners("unavailable");
    return false;
  })().finally(() => {
    wakePromise = null;
  });

  return wakePromise;
}

/**
 * Wrapper around fetch() that attaches the signed-in Firebase user's ID token
 * and gracefully handles Render cold-start 502/503/network wake-up retries.
 */
export async function authFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const buildHeaders = async () => {
    const headers = new Headers(init.headers ?? {});
    try {
      if (typeof auth.authStateReady === "function") {
        await auth.authStateReady();
      }
      const currentUser = auth.currentUser;
      if (currentUser) {
        const token = await currentUser.getIdToken();
        if (token) {
          headers.set("Authorization", `Bearer ${token}`);
        }
      }
    } catch {
      // If Firebase auth is unavailable, proceed without token so backend enforces 401 cleanly.
    }
    return headers;
  };

  const execute = async () => {
    const headers = await buildHeaders();
    return fetch(input, { ...init, headers });
  };

  try {
    const res = await execute();
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      const ready = await ensureBackendReady(75_000, true);
      if (ready) {
        return await execute();
      }
    }
    if (res.ok && backendState !== "ready") {
      notifyListeners("ready");
    }
    return res;
  } catch (err) {
    const ready = await ensureBackendReady(75_000, true);
    if (ready) {
      return await execute();
    }
    throw err;
  }
}

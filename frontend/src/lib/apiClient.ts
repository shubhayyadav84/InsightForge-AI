import { auth } from "@/lib/firebase";

/**
 * Wrapper around fetch() that attaches the signed-in Firebase user's ID token
 * in the Authorization: Bearer header for authenticated backend API calls.
 */
export async function authFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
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

  return fetch(input, {
    ...init,
    headers,
  });
}

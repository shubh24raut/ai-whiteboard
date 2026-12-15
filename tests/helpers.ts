import { NextRequest } from "next/server";
import { vi } from "vitest";

/** Who Clerk says is signed in. */
export const session = {
  person: null as ReturnType<typeof person> | null,
  deleteUser: vi.fn(),
};

export function person(id: string, email: string, status = "verified") {
  return {
    id,
    fullName: id,
    primaryEmailAddressId: "e1",
    emailAddresses: [
      { id: "e1", emailAddress: email, verification: { status } },
    ],
  };
}

export function signIn(id: string, email = `${id}@example.com`) {
  session.person = person(id, email);
}

export function signOut() {
  session.person = null;
}

type Handler = (req: NextRequest) => Promise<Response>;

/** Calls a route handler: query for GET/DELETE, JSON body otherwise. */
export async function call(
  handler: Handler,
  method: "GET" | "DELETE" | "POST" | "PATCH",
  data: Record<string, unknown> = {},
) {
  const url = new URL("http://test.local/");
  const inQuery = method === "GET" || method === "DELETE";
  if (inQuery) {
    for (const [k, v] of Object.entries(data)) {
      url.searchParams.set(k, String(v));
    }
  }
  const res = await handler(
    new NextRequest(url, {
      method,
      body: inQuery ? undefined : JSON.stringify(data),
    }),
  );
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { status: res.status, body };
}

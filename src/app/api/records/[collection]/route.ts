import { POCKETBASE_URL } from "@/lib/pocketbase/config";
import { getServerAuth } from "@/lib/pocketbase/server";

/**
 * Read-only list queries for the browser (search, sidebar, version numbers).
 *
 * Runs with the visitor's own token, so PocketBase's access rules decide what
 * they can see, exactly as if the browser had asked PocketBase itself.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ collection: string }> },
) {
  const { collection } = await params;
  if (!/^[a-z][a-z_]*$/.test(collection)) {
    return Response.json({ message: "Unknown collection." }, { status: 404 });
  }

  const auth = await getServerAuth();
  if (!auth) return Response.json({ message: "Not logged in" }, { status: 401 });

  try {
    const response = await fetch(
      `${POCKETBASE_URL}/api/collections/${collection}/records${new URL(request.url).search}`,
      {
        headers: { Authorization: `Bearer ${auth.token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      },
    );

    return new Response(response.body, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("Content-Type") ?? "application/json",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return Response.json({ message: "The database didn't answer." }, { status: 502 });
  }
}

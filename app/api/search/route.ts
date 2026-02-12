import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { rateLimit } from "@/lib/security/rate-limiter";

/**
 * GET /api/search?q=searchTerm
 * Global search across policies and customers.
 * Requires Bearer token auth.
 * Returns results with relevance scoring (exact > partial).
 */
export async function GET(request: NextRequest) {
  // Rate limit: 30 searches per minute per IP
  const limited = rateLimit(request, { maxRequests: 30, windowMs: 60_000 });
  if (limited) return limited;

  try {
    // --- Bearer token auth ---
    const authHeader = request.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Missing or invalid Authorization header" },
        { status: 401 }
      );
    }

    const idToken = authHeader.split("Bearer ")[1];
    const adminAuth = getAdminAuth();

    let decodedToken;
    try {
      decodedToken = await adminAuth.verifyIdToken(idToken);
    } catch {
      return NextResponse.json(
        { error: "Invalid or expired token" },
        { status: 401 }
      );
    }

    // --- Parse query ---
    const q = request.nextUrl.searchParams.get("q")?.trim().toLowerCase();
    const limitParam = request.nextUrl.searchParams.get("limit");
    const maxResults = Math.min(parseInt(limitParam || "10", 10) || 10, 50);

    if (!q || q.length < 2) {
      return NextResponse.json(
        { error: "Query parameter 'q' must be at least 2 characters" },
        { status: 400 }
      );
    }

    const adminDb = getAdminDb();

    // --- Search customers & policies in parallel ---
    const [customersSnap, policiesSnap] = await Promise.all([
      adminDb.collection("customers").get(),
      adminDb.collection("policies").get(),
    ]);

    interface SearchResult {
      id: string;
      type: "customer" | "policy";
      title: string;
      subtitle: string;
      href: string;
      score: number;
    }

    const results: SearchResult[] = [];

    // --- Relevance scoring helper ---
    function score(value: string | undefined | null, query: string): number {
      if (!value) return 0;
      const v = value.toLowerCase();
      if (v === query) return 100; // exact match
      if (v.startsWith(query)) return 75; // starts with
      if (v.includes(query)) return 50; // partial match
      return 0;
    }

    // --- Search customers: name, email, phone, uid ---
    for (const doc of customersSnap.docs) {
      const c = doc.data();
      const scores = [
        score(c.name, q),
        score(c.email, q),
        score(c.phone, q),
        score(c.uid, q),
      ];
      const maxScore = Math.max(...scores);
      if (maxScore > 0) {
        results.push({
          id: doc.id,
          type: "customer",
          title: c.name || "Unknown",
          subtitle: [c.uid, c.phone, c.email].filter(Boolean).join(" · "),
          href: `/dashboard/customers/${doc.id}`,
          score: maxScore,
        });
      }
    }

    // --- Search policies: policy_number, policy_type, insurer_name, customer_name ---
    for (const doc of policiesSnap.docs) {
      const p = doc.data();
      const scores = [
        score(p.policy_number, q),
        score(p.policy_type, q),
        score(p.insurer_name, q),
        score(p.customer_name, q),
      ];
      const maxScore = Math.max(...scores);
      if (maxScore > 0) {
        results.push({
          id: doc.id,
          type: "policy",
          title: p.policy_number || "Unknown",
          subtitle: [p.customer_name, p.policy_type, p.insurer_name]
            .filter(Boolean)
            .join(" · "),
          href: `/dashboard/policies/${doc.id}`,
          score: maxScore,
        });
      }
    }

    // Sort by relevance score (desc), then alphabetically
    results.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.title.localeCompare(b.title);
    });

    // Limit results
    const limited_results = results.slice(0, maxResults);

    return NextResponse.json({
      query: q,
      total: results.length,
      results: limited_results,
      userId: decodedToken.uid,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Search failed";
    console.error("Search API error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

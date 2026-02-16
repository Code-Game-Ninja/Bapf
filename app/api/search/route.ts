import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { rateLimit } from "@/lib/security/rate-limiter";
import { logRequest } from "@/lib/utils/logger";

/**
 * GET /api/search?q=searchTerm&limit=10
 * Global search across policies and customers.
 * Requires Bearer token auth.
 * Returns results with relevance scoring (exact > prefix > partial).
 *
 * Optimized: Uses Firestore prefix queries (>= / <) on indexed fields
 * with select() to only fetch needed fields. Falls back to broader
 * search if prefix queries return insufficient results.
 */

/** Max docs to scan per collection to prevent DoS */
const MAX_SCAN_PER_COLLECTION = 200;

/** Fields needed from each collection (minimizes data transfer) */
const CUSTOMER_FIELDS = ["name", "email", "phone", "uid", "created_by"] as const;
const POLICY_FIELDS = ["policy_number", "policy_type", "insurer_name", "customer_name", "assigned_to"] as const;

interface SearchResult {
  id: string;
  type: "customer" | "policy";
  title: string;
  subtitle: string;
  href: string;
  score: number;
}

/** Relevance scoring: exact=100, prefix=75, partial=50 */
function score(value: string | undefined | null, query: string): number {
  if (!value) return 0;
  const v = value.toLowerCase();
  if (v === query) return 100;
  if (v.startsWith(query)) return 75;
  if (v.includes(query)) return 50;
  return 0;
}

/**
 * Create a Firestore prefix upper bound.
 * E.g., "abc" → "abd" for >= / < range queries.
 */
function prefixUpperBound(prefix: string): string {
  if (!prefix) return "\uffff";
  const lastChar = prefix.charCodeAt(prefix.length - 1);
  return prefix.slice(0, -1) + String.fromCharCode(lastChar + 1);
}

export async function GET(request: NextRequest) {
  const { end: logEnd } = logRequest(request);

  // Rate limit: 30 searches per minute per IP
  const limited = rateLimit(request, { maxRequests: 30, windowMs: 60_000 });
  if (limited) { logEnd(429); return limited; }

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

    // --- Role-based scoping ---
    // Employees: only see policies assigned to them and customers they created
    // Admin/Manager: see everything
    const userRole = decodedToken.role as string | undefined;
    const isEmployee = userRole === "employee";
    const uid = decodedToken.uid;

    const adminDb = getAdminDb();
    const results: SearchResult[] = [];
    const upperBound = prefixUpperBound(q);

    // --- Prefix queries on indexed fields (fast, uses indexes) ---
    // Run all prefix queries in parallel for speed
    const [
      customersByName,
      customersByUid,
      policiesByNumber,
      policiesByType,
    ] = await Promise.all([
      adminDb.collection("customers")
        .where("name_lower", ">=", q)
        .where("name_lower", "<", upperBound)
        .select(...CUSTOMER_FIELDS)
        .limit(MAX_SCAN_PER_COLLECTION)
        .get()
        .catch(() => null),
      adminDb.collection("customers")
        .where("uid", ">=", q.toUpperCase())
        .where("uid", "<", prefixUpperBound(q.toUpperCase()))
        .select(...CUSTOMER_FIELDS)
        .limit(MAX_SCAN_PER_COLLECTION)
        .get()
        .catch(() => null),
      adminDb.collection("policies")
        .where("policy_number_lower", ">=", q)
        .where("policy_number_lower", "<", upperBound)
        .select(...POLICY_FIELDS)
        .limit(MAX_SCAN_PER_COLLECTION)
        .get()
        .catch(() => null),
      adminDb.collection("policies")
        .where("policy_type_lower", ">=", q)
        .where("policy_type_lower", "<", upperBound)
        .select(...POLICY_FIELDS)
        .limit(MAX_SCAN_PER_COLLECTION)
        .get()
        .catch(() => null),
    ]);

    // Track seen doc IDs to avoid duplicates from multiple queries
    const seenIds = new Set<string>();

    // Process prefix query results
    const prefixSnaps = [
      { snap: customersByName, type: "customer" as const },
      { snap: customersByUid, type: "customer" as const },
      { snap: policiesByNumber, type: "policy" as const },
      { snap: policiesByType, type: "policy" as const },
    ];

    for (const { snap, type } of prefixSnaps) {
      if (!snap) continue;
      for (const doc of snap.docs) {
        if (seenIds.has(doc.id)) continue;
        seenIds.add(doc.id);

        const d = doc.data();
        if (type === "customer") {
          // Employees only see customers they created
          if (isEmployee && d.created_by !== uid) continue;
          const maxScore = Math.max(
            score(d.name, q), score(d.email, q),
            score(d.phone, q), score(d.uid, q)
          );
          if (maxScore > 0) {
            results.push({
              id: doc.id, type: "customer",
              title: d.name || "Unknown",
              subtitle: [d.uid, d.phone, d.email].filter(Boolean).join(" · "),
              href: `/dashboard/customers/${doc.id}`,
              score: maxScore,
            });
          }
        } else {
          // Employees only see policies assigned to them
          if (isEmployee && d.assigned_to !== uid) continue;
          const maxScore = Math.max(
            score(d.policy_number, q), score(d.policy_type, q),
            score(d.insurer_name, q), score(d.customer_name, q)
          );
          if (maxScore > 0) {
            results.push({
              id: doc.id, type: "policy",
              title: d.policy_number || "Unknown",
              subtitle: [d.customer_name, d.policy_type, d.insurer_name].filter(Boolean).join(" · "),
              href: `/dashboard/policies/${doc.id}`,
              score: maxScore,
            });
          }
        }
      }
    }

    // --- Fallback: if prefix queries returned few results, do a broader scan ---
    // This catches partial matches (e.g., email contains query, insurer_name contains query)
    if (results.length < maxResults) {
      const [customersSnap, policiesSnap] = await Promise.all([
        adminDb.collection("customers")
          .select(...CUSTOMER_FIELDS)
          .limit(MAX_SCAN_PER_COLLECTION)
          .get(),
        adminDb.collection("policies")
          .select(...POLICY_FIELDS)
          .limit(MAX_SCAN_PER_COLLECTION)
          .get(),
      ]);

      for (const doc of customersSnap.docs) {
        if (seenIds.has(doc.id)) continue;
        const c = doc.data();
        // Employees only see customers they created
        if (isEmployee && c.created_by !== uid) continue;
        const maxScore = Math.max(
          score(c.name, q), score(c.email, q),
          score(c.phone, q), score(c.uid, q)
        );
        if (maxScore > 0) {
          seenIds.add(doc.id);
          results.push({
            id: doc.id, type: "customer",
            title: c.name || "Unknown",
            subtitle: [c.uid, c.phone, c.email].filter(Boolean).join(" · "),
            href: `/dashboard/customers/${doc.id}`,
            score: maxScore,
          });
        }
      }

      for (const doc of policiesSnap.docs) {
        if (seenIds.has(doc.id)) continue;
        const p = doc.data();
        // Employees only see policies assigned to them
        if (isEmployee && p.assigned_to !== uid) continue;
        const maxScore = Math.max(
          score(p.policy_number, q), score(p.policy_type, q),
          score(p.insurer_name, q), score(p.customer_name, q)
        );
        if (maxScore > 0) {
          seenIds.add(doc.id);
          results.push({
            id: doc.id, type: "policy",
            title: p.policy_number || "Unknown",
            subtitle: [p.customer_name, p.policy_type, p.insurer_name].filter(Boolean).join(" · "),
            href: `/dashboard/policies/${doc.id}`,
            score: maxScore,
          });
        }
      }
    }

    // Sort by relevance score (desc), then alphabetically
    results.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.title.localeCompare(b.title);
    });

    // Limit results
    const limitedResults = results.slice(0, maxResults);

    logEnd(200, { resultCount: limitedResults.length });
    return NextResponse.json({
      query: q,
      total: results.length,
      results: limitedResults,
      userId: decodedToken.uid,
    });
  } catch (error: unknown) {
    logEnd(500, { error: error instanceof Error ? error.message : "unknown" });
    return NextResponse.json(
      { error: "An internal error occurred while searching" },
      { status: 500 }
    );
  }
}

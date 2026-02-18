import { redirect } from "next/navigation";

/**
 * Root page — redirects to /dashboard.
 * The dashboard layout handles auth: if unauthenticated, it redirects to /login.
 * This avoids the double-redirect (/ → /login → /dashboard) for authenticated users.
 */
export default function Home() {
  redirect("/dashboard");
}

import { redirect } from "next/navigation";

/**
 * Root page — middleware handles the actual redirect (authenticated → /dashboard,
 * unauthenticated → /login). This server component is a fallback that should
 * rarely render.
 */
export default function Home() {
  redirect("/login");
}

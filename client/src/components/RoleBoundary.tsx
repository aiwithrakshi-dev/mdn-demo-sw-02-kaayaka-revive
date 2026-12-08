import { type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/api";
import { Loading, EmptyState } from "./primitives";

/** UI route boundary complements, never replaces, server authorization. */
export default function RoleBoundary({ children }: { children: ReactNode }) {
  const { data: auth, isLoading } = useAuth();
  const { pathname } = useLocation();
  if (isLoading) return <Loading />;
  if (!auth)
    return (
      <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />
    );
  if (auth.user.isPlatformAdmin)
    return pathname.startsWith("/admin") ? (
      children
    ) : (
      <Navigate to="/admin" replace />
    );
  const role = auth.user.role;
  if (role === "dispatcher" && pathname === "/app")
    return <Navigate to="/app/schedule" replace />;
  let allowed = true;
  if (
    ["sales_rep", "dispatcher"].includes(role) &&
    /^\/app\/(sequences|campaigns|imports|activity)(\/|$)/.test(pathname)
  )
    allowed = false;
  if (
    role === "dispatcher" &&
    /^\/app\/(analytics|reports|calls|customers)(\/|$)/.test(pathname)
  )
    allowed = false;
  if (pathname.startsWith("/app/settings/")) {
    const section = pathname.split("/")[3];
    allowed =
      role === "owner" ||
      section === "account" ||
      (role === "sales_manager" && section === "team");
  }
  return allowed ? (
    children
  ) : (
    <EmptyState
      title="This view needs a different role"
      description="Your role does not include this workspace action. Ask your workspace owner if you need access."
    />
  );
}

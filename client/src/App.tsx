import { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Outlet,
  Navigate,
  Link,
  useLocation,
} from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import AppShell from "./components/AppShell";
import RoleBoundary from "./components/RoleBoundary";
import { Loading, PageHeader } from "./components/primitives";
import { AppShellSkeleton } from "./components/LoadingSkeleton";
import { MotionSurface } from "./components/MotionSurface";
import { useAuth } from "./lib/api";
import "./pages/core.css";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const Analytics = lazy(() =>
  import("./pages/Dashboard").then(m => ({ default: m.Analytics }))
);
const RecoveredReport = lazy(() =>
  import("./pages/Dashboard").then(m => ({ default: m.RecoveredReport }))
);
const Estimates = lazy(() => import("./pages/Estimates"));
const EstimateDetail = lazy(() =>
  import("./pages/Estimates").then(m => ({ default: m.EstimateDetail }))
);
const Inbox = lazy(() =>
  import("./pages/InboxSchedule").then(m => ({ default: m.InboxPage }))
);
const Schedule = lazy(() =>
  import("./pages/InboxSchedule").then(m => ({ default: m.SchedulePage }))
);
const Operations = lazy(() => import("./pages/Operations"));
const Landing = lazy(() =>
  import("./pages/Public").then(m => ({ default: m.Landing }))
);
const Login = lazy(() =>
  import("./pages/Public").then(m => ({ default: m.Login }))
);
const Signup = lazy(() =>
  import("./pages/Public").then(m => ({ default: m.Signup }))
);
const Forgot = lazy(() =>
  import("./pages/Public").then(m => ({ default: m.ForgotPassword }))
);
const Reset = lazy(() =>
  import("./pages/Public").then(m => ({ default: m.ResetPassword }))
);
const PublicEstimate = lazy(() =>
  import("./pages/Public").then(m => ({ default: m.PublicEstimate }))
);
const Unsubscribe = lazy(() =>
  import("./pages/Public").then(m => ({ default: m.Unsubscribe }))
);
const Legal = lazy(() =>
  import("./pages/Public").then(m => ({ default: m.Legal }))
);
const Invite = lazy(() =>
  import("./pages/Public").then(m => ({ default: m.Invite }))
);
const NotFound = lazy(() =>
  import("./pages/Public").then(m => ({ default: m.NotFound }))
);
function Admin() {
  const auth = useAuth();
  if (auth.isLoading) return <Loading />;
  if (!auth.data?.user.isPlatformAdmin) return <Navigate to="/app" replace />;
  return <Operations section="admin" />;
}
function RouteLoading() {
  const { pathname } = useLocation();
  if (/^\/(app|admin)(\/|$)/.test(pathname)) return <AppShellSkeleton />;
  return (
    <div className="route-loading">
      <Loading label="Loading page" />
    </div>
  );
}
function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <TooltipProvider>
          <Toaster richColors position="bottom-right" />
          <BrowserRouter>
            <Suspense fallback={<RouteLoading />}>
              <Routes>
                <Route
                  element={
                    <MotionSurface>
                      <Outlet />
                    </MotionSurface>
                  }
                >
                  <Route path="/" element={<Landing />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/signup" element={<Signup />} />
                  <Route path="/forgot-password" element={<Forgot />} />
                  <Route path="/reset-password/:token" element={<Reset />} />
                  <Route path="/invite/:token" element={<Invite />} />
                  <Route path="/q/:token" element={<PublicEstimate />} />
                  <Route path="/unsubscribe/:token" element={<Unsubscribe />} />
                  <Route path="/privacy" element={<Legal kind="privacy" />} />
                  <Route path="/terms" element={<Legal kind="terms" />} />
                </Route>
                <Route
                  element={
                    <AppShell>
                      <RoleBoundary>
                        <Outlet />
                      </RoleBoundary>
                    </AppShell>
                  }
                >
                  <Route path="/app" element={<Dashboard />} />
                  <Route path="/app/estimates" element={<Estimates />} />
                  <Route
                    path="/app/estimates/:id"
                    element={<EstimateDetail />}
                  />
                  <Route path="/app/inbox" element={<Inbox />} />
                  <Route path="/app/inbox/:id" element={<Inbox />} />
                  <Route path="/app/schedule" element={<Schedule />} />
                  <Route path="/app/analytics" element={<Analytics />} />
                  <Route
                    path="/app/reports/recovered"
                    element={<RecoveredReport />}
                  />
                  {["customers", "calls", "sequences", "imports"].flatMap(
                    section => [
                      <Route
                        key={section}
                        path={`/app/${section}`}
                        element={<Operations section={section} />}
                      />,
                      <Route
                        key={`${section}-detail`}
                        path={`/app/${section}/:id`}
                        element={<Operations section={section} />}
                      />,
                    ]
                  )}
                  {["campaigns", "activity", "onboarding"].map(section => (
                    <Route
                      key={section}
                      path={`/app/${section}`}
                      element={<Operations section={section} />}
                    />
                  ))}
                  <Route
                    path="/app/settings"
                    element={<Navigate to="/app/settings/business" replace />}
                  />
                  <Route
                    path="/app/settings/:section"
                    element={<Operations section="settings" />}
                  />
                  <Route path="/admin/*" element={<Admin />} />
                  <Route
                    path="/app/*"
                    element={
                      <>
                        <PageHeader
                          title="Page not found"
                          description="This workspace address doesn’t match an available page."
                        />
                        <Link to="/app" className="btn btn-primary">
                          Back to workspace
                        </Link>
                      </>
                    }
                  />
                </Route>
                <Route path="/404" element={<NotFound />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
export default App;

import { useState, useEffect, useRef, Suspense, type ReactNode } from "react";
import {
  Link,
  NavLink,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import {
  LayoutDashboard,
  Layers3,
  Inbox,
  CalendarDays,
  Phone,
  Users,
  Workflow,
  Megaphone,
  Upload,
  ChartNoAxesCombined,
  Settings2,
  ChevronsUpDown,
  Search,
  Bell,
  CircleHelp,
  Menu,
  X,
  ArrowUpRight,
  LogOut,
  Moon,
  Sun,
  Plus,
  FileText,
  Activity,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Check,
  Sparkles,
} from "lucide-react";
import {
  api,
  useAuth,
  useWorkspace,
  useActions,
  money,
  type Organization,
  label,
} from "@/lib/api";
import {
  Logo,
  Avatar,
  Badge,
  Modal,
  SearchInput,
  Loading,
  ErrorState,
  IconButton,
} from "./primitives";
import { toast } from "sonner";
import { useTheme } from "@/contexts/ThemeContext";
import { AppShellSkeleton } from "./LoadingSkeleton";
import { MotionSurface } from "./MotionSurface";
import ErrorBoundary from "./ErrorBoundary";

const nav = [
  { name: "Dashboard", path: "/app", icon: LayoutDashboard },
  { name: "Estimates", path: "/app/estimates", icon: Layers3 },
  { name: "Inbox", path: "/app/inbox", icon: Inbox },
  { name: "Schedule", path: "/app/schedule", icon: CalendarDays },
  { name: "Calls", path: "/app/calls", icon: Phone },
  { name: "Customers", path: "/app/customers", icon: Users },
  { name: "Sequences", path: "/app/sequences", icon: Workflow },
  { name: "Campaigns", path: "/app/campaigns", icon: Megaphone },
  { name: "Imports", path: "/app/imports", icon: Upload },
  { name: "Analytics", path: "/app/analytics", icon: ChartNoAxesCombined },
  { name: "Settings", path: "/app/settings/business", icon: Settings2 },
];
export default function AppShell({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const workspace = useWorkspace(
    !!auth.data && !auth.data.user.isPlatformAdmin
  );
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [mobile, setMobile] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [command, setCommand] = useState(false);
  const [search, setSearch] = useState("");
  const [notifications, setNotifications] = useState(false);
  const [help, setHelp] = useState(false);
  const sidebar = useRef<HTMLElement>(null);
  const [narrow, setNarrow] = useState(
    () => window.matchMedia("(max-width: 768px)").matches
  );
  const [banner, setBanner] = useState(
    () => sessionStorage.getItem("demo-banner") !== "hidden"
  );
  const action = useActions();
  useEffect(() => {
    const query = window.matchMedia("(max-width: 768px)");
    const update = () => {
      setNarrow(query.matches);
      if (!query.matches) setMobile(false);
    };
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!mobile || !narrow || !sidebar.current) return;
    const panel = sidebar.current;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const items = () =>
      Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href],button:not(:disabled),[tabindex="0"]'
        )
      ).filter(node => node.getClientRects().length > 0);
    const frame = requestAnimationFrame(() => items()[0]?.focus());
    const trap = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        event.preventDefault();
        setMobile(false);
      }
      if (event.key !== "Tab") return;
      const focusable = items();
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", trap);
      document.body.style.overflow = overflow;
      if (previous?.isConnected) previous.focus();
    };
  }, [mobile, narrow]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (
        !auth.data?.user.isPlatformAdmin &&
        (event.ctrlKey || event.metaKey) &&
        event.key === "k"
      ) {
        event.preventDefault();
        setMobile(false);
        setCommand(v => !v);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [auth.data?.user.isPlatformAdmin]);
  useEffect(() => {
    setMobile(false);
    document.title = `${nav.find(n => (n.path === "/app" ? location.pathname === "/app" : location.pathname.startsWith(n.path.replace("/business", ""))))?.name || "Workspace"} · Kaayaka Revive`;
  }, [location.pathname]);
  if (auth.isLoading) return <AppShellSkeleton />;
  if (auth.isError)
    return (
      <ErrorState retry={() => void auth.refetch()} loading={auth.isFetching} />
    );
  if (!auth.data)
    return (
      <Navigate
        to={`/login?next=${encodeURIComponent(location.pathname)}`}
        replace
      />
    );
  const { user, org, organizations } = auth.data;
  const d = workspace.data;
  const recovered = (d?.estimates || [])
    .filter(
      e =>
        e.status === "won" &&
        e.attributed &&
        new Date(e.wonAt || e.createdAt).toLocaleDateString("en-CA", {
          timeZone: "Asia/Kolkata",
          year: "numeric",
          month: "2-digit",
        }) ===
          new Date().toLocaleDateString("en-CA", {
            timeZone: "Asia/Kolkata",
            year: "numeric",
            month: "2-digit",
          })
    )
    .reduce((s, e) => s + e.amount, 0);
  const unread = (d?.conversations || []).filter(c => c.unreadCount > 0).length;
  const isAdmin = user.isPlatformAdmin;
  const role = user.role;
  const secondaryNav = new Set([
    "Sequences",
    "Campaigns",
    "Imports",
    "Analytics",
    "Settings",
  ]);
  const hasSearchResults =
    !!d &&
    (d.estimates.some(e =>
      `${e.customerName} ${e.title} ${e.number}`
        .toLowerCase()
        .includes(search.toLowerCase())
    ) ||
      d.customers.some(c =>
        c.name.toLowerCase().includes(search.toLowerCase())
      ));
  const title =
    location.pathname === "/app"
      ? "Overview"
      : label(location.pathname.split("/")[2] || "Admin");
  const available = nav
    .filter(
      n =>
        !(
          ["dispatcher", "sales_rep"].includes(role) &&
          ["Sequences", "Campaigns", "Imports"].includes(n.name)
        ) &&
        !(
          role === "dispatcher" &&
          ["Dashboard", "Analytics", "Calls", "Customers"].includes(n.name)
        )
    )
    .map(n =>
      n.name === "Settings"
        ? {
            ...n,
            path:
              role === "owner"
                ? n.path
                : role === "sales_manager"
                  ? "/app/settings/team"
                  : "/app/settings/account",
          }
        : n
    );
  const switchOrg = async (o: Organization) => {
    try {
      await api("/auth/switch-organization", "POST", { orgId: o.id });
      await queryClient.invalidateQueries();
      navigate("/app");
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not switch workspace."
      );
    }
  };
  const signout = async () => {
    try {
      await api("/auth/logout", "POST", {});
      queryClient.clear();
      navigate("/login");
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not sign out. Try again."
      );
    }
  };
  return (
    <div className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      {mobile && (
        <button
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <aside
        ref={sidebar}
        id="workspace-navigation"
        className={`sidebar ${mobile ? "is-open" : ""}`}
        role={narrow ? "dialog" : undefined}
        aria-label="Workspace navigation"
        aria-modal={narrow && mobile ? true : undefined}
        inert={narrow && !mobile}
      >
        <div className="sidebar-brand">
          <Link
            to={isAdmin ? "/admin" : "/app"}
            aria-label="Kaayaka Revive home"
          >
            <Logo compact={collapsed && !narrow} />
          </Link>
          <IconButton
            label={
              narrow
                ? "Close navigation"
                : collapsed
                  ? "Expand sidebar"
                  : "Collapse sidebar"
            }
            onClick={() => (narrow ? setMobile(false) : setCollapsed(v => !v))}
          >
            {narrow ? (
              <X size={18} />
            ) : collapsed ? (
              <PanelLeftOpen size={18} />
            ) : (
              <PanelLeftClose size={18} />
            )}
          </IconButton>
        </div>
        <Dropdown.Root>
          <Dropdown.Trigger asChild>
            <button className="org-switch">
              <span className="org-monogram">
                {isAdmin ? "KA" : org?.name?.slice(0, 2).toUpperCase() || "CB"}
              </span>
              <span>
                <strong>{isAdmin ? "Platform workspace" : org?.name}</strong>
                <small>
                  {isAdmin
                    ? "Administration"
                    : `${label(org?.type || "hvac")} business`}
                </small>
              </span>
              <ChevronsUpDown size={15} />
            </button>
          </Dropdown.Trigger>
          <Dropdown.Portal>
            <Dropdown.Content
              className="dropdown-menu"
              sideOffset={6}
              align="start"
            >
              {organizations?.map(o => (
                <Dropdown.Item
                  key={o.id}
                  className="dropdown-item"
                  onSelect={() => void switchOrg(o)}
                >
                  {o.name}
                  {o.id === org?.id && <Check size={14} />}
                </Dropdown.Item>
              ))}
            </Dropdown.Content>
          </Dropdown.Portal>
        </Dropdown.Root>
        <div className="nav-label">WORKSPACE</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {isAdmin ? (
            <>
              <NavLink to="/admin" end>
                <ShieldCheck size={18} />
                <span>Overview</span>
              </NavLink>
              <NavLink to="/admin/organizations">
                <Users size={18} />
                <span>Organisations</span>
              </NavLink>
              <NavLink to="/admin/users">
                <Users size={18} />
                <span>Users</span>
              </NavLink>
              <NavLink to="/admin/system">
                <Activity size={18} />
                <span>System health</span>
              </NavLink>
            </>
          ) : (
            available.map((item, i) => (
              <div
                key={item.name}
                className={
                  i > 0 &&
                  secondaryNav.has(item.name) &&
                  !secondaryNav.has(available[i - 1].name)
                    ? "nav-group-break"
                    : ""
                }
              >
                <NavLink
                  to={item.path}
                  end={item.path === "/app"}
                  className={({ isActive }) => (isActive ? "active" : "")}
                  title={collapsed ? item.name : undefined}
                >
                  <item.icon size={18} />
                  <span>{item.name}</span>
                  {item.name === "Inbox" && unread > 0 && (
                    <b className="nav-count">{unread}</b>
                  )}
                  {item.name === "Sequences" && <i className="nav-live-dot" />}
                </NavLink>
              </div>
            ))
          )}
        </nav>
        <div className="sidebar-bottom">
          {!isAdmin && ["owner", "sales_manager"].includes(role) && (
            <Link to="/app/reports/recovered" className="sidebar-revenue">
              <span>
                <span className="live-dot" />
                Working for your business
                <ArrowUpRight size={14} />
              </span>
              <strong>
                {money(recovered, true)}
                <ChartNoAxesCombined size={28} />
              </strong>
              <small>Recovered this month</small>
            </Link>
          )}
          {!isAdmin && (
            <button
              className="sidebar-help"
              onClick={() => {
                setMobile(false);
                setHelp(true);
              }}
            >
              <CircleHelp size={17} />
              <span>Help & resources</span>
              <ArrowUpRight size={14} />
            </button>
          )}
          <Dropdown.Root>
            <Dropdown.Trigger asChild>
              <button className="profile-button">
                <Avatar name={user.name} />
                <span>
                  <strong>{user.name}</strong>
                  <small>{label(role || "Platform admin")}</small>
                </span>
                <ChevronsUpDown size={15} />
              </button>
            </Dropdown.Trigger>
            <Dropdown.Portal>
              <Dropdown.Content className="dropdown-menu" sideOffset={8}>
                <Dropdown.Item
                  className="dropdown-item"
                  onSelect={() =>
                    navigate(
                      isAdmin ? "/admin/system" : "/app/settings/account"
                    )
                  }
                >
                  <Settings2 size={16} />
                  {isAdmin ? "System health" : "Account settings"}
                </Dropdown.Item>
                <Dropdown.Item className="dropdown-item" onSelect={toggleTheme}>
                  {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
                  Switch to {theme === "light" ? "dark" : "light"} theme
                </Dropdown.Item>
                <Dropdown.Separator className="dropdown-divider" />
                <Dropdown.Item
                  className="dropdown-item"
                  onSelect={() => void signout()}
                >
                  <LogOut size={16} />
                  Sign out
                </Dropdown.Item>
              </Dropdown.Content>
            </Dropdown.Portal>
          </Dropdown.Root>
        </div>
      </aside>
      <div className="app-main" inert={narrow && mobile}>
        <header className="topbar">
          <div className="breadcrumb">
            <IconButton
              label="Open navigation"
              aria-expanded={mobile}
              aria-controls="workspace-navigation"
              onClick={() => setMobile(true)}
            >
              <Menu size={19} />
            </IconButton>
            <span className="breadcrumb-workspace">Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{title}</strong>
          </div>
          <div className="topbar-actions">
            {!isAdmin && (
              <button
                className="command-trigger"
                aria-label="Search anything… ⌘ K"
                onClick={() => setCommand(true)}
              >
                <Search size={15} />
                <span>Search anything…</span>
                <kbd aria-hidden="true">⌘ K</kbd>
              </button>
            )}
            {!isAdmin && <div className="topbar-separator" />}
            <IconButton
              label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
              onClick={toggleTheme}
            >
              {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
            </IconButton>
            {!isAdmin && (
              <div className="notification-trigger">
                <IconButton
                  label="Notifications"
                  onClick={() => setNotifications(true)}
                >
                  <Bell size={18} />
                </IconButton>
                {(d?.notifications.length || 0) > 0 && <i />}
              </div>
            )}
            <Avatar name={user.name} />
          </div>
        </header>
        {banner && !isAdmin && org?.isDemo !== false && (
          <div className="demo-banner">
            <span>
              <span className="demo-label">DEMO</span>You’re exploring a demo
              workspace.
              <span className="banner-secondary">
                Make yourself at home — reset it any time in Settings.
              </span>
            </span>
            <button
              onClick={() => {
                setBanner(false);
                sessionStorage.setItem("demo-banner", "hidden");
              }}
              aria-label="Dismiss demo banner"
            >
              <X size={15} />
            </button>
          </div>
        )}
        <main id="main-content" className="page-content">
          <Suspense fallback={<Loading label="Loading this view" />}>
            <ErrorBoundary key={location.pathname}>
              <MotionSurface>
                {!isAdmin && workspace.isLoading ? (
                  <Loading label="Loading your workspace" />
                ) : !isAdmin && workspace.isError ? (
                  <ErrorState
                    retry={() => void workspace.refetch()}
                    loading={workspace.isFetching}
                  />
                ) : (
                  children
                )}
              </MotionSurface>
            </ErrorBoundary>
          </Suspense>
        </main>
        <footer className="app-footer">
          <span>
            <ShieldCheck size={13} />
            Made for honest work. Built to respect your customers.
          </span>
          <span>
            <span className="live-dot" />
            Demo environment <span className="footer-dot">·</span>All channels
            simulated
          </span>
        </footer>
      </div>
      <nav
        className="mobile-nav"
        aria-label="Mobile navigation"
        inert={narrow && mobile}
      >
        {(isAdmin
          ? [
              { name: "Overview", path: "/admin", icon: ShieldCheck },
              {
                name: "Organisations",
                path: "/admin/organizations",
                icon: Users,
              },
              { name: "Users", path: "/admin/users", icon: Users },
              { name: "System", path: "/admin/system", icon: Activity },
            ]
          : available.slice(0, 4)
        ).map(n => (
          <NavLink
            key={n.name}
            to={n.path}
            end={n.path === "/app" || n.path === "/admin"}
          >
            <n.icon size={20} />
            <span>{n.name}</span>
          </NavLink>
        ))}
        <button
          aria-expanded={mobile}
          aria-controls="workspace-navigation"
          onClick={() => setMobile(true)}
        >
          <Menu size={20} />
          <span>More</span>
        </button>
      </nav>
      <Modal
        open={command}
        onClose={() => setCommand(false)}
        title="Search your workspace"
        description="Find estimates, customers and conversations, or jump to an action."
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search by name, estimate or job…"
        />
        <div className="command-results">
          {!search && !isAdmin && (
            <>
              {role !== "dispatcher" && (
                <button
                  onClick={() => {
                    setCommand(false);
                    navigate("/app/estimates?new=1");
                  }}
                >
                  <Plus size={17} />
                  New estimate<kbd>N</kbd>
                </button>
              )}
              {["owner", "sales_manager"].includes(role) && (
                <button
                  onClick={() => {
                    setCommand(false);
                    navigate("/app/imports?new=1");
                  }}
                >
                  <Upload size={17} />
                  Import estimates
                </button>
              )}
            </>
          )}
          {(d?.estimates || [])
            .filter(e =>
              (e.customerName + " " + e.title + " " + e.number)
                .toLowerCase()
                .includes(search.toLowerCase())
            )
            .slice(0, 7)
            .map(e => (
              <button
                key={e.id}
                onClick={() => {
                  navigate(`/app/estimates/${e.id}`);
                  setCommand(false);
                }}
              >
                <FileText size={17} />
                <span>
                  <strong>{e.customerName}</strong>
                  <small>
                    {e.number} · {e.title}
                  </small>
                </span>
                <span className="money">{money(e.amount)}</span>
              </button>
            ))}
          {search &&
            (d?.customers || [])
              .filter(c => c.name.toLowerCase().includes(search.toLowerCase()))
              .slice(0, 3)
              .map(c => (
                <button
                  key={c.id}
                  onClick={() => {
                    navigate(`/app/customers/${c.id}`);
                    setCommand(false);
                  }}
                >
                  <Users size={17} />
                  {c.name}
                  <Badge>Customer</Badge>
                </button>
              ))}
          {workspace.isLoading && (
            <Loading variant="compact" label="Searching your workspace" />
          )}
          {workspace.isError && (
            <ErrorState
              retry={() => void workspace.refetch()}
              loading={workspace.isFetching}
            />
          )}
          {search &&
            !workspace.isLoading &&
            !workspace.isError &&
            !hasSearchResults && (
              <div className="command-empty" role="status">
                <strong>No estimates or customers found</strong>
                <p className="muted">
                  Try a name, estimate number or job title.
                </p>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setSearch("")}
                >
                  Clear search
                </button>
              </div>
            )}
        </div>
      </Modal>
      <Modal
        open={notifications}
        onClose={() => setNotifications(false)}
        title="Your notifications"
        description="Replies, visits and important workspace updates."
      >
        <div className="notification-list">
          {d?.notifications.slice(0, 8).map(n => (
            <div key={n.id}>
              <span className="notification-icon">
                <Bell size={17} />
              </span>
              <div>
                <strong>{n.title}</strong>
                <p>{n.body}</p>
              </div>
            </div>
          ))}
          {!d?.notifications.length && (
            <p className="muted">
              You’re all caught up. New updates will appear here.
            </p>
          )}
        </div>
        <ButtonLike
          onClick={() => {
            void action(
              "/notifications/read",
              "POST",
              {},
              "Notifications marked as read"
            ).catch(() => {});
            setNotifications(false);
          }}
        >
          Mark all as read
        </ButtonLike>
      </Modal>
      <Modal
        open={help}
        onClose={() => setHelp(false)}
        title="A little help, right here"
        description="Your recovery workspace, in three practical steps."
      >
        <div className="help-steps">
          <p>
            <Upload size={19} />
            <span>
              <strong>Bring your estimates</strong>Upload a CSV in Imports.
              Match your columns, preview and import.
            </span>
          </p>
          <p>
            <Workflow size={19} />
            <span>
              <strong>Make follow-up effortless</strong>Enrol an estimate in a
              sequence. Every channel is safely simulated.
            </span>
          </p>
          <p>
            <Sparkles size={19} />
            <span>
              <strong>See the whole conversation</strong>Use “Simulate customer
              reply” in an estimate or the inbox to try every outcome.
            </span>
          </p>
        </div>
        <Link
          className="btn btn-primary"
          to="/app/imports"
          onClick={() => setHelp(false)}
        >
          Import your estimates
          <ArrowUpRight size={15} />
        </Link>
      </Modal>
    </div>
  );
}
function ButtonLike({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button className="btn btn-secondary" onClick={onClick}>
      {children}
    </button>
  );
}

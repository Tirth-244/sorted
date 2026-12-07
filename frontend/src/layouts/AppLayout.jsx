import { useEffect, useRef, useState } from "react";
import {
  Bell,
  CheckSquare,
  LayoutGrid,
  LogOut,
  Menu,
  Search,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import BrandLogo from "../components/BrandLogo";
import { useAuth } from "../context/AuthContext";
import { dashboardService } from "../services/dashboardService";

const ROUTE_ORDER = {
  "/dashboard": 0,
  "/tasks": 1,
  "/assistant": 2,
  "/profile": 3,
};

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const prevIndexRef = useRef(ROUTE_ORDER[location.pathname] ?? 0);
  const [direction, setDirection] = useState("forward");

  const currentIndex = ROUTE_ORDER[location.pathname] ?? 0;
  useEffect(() => {
    const prev = prevIndexRef.current;
    if (currentIndex !== prev) {
      setDirection(currentIndex >= prev ? "forward" : "backward");
      prevIndexRef.current = currentIndex;
    }
  }, [currentIndex]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [counts, setCounts] = useState({ pending: 0, overdue: 0 });
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    let active = true;
    dashboardService
      .getSummary()
      .then((data) => {
        if (active) {
          setCounts({
            pending: data.pending_tasks + data.in_progress_tasks,
            overdue: data.overdue_tasks,
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/tasks?search=${encodeURIComponent(q)}` : "/tasks");
  };

  const navItems = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutGrid, badge: null },
    {
      to: "/tasks",
      label: "Workspace",
      icon: CheckSquare,
      badge: counts.pending > 0 ? counts.pending : null,
    },
    { to: "/assistant", label: "Sorted AI", icon: Sparkles, badge: null },
    { to: "/profile", label: "Profile", icon: User, badge: null },
  ];

  const navLinkClass = ({ isActive }) =>
    `flex items-center justify-between px-4 py-3 rounded-full text-sm font-medium transition-all duration-300 ${
      isActive
        ? "bg-white text-zinc-900 shadow-sm scale-[1.02]"
        : "text-zinc-400 hover:text-white hover:bg-zinc-800/70 hover:translate-x-1"
    }`;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#18181B] text-white px-5 py-6">
      {/* Left-aligned Brand Logo */}
      <div className="px-2 mb-8">
        <Link to="/dashboard" onClick={() => setMobileOpen(false)}>
          <BrandLogo />
        </Link>
      </div>

      {/* Navigation Pills */}
      <nav className="flex-1 space-y-1.5">
        {navItems.map(({ to, label, icon: Icon, badge }) => (
          <NavLink
            key={to}
            to={to}
            className={navLinkClass}
            onClick={() => setMobileOpen(false)}
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 ${
                      isActive ? "text-zinc-900" : "text-zinc-400"
                    }`}
                  />
                  <span>{label}</span>
                </span>
                {badge !== null && (
                  <span className="h-5 min-w-[20px] px-1.5 rounded-full bg-[#D7F46E] text-zinc-900 text-[11px] font-bold inline-flex items-center justify-center">
                    {badge}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom Lime AI Promo Card (inspired by reference) */}
      <div className="mt-6 rounded-3xl bg-[#D7F46E] text-zinc-900 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-bold leading-snug">Plan with Sorted AI</p>
            <p className="mt-1 text-xs text-zinc-800/80 leading-relaxed">
              Turn plain notes into organized priorities in seconds.
            </p>
          </div>
          <div className="h-9 w-9 rounded-2xl bg-[#18181B] text-[#D7F46E] flex items-center justify-center shrink-0">
            <Sparkles className="h-4 w-4" />
          </div>
        </div>
        <Link
          to="/assistant"
          onClick={() => setMobileOpen(false)}
          className="mt-4 w-full inline-flex items-center justify-center rounded-full bg-[#18181B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors"
        >
          Open Assistant
        </Link>
      </div>

      {/* Subtle Sign Out */}
      <button
        type="button"
        onClick={handleLogout}
        className="mt-4 flex items-center gap-2.5 px-4 py-2 rounded-full text-xs font-medium text-zinc-400 hover:text-white hover:bg-zinc-800/70 transition-colors"
      >
        <LogOut className="h-3.5 w-3.5" />
        <span>Sign Out</span>
      </button>
    </div>
  );

  const initials = (user?.full_name || "U")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen flex bg-[#ECEEEF]">
      {/* Desktop dark sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-zinc-950/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-xs h-full shadow-2xl z-50">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-6 right-4 p-1.5 rounded-full text-zinc-400 hover:bg-zinc-800 hover:text-white z-10"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Canvas */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <div
          key={`sweep-${location.pathname}`}
          className="fixed top-0 left-0 lg:left-64 right-0 h-1 bg-gradient-to-r from-[#D7F46E] via-[#C6BDF2] to-[#18181B] z-40 pointer-events-none animate-top-sweep"
        />
        <header className="px-4 sm:px-8 pt-5 pb-2 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-full bg-white text-zinc-700 shadow-sm hover:bg-zinc-100"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link
              to="/profile"
              className="flex items-center gap-3 min-w-0 group"
            >
              <div className="h-10 w-10 rounded-full bg-[#18181B] text-[#D7F46E] flex items-center justify-center text-xs font-bold shrink-0 ring-2 ring-white shadow-sm">
                {initials}
              </div>
              <div className="hidden sm:block min-w-0">
                <p className="text-sm font-semibold text-zinc-900 truncate group-hover:underline">
                  {user?.full_name}
                </p>
                <p className="text-xs text-zinc-500 truncate">{user?.email}</p>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <form onSubmit={handleGlobalSearch} className="relative">
              <Search className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                className="w-40 sm:w-64 rounded-full bg-white pl-10 pr-4 py-2 text-sm text-zinc-800 placeholder:text-zinc-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </form>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative h-10 w-10 rounded-full bg-white text-zinc-700 shadow-sm flex items-center justify-center hover:bg-zinc-50"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {counts.overdue > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] px-1 rounded-full bg-[#D7F46E] text-zinc-900 text-[10px] font-bold flex items-center justify-center ring-2 ring-[#ECEEEF]">
                    {counts.overdue}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white p-4 shadow-lg border border-zinc-200 z-30 text-xs">
                  <p className="font-semibold text-zinc-900">Focus Alerts</p>
                  <p className="mt-1.5 text-zinc-600">
                    You have{" "}
                    <span className="font-semibold text-zinc-900">
                      {counts.pending}
                    </span>{" "}
                    active item(s) and{" "}
                    <span className="font-semibold text-rose-600">
                      {counts.overdue}
                    </span>{" "}
                    overdue.
                  </p>
                  <Link
                    to="/tasks"
                    onClick={() => setNotifOpen(false)}
                    className="mt-3 inline-block font-semibold text-zinc-900 underline"
                  >
                    Review in Workspace →
                  </Link>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-4 max-w-7xl w-full mx-auto overflow-x-hidden">
          <div
            key={location.pathname}
            className={
              direction === "backward"
                ? "animate-page-backward"
                : "animate-page-forward"
            }
          >
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

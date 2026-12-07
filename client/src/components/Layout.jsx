import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../api.js";
import { Button, Badge, Avatar } from "./ui.jsx";

// Polls the unread notification count for the bell badge.
function NotificationBell() {
  const [unread, setUnread] = useState(0);
  const location = useLocation();

  useEffect(() => {
    let active = true;
    async function poll() {
      try {
        const data = await api.get("/notifications/unread-count");
        if (active) setUnread(data.unread);
      } catch {
        // Ignore polling errors.
      }
    }
    poll();
    const id = setInterval(poll, 15000);
    return () => {
      active = false;
      clearInterval(id);
    };
    // Re-poll on navigation so the badge updates after reading.
  }, [location.pathname]);

  return (
    <Link
      to="/notifications"
      className="relative rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
      title="Notifications"
    >
      <span className="text-lg">🔔</span>
      {unread > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}

const navClass = ({ isActive }) =>
  `relative rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive
    ? "text-brand-700 after:absolute after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-brand-gradient after:content-['']"
    : "text-slate-600 hover:text-slate-900"
  }`;

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 bg-mesh bg-fixed">
      <header className="sticky top-0 z-20 glass">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-gradient text-sm font-black text-white shadow-sm">
              W
            </span>
            <span className="text-xl font-extrabold tracking-tight text-gradient">Winora</span>
          </Link>

          <nav className="hidden flex-1 items-center gap-1 md:flex">
            <NavLink to="/" end className={navClass}>Tournaments</NavLink>
            <NavLink to="/players" className={navClass}>Players</NavLink>
            {user && <NavLink to="/dashboard" className={navClass}>Dashboard</NavLink>}
            {user?.role === "admin" && (
              <>
                <NavLink to="/admin/users" className={navClass}>Users</NavLink>
                <NavLink to="/admin/audit" className={navClass}>Audit</NavLink>
              </>
            )}
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <NotificationBell />
                <Link to="/profile" className="flex items-center gap-2 rounded-xl p-1 pr-2 transition hover:bg-slate-100">
                  <Avatar name={user.name} src={user.avatarUrl} size="sm" />
                  <div className="hidden text-left sm:block">
                    <div className="text-sm font-semibold leading-tight text-slate-800">{user.name}</div>
                    <Badge color="indigo">{user.role}</Badge>
                  </div>
                </Link>
                <Button variant="secondary" size="sm" onClick={handleLogout}>Log out</Button>
              </>
            ) : (
              <>
                <Link to="/login"><Button variant="ghost" size="sm">Log in</Button></Link>
                <Link to="/register"><Button size="sm">Sign up</Button></Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile nav */}
        <nav className="flex items-center gap-1 overflow-x-auto border-t border-slate-200/60 px-3 py-2 md:hidden">
          <NavLink to="/" end className={navClass}>Tournaments</NavLink>
          <NavLink to="/players" className={navClass}>Players</NavLink>
          {user && <NavLink to="/dashboard" className={navClass}>Dashboard</NavLink>}
          {user?.role === "admin" && (
            <>
              <NavLink to="/admin/users" className={navClass}>Users</NavLink>
              <NavLink to="/admin/audit" className={navClass}>Audit</NavLink>
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 animate-fade-in">{children}</main>

      <footer className="border-t border-slate-200/60 bg-white/50">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-slate-400 sm:flex-row">
          <span className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-gradient text-[10px] font-black text-white">
              W
            </span>
            Winora — Sports Tournament Management
          </span>
          <span>Built for organizers, players, and fans.</span>
        </div>
      </footer>
    </div>
  );
}

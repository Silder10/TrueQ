import { useEffect, useRef, useState } from "react";
import {
  Bell, Heart, History, LogOut, Menu, MessageCircle,
  Plus, Search, Settings, Shield, User, X,
} from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { api, uploadUrl } from "../api/client";
import "./AppLayout.css";

const PRIMARY_LINKS = [
  { to: "/exchanges", label: "Explorar", icon: Search },
  { to: "/conversations", label: "Chats", icon: MessageCircle },
];

const SECONDARY_LINKS = [
  { to: "/favorites", label: "Favoritos", icon: Heart },
  { to: "/history", label: "Historial", icon: History },
  { to: "/notifications", label: "Notificaciones", icon: Bell },
  { to: "/settings", label: "Configuración", icon: Settings },
];

function UserAvatar({ user, className }) {
  const [imageFailed, setImageFailed] = useState(false);

  if (!user?.avatar || imageFailed) {
    return (
      <span className={`${className} avatar-fallback`} aria-hidden="true">
        {user?.username?.charAt(0)?.toUpperCase() || <User size={18} />}
      </span>
    );
  }

  return (
    <img
      src={uploadUrl(user.avatar)}
      alt=""
      className={className}
      onError={() => setImageFailed(true)}
    />
  );
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [logoutError, setLogoutError] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuTriggerRef = useRef(null);
  const drawerRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    const fetchCount = () => {
      if (document.visibilityState === "hidden") return;
      api.get("/api/notifications/unread-count")
        .then((data) => setUnreadCount(data.count))
        .catch(() => {});
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") fetchCount();
    };

    fetchCount();
    const interval = setInterval(fetchCount, 5000);
    window.addEventListener("focus", fetchCount);
    window.addEventListener("trueq:notifications-updated", fetchCount);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", fetchCount);
      window.removeEventListener("trueq:notifications-updated", fetchCount);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [user]);

  useEffect(() => {
    if (!menuOpen) return undefined;

    const menuTrigger = menuTriggerRef.current;
    const focusableElements = drawerRef.current?.querySelectorAll(
      'a[href], button:not(:disabled)'
    );
    const firstElement = focusableElements?.[0];
    const lastElement = focusableElements?.[focusableElements.length - 1];
    firstElement?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      } else if (event.key === "Tab" && firstElement && lastElement) {
        if (event.shiftKey && document.activeElement === firstElement) {
          event.preventDefault();
          lastElement.focus();
        } else if (!event.shiftKey && document.activeElement === lastElement) {
          event.preventDefault();
          firstElement.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      menuTrigger?.focus();
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await logout();
      setMenuOpen(false);
      navigate("/login");
    } catch (error) {
      setLogoutError(error.message || "No se pudo cerrar la sesión. Inténtalo de nuevo.");
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="container app-header-inner">
          <NavLink to="/exchanges" className="wordmark" aria-label="TrueQ, inicio">
            <span className="wordmark-mark">TQ</span>
            <span>TrueQ</span>
          </NavLink>

          {user && (
            <>
              <nav className="app-navbar" aria-label="Navegación principal">
                {PRIMARY_LINKS.map(({ to, label, icon: Icon }) => (
                  <NavLink key={to} to={to} className="app-navbar-link" end={to === "/exchanges"}>
                    <Icon size={17} strokeWidth={2} />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </nav>

              <div className="app-header-actions">
                <NavLink to="/notifications" className="icon-btn notification-bell" aria-label="Notificaciones">
                  <Bell size={19} />
                  {unreadCount > 0 && (
                    <span className="notification-badge">{unreadCount > 9 ? "9+" : unreadCount}</span>
                  )}
                </NavLink>

                <NavLink to="/create-exchange" className="header-publish">
                  <Plus size={17} />
                  <span>Publicar</span>
                </NavLink>

                <NavLink to={`/profile/${user.id}`} className="avatar-link" aria-label="Mi perfil">
                  <UserAvatar user={user} className="avatar-thumb" />
                </NavLink>

                <button
                  className="icon-btn menu-trigger"
                  onClick={() => setMenuOpen(true)}
                  ref={menuTriggerRef}
                  aria-label="Abrir menú"
                  aria-expanded={menuOpen}
                  aria-haspopup="dialog"
                >
                  <Menu size={20} />
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {menuOpen && (
        <div className="drawer-overlay" onClick={() => setMenuOpen(false)}>
          <nav
            className="drawer"
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menú de usuario"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-header">
              <span className="wordmark"><span className="wordmark-mark">TQ</span><span>TrueQ</span></span>
              <button className="icon-btn" onClick={() => setMenuOpen(false)} aria-label="Cerrar menú">
                <X size={20} />
              </button>
            </div>

            <div className="drawer-profile">
              <UserAvatar user={user} className="drawer-avatar" />
              <div>
                <strong>{user?.username || "Mi cuenta"}</strong>
                <span>{user?.city || "Ubicación no definida"}</span>
              </div>
            </div>

            <div className="drawer-section">
              <NavLink to={`/profile/${user?.id}`} className="drawer-link" onClick={() => setMenuOpen(false)}>
                <User size={18} /> Mi perfil
              </NavLink>
              {SECONDARY_LINKS.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} className="drawer-link" onClick={() => setMenuOpen(false)}>
                  <Icon size={18} /> {label}
                </NavLink>
              ))}
              {user?.role === "admin" && (
                <NavLink to="/admin" className="drawer-link" onClick={() => setMenuOpen(false)}>
                  <Shield size={18} /> Administración
                </NavLink>
              )}
            </div>

            <div className="drawer-footer">
              {logoutError && <p className="drawer-error" role="alert">{logoutError}</p>}
              <button
                className="drawer-link drawer-logout"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? <span className="spinner" /> : <LogOut size={18} />}
                {loggingOut ? "Cerrando sesión..." : "Cerrar sesión"}
              </button>
            </div>
          </nav>
        </div>
      )}

      <main className="app-main">
        <div className="container">
          <Outlet />
        </div>
      </main>

      {user && (
        <nav className="bottom-nav" aria-label="Navegación móvil">
          <NavLink to="/exchanges" className="bottom-nav-link">
            <Search size={21} />
            <span>Explorar</span>
          </NavLink>
          <NavLink to="/create-exchange" className="bottom-nav-link bottom-nav-cta" aria-label="Publicar intercambio">
            <Plus size={25} />
          </NavLink>
          <NavLink to="/conversations" className="bottom-nav-link">
            <MessageCircle size={21} />
            <span>Chats</span>
          </NavLink>
          <NavLink to={`/profile/${user.id}`} className="bottom-nav-link">
            <User size={21} />
            <span>Perfil</span>
          </NavLink>
        </nav>
      )}
    </div>
  );
}

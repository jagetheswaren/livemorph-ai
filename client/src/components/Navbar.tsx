import { Link, NavLink } from "react-router-dom";
import { User, LogOut } from "lucide-react";
import { useStudioStore } from "../store/studio";
import { logoutUser } from "../services/api";

export function Navbar() {
  const { user, setUser, sessionStatus, providerId } = useStudioStore();

  const handleLogout = async () => {
    try {
      await logoutUser();
    } finally {
      setUser(null);
    }
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `text-xs font-medium px-2.5 py-1.5 rounded border transition-colors ${
      isActive
        ? "border-[#111111] bg-[#111111] text-white"
        : "border-transparent text-[#52525b] hover:text-[#111111] hover:bg-[#f4f4f5]"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#e4e4e7] bg-white">
      <div className="mx-auto flex h-13 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2">
          <img src="/logo.svg" alt="LiveMorph" className="h-6 w-6" />
          <span className="text-sm font-semibold tracking-tight text-[#111111]">
            LiveMorph Try-On
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          <NavLink to="/" end className={navClass}>
            Try On
          </NavLink>
          <NavLink to="/garments" className={navClass}>
            Garments
          </NavLink>
          <NavLink to="/embed" className={navClass}>
            Widget
          </NavLink>
          <NavLink to="/about" className={navClass}>
            About
          </NavLink>
          <NavLink to="/settings" className={navClass}>
            Settings
          </NavLink>
          <NavLink to="/studio" className={navClass}>
            Studio
          </NavLink>
        </nav>

        <div className="flex items-center gap-2">
          {sessionStatus === "live" && (
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded border border-[#e4e4e7] bg-[#fafafa] px-2 py-1 text-[11px] font-mono-tech text-[#111111]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  providerId === "decart"
                    ? "bg-[#2563eb]"
                    : providerId === "mediapipe-fit"
                    ? "bg-emerald-600"
                    : "bg-amber-500"
                }`}
              />
              {providerId === "decart"
                ? "Live AI"
                : providerId === "mediapipe-fit"
                ? "AR Fit (Local)"
                : "Preview only, no clothing"}
            </span>
          )}

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline text-xs text-[#52525b]">{user.name}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 rounded border border-[#e4e4e7] bg-white px-2.5 py-1 text-xs text-[#111111] hover:bg-[#fafafa]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center gap-1 rounded border border-[#e4e4e7] bg-white px-2.5 py-1 text-xs text-[#111111] hover:bg-[#fafafa]"
            >
              <User className="h-3.5 w-3.5 text-[#52525b]" />
              <span>Sign In</span>
            </Link>
          )}
        </div>
      </div>

      <div className="flex md:hidden items-center justify-around border-t border-[#e4e4e7] px-2 py-1 overflow-x-auto">
        <NavLink to="/" end className={navClass}>
          Try On
        </NavLink>
        <NavLink to="/garments" className={navClass}>
          Garments
        </NavLink>
        <NavLink to="/embed" className={navClass}>
          Widget
        </NavLink>
        <NavLink to="/about" className={navClass}>
          About
        </NavLink>
        <NavLink to="/settings" className={navClass}>
          Settings
        </NavLink>
      </div>
    </header>
  );
}

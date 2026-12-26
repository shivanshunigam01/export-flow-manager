import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, getToken, setToken, ApiError } from "@/lib/api";

export const PRIMARY_ADMIN_NAME = "Kishore Patel";
export const PRIMARY_ADMIN_EMAIL = "admin@srihari.co";

export type AppRole =
  | "super_admin" | "admin" | "ceo" | "manager" | "documentation" | "sales" | "accounts"
  | "warehouse" | "production" | "purchase" | "quality" | "viewer";

export const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  ceo: "CEO",
  manager: "Manager",
  documentation: "Staff — Documentation",
  sales: "Staff — Sales",
  accounts: "Staff — Accounts",
  warehouse: "Warehouse",
  production: "Production",
  purchase: "Purchase",
  quality: "Quality",
  viewer: "Viewer",
};

export const ROLE_HELP: Record<AppRole, string> = {
  super_admin: "Full access, including creating admins and staff.",
  admin: "Full access. Can add staff and manage the portal.",
  ceo: "Approvals, reports, and overview. Cannot create staff.",
  manager: "Review and approve applications.",
  documentation: "Create applications, PI / invoices, and shipping documents.",
  sales: "Create applications, PI, and invoices for assigned countries.",
  accounts: "Billing, PI records, invoices, and application drafts.",
  warehouse: "Update packing and dispatch details on applications.",
  production: "View applications and documents.",
  purchase: "View applications and add supplier masters.",
  quality: "View applications and documents.",
  viewer: "Read-only access.",
};

export const ADMIN_ROLES: AppRole[] = ["super_admin", "admin"];

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: AppRole;
  countries: string[];
  roles: AppRole[];
  permissions: string[];
  department?: string;
  active?: boolean;
}

interface AuthCtx {
  user: AuthUser | null;
  roles: AppRole[];
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  hasRole: (r: AppRole | AppRole[]) => boolean;
  can: (permission: string | string[]) => boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();

  async function loadMe() {
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await api<{ user: AuthUser }>("/api/auth/me");
      setUser(data.user);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadMe();
  }, []);

  const signIn: AuthCtx["signIn"] = async (email, password) => {
    try {
      const data = await api<{ token: string; user: AuthUser }>("/api/auth/login", {
        method: "POST",
        json: { email, password },
      });
      qc.clear(); // nothing of an earlier user stays on this computer
      setToken(data.token);
      setUser(data.user);
      return {};
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Unable to sign in";
      return { error: msg };
    }
  };

  const signOut = async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      /* ignore */
    }
    setToken(null);
    setUser(null);
    qc.clear();
  };

  const roles = user?.roles?.length ? user.roles : user?.role ? [user.role] : [];
  const hasRole: AuthCtx["hasRole"] = (r) => {
    const arr = Array.isArray(r) ? r : [r];
    if (roles.includes("super_admin") || roles.includes("admin")) return true;
    return arr.some((x) => roles.includes(x));
  };
  const can: AuthCtx["can"] = (permission) => {
    const need = Array.isArray(permission) ? permission : [permission];
    return roles.some((r) => ADMIN_ROLES.includes(r)) || need.some((p) => user?.permissions?.includes(p));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        roles,
        loading,
        signIn,
        signOut,
        hasRole,
        can,
        isAdmin: roles.some((r) => ADMIN_ROLES.includes(r)),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}

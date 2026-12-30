import {
  LayoutDashboard, FileText, Users, Package, Globe2, Anchor, Ship,
  Building2, FileStack, BellRing, BarChart3, Settings, ShieldCheck,
  ClipboardList, FolderOpen, Factory, ScrollText, Wallet, Banknote,
  FileCheck2, FilePlus2, StickyNote, Truck, Hash,
} from "lucide-react";

export const NAV: {
  section: string;
  items: { to: string; label: string; icon: typeof LayoutDashboard; permission?: string }[];
}[] = [
  { section: "Overview", items: [
    { to: "/", label: "Dashboard", icon: LayoutDashboard },
  ]},
  { section: "Applications", items: [
    { to: "/applications", label: "All Applications", icon: ClipboardList, permission: "applications.view" },
    { to: "/applications/new", label: "New Application", icon: FileText, permission: "applications.create" },
  ]},
  { section: "Proforma", items: [
    { to: "/proforma", label: "All Proformas", icon: FileCheck2, permission: "proforma.view" },
    { to: "/proforma/new", label: "New Proforma", icon: FilePlus2, permission: "proforma.create" },
  ]},
  { section: "Documents", items: [
    { to: "/documents", label: "Document Library", icon: FolderOpen, permission: "documents.view" },
    { to: "/documents/templates", label: "Templates", icon: FileStack, permission: "documents.view" },
    { to: "/billing", label: "Billing", icon: Wallet, permission: "billing.view" },
  ]},
  { section: "Masters", items: [
    { to: "/masters/customers", label: "Customers", icon: Users, permission: "customers.view" },
    { to: "/masters/suppliers", label: "Suppliers", icon: Factory, permission: "suppliers.view" },
    { to: "/masters/products", label: "Products", icon: Package, permission: "products.view" },
    { to: "/masters/hsn-codes", label: "HSN Codes", icon: Hash, permission: "hsn_codes.view" },
    { to: "/masters/countries", label: "Countries", icon: Globe2, permission: "countries.view" },
    { to: "/masters/ports", label: "Ports", icon: Anchor, permission: "ports.view" },
    { to: "/masters/shipping-lines", label: "Shipping Lines", icon: Ship, permission: "shipping_lines.view" },
    { to: "/masters/banks", label: "Banks", icon: Building2, permission: "banks.view" },
    { to: "/masters/way-bills", label: "E-way Bills", icon: Truck, permission: "way_bills.view" },
    { to: "/masters/sample-notes", label: "Sample Notes", icon: StickyNote, permission: "sample_notes.view" },
  ]},
  { section: "Operations", items: [
    { to: "/reports", label: "Reports", icon: BarChart3, permission: "reports.view" },
    { to: "/fx", label: "Daily dollar rate", icon: Banknote, permission: "fx.manage" },
    { to: "/notifications", label: "Notifications", icon: BellRing },
  ]},
  { section: "System", items: [
    { to: "/admin/users", label: "Users & Roles", icon: ShieldCheck, permission: "users.view" },
    { to: "/admin/audit", label: "Audit Logs", icon: ScrollText, permission: "audit_logs.view" },
    { to: "/settings", label: "Settings", icon: Settings, permission: "settings.manage" },
  ]},
];

/** Pages that are not in the side panel. Someone who may only make papers can still open the ones they made. */
const OTHER: [RegExp, string[]][] = [
  [/^\/applications\/(?!new$)[^/]+$/, ["applications.view", "applications.create"]],
  [/^\/proforma\/(?!new$)[^/]+$/, ["proforma.view", "proforma.create"]],
  [/^\/masters\/loads$/, ["loads.view"]],
  [/^\/fx$/, ["fx.manage", "applications.view"]],
];

/** The permissions that open an address, any of which is enough. Empty means everyone. */
export function permissionsFor(pathname: string): string[] {
  const path = pathname.replace(/\/+$/, "") || "/";
  const other = OTHER.find(([pattern]) => pattern.test(path));
  if (other) return other[1];
  const items = NAV.flatMap((s) => s.items).filter((it) => path === it.to || (it.to !== "/" && path.startsWith(`${it.to}/`)));
  const item = items.sort((x, y) => y.to.length - x.to.length)[0];
  return item?.permission ? [item.permission] : [];
}

import { useState } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { LayoutDashboard, LogOut, MapPin, Menu, Users, X, type LucideIcon } from "lucide-react";

import { useSession } from "./lib/session";
import ContextPicker from "./screens/ContextPicker";
import Login from "./screens/Login";
import Overview from "./screens/Overview";
import BusinessPartners from "./screens/BusinessPartners";
import BusinessPartner from "./screens/BusinessPartner";
import Addresses from "./screens/Addresses";
import Customers from "./screens/Customers";
import Customer from "./screens/Customer";
import SalesAreas from "./screens/SalesAreas";
import PartnerFunctions from "./screens/PartnerFunctions";

const APP_NAME = "Customer 360 Directory";
const NAV: { to: string; label: string; icon: LucideIcon }[] = [
  { to: "/overview", label: "Overview", icon: LayoutDashboard },
  { to: "/business-partners", label: "Business partners", icon: Users },
  { to: "/customers", label: "Customers", icon: Users },
];
const FOOTER_NAV: { to: string; label: string; icon: LucideIcon }[] = [];

export default function App() {
  const session = useSession();
  const location = useLocation();
  const [changingContext, setChangingContext] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const overflow = NAV.length > 4;
  const barItems = overflow ? NAV.slice(0, 3) : NAV;
  const moreItems = (overflow ? NAV.slice(3) : []).concat(FOOTER_NAV);
  const isActive = (to: string) => location.pathname === to || location.pathname.startsWith(to + "/");
  const moreActive = moreItems.some((item) => isActive(item.to));

  if (session.loading) return <p className="p-8 text-center text-sm text-slate-500">Loading…</p>;
  if (!session.user) return <Login appName={APP_NAME} />;

  const contextChips = session.contextVars.filter((v) => session.context[v.name]);
  const contextText = contextChips.map((v) => v.label + ": " + session.context[v.name]).join(" · ");
  const initials = session.user.name.split(/\s+/).map((w) => w.charAt(0)).join("").slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen pb-16 md:pb-0 md:pl-64">
      {/* Desktop: sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--app-border)] bg-white md:flex">
        <div className="bg-[var(--app-brand)] text-white flex h-14 shrink-0 items-center gap-2 px-4">
          <span className="flex size-8 items-center justify-center rounded-[var(--app-radius)] bg-[var(--app-primary)] text-sm font-bold text-white">{APP_NAME.charAt(0).toUpperCase()}</span>
          <span className="truncate font-semibold">{APP_NAME}</span>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3" aria-label="Main">
          {NAV.map((item) => (
            <SideLink key={item.to} item={item} />
          ))}
        </nav>
        <div className="space-y-1 border-t border-[var(--app-border)] p-3">
          {FOOTER_NAV.map((item) => (
            <SideLink key={item.to} item={item} />
          ))}
          {contextChips.length ? (
            <button type="button" onClick={() => setChangingContext(true)} className="flex w-full items-center gap-3 rounded-[var(--app-radius)] px-3 py-2 text-left text-sm text-slate-600 hover:bg-[var(--app-background)]" title="Change">
              <MapPin className="size-4 shrink-0" />
              <span className="truncate">{contextText}</span>
            </button>
          ) : null}
          <div className="flex items-center gap-3 px-3 py-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--app-background)] text-xs font-semibold">{initials}</span>
            <span className="min-w-0 flex-1 truncate text-sm">{session.user.name}</span>
            <button type="button" onClick={() => void session.signOut()} className="text-slate-500 hover:text-[var(--app-text)]" title="Sign out" aria-label="Sign out">
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Phones: top bar */}
      <header className="bg-[var(--app-brand)] text-white sticky top-0 z-30 flex h-14 items-center gap-3 px-4 md:hidden">
        <span className="truncate font-semibold">{APP_NAME}</span>
        <div className="ml-auto flex items-center gap-3 text-xs">
          {contextChips.length ? (
            <button type="button" onClick={() => setChangingContext(true)} className="flex items-center gap-1 rounded-full bg-black/5 px-3 py-1" title="Change">
              <MapPin className="size-3.5" />
              <span className="max-w-[40vw] truncate">{contextText}</span>
            </button>
          ) : null}
          <button type="button" onClick={() => void session.signOut()} title="Sign out" aria-label="Sign out">
            <LogOut className="size-4" />
          </button>
        </div>
      </header>

      <main>
        
        {session.missingContext.length || changingContext ? (
          <ContextPicker onDone={() => setChangingContext(false)} />
        ) : (
          <Routes>
          <Route path="/overview" element={<Overview />} />
          <Route path="/business-partners" element={<BusinessPartners />} />
          <Route path="/business-partner/:id" element={<BusinessPartner />} />
          <Route path="/addresses" element={<Addresses />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/customer/:id" element={<Customer />} />
          <Route path="/sales-areas" element={<SalesAreas />} />
          <Route path="/partner-functions" element={<PartnerFunctions />} />
            <Route path="*" element={<Navigate to="/overview" replace />} />
          </Routes>
        )}
      </main>

      {/* Phones: bottom menu with up to 4 items; with more, the last slot is "More" (side menu). */}
      {NAV.length + FOOTER_NAV.length > 1 ? (
        <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-[var(--app-border)] bg-white pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Main">
          {barItems.map((item) => (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => bottomClass(isActive)}>
              <item.icon className="size-5" aria-hidden="true" />
              <span className="max-w-full truncate px-1">{item.label}</span>
            </NavLink>
          ))}
          {moreItems.length ? (
            <button type="button" onClick={() => setMoreOpen(true)} className={bottomClass(moreActive)} aria-haspopup="dialog">
              <Menu className="size-5" aria-hidden="true" />
              <span>More</span>
            </button>
          ) : null}
        </nav>
      ) : null}
      {moreOpen ? (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close menu" onClick={() => setMoreOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-[var(--app-border)] px-4">
              <span className="font-semibold">{APP_NAME}</span>
              <button type="button" onClick={() => setMoreOpen(false)} className="text-slate-500" aria-label="Close menu">
                <X className="size-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
              {moreItems.map((item) => (
                <SideLink key={item.to} item={item} onClick={() => setMoreOpen(false)} />
              ))}
            </nav>
            <div className="border-t border-[var(--app-border)] p-4 text-sm">
              <p className="font-medium">{session.user.name}</p>
              <button type="button" onClick={() => void session.signOut()} className="mt-1 text-[var(--app-primary)]">Sign out</button>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function SideLink({ item, onClick }: { item: { to: string; label: string; icon: LucideIcon }; onClick?: () => void }) {
  return (
    <NavLink
      to={item.to}
      onClick={onClick}
      className={({ isActive }) =>
        "flex items-center gap-3 rounded-[var(--app-radius)] px-3 py-2 text-sm transition-colors " +
        (isActive ? "bg-[var(--app-primary)]/10 font-semibold text-[var(--app-primary)]" : "text-slate-600 hover:bg-[var(--app-background)] hover:text-[var(--app-text)]")
      }
    >
      <item.icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="truncate">{item.label}</span>
    </NavLink>
  );
}

function bottomClass(active: boolean) {
  return "flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[11px] " + (active ? "font-semibold text-[var(--app-primary)]" : "text-slate-500");
}

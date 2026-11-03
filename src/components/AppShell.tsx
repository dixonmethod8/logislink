import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  Truck,
  LayoutDashboard,
  PackagePlus,
  Boxes,
  Route as RouteIcon,
  Users,
  ShieldCheck,
  UserCog,
  LogOut,
  Menu,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAccount, type AppRole } from "@/hooks/useAccount";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { NotificationBell } from "@/components/NotificationBell";

type NavItem = { to: string; label: string; icon: typeof Truck; roles: AppRole[] };

const NAV: NavItem[] = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard, roles: ["customer", "driver", "company", "admin"] },
  { to: "/request", label: "New shipment", icon: PackagePlus, roles: ["customer", "company", "admin"] },
  { to: "/shipments", label: "My shipments", icon: Boxes, roles: ["customer", "driver", "company", "admin"] },
  { to: "/jobs", label: "Job board", icon: RouteIcon, roles: ["driver", "company", "admin"] },
  { to: "/fleet", label: "Fleet & drivers", icon: Users, roles: ["company", "admin"] },
  { to: "/admin", label: "Admin console", icon: ShieldCheck, roles: ["admin"] },
  { to: "/profile", label: "Account", icon: UserCog, roles: ["customer", "driver", "company", "admin"] },
];

function NavLinks({ role, onNavigate }: { role: AppRole; onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="flex flex-col gap-1">
      {NAV.filter((item) => item.roles.includes(role)).map((item) => {
        const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "border-l-2 border-sidebar-primary bg-sidebar-accent text-sidebar-primary"
                : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
            )}
          >
            <item.icon className="size-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { profile, primaryRole, user } = useAccount();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const initials = (profile?.full_name ?? user?.email ?? "TJ")
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const sidebar = (
    <div className="flex h-full flex-col gap-6 p-4">
      <Link to="/dashboard" className="flex items-center gap-2 px-2">
        <span className="grid size-9 place-items-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
          <Truck className="size-5" />
        </span>
        <span className="font-display text-lg font-bold text-sidebar-foreground">LogisLink</span>
      </Link>
      <NavLinks role={primaryRole} />
      <div className="mt-auto space-y-3">
        <div className="flex items-center gap-3 rounded-lg bg-sidebar-accent/50 p-3">
          <Avatar className="size-9">
            <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground text-xs">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-sidebar-foreground">
              {profile?.full_name ?? "Account"}
            </p>
            <p className="truncate text-xs capitalize text-sidebar-foreground/60">{primaryRole}</p>
          </div>
        </div>
        <Button variant="ghost" className="w-full justify-start text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground" onClick={() => void signOut()}>
          <LogOut className="size-4" /> Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-64 shrink-0 bg-sidebar lg:block">{sidebar}</aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b bg-surface px-4 py-3 lg:hidden">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 bg-sidebar p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              {sidebar}
            </SheetContent>
          </Sheet>
          <span className="font-display text-base font-bold">LogisLink</span>
          <span className="ml-auto"><NotificationBell /></span>
        </header>
        <div className="hidden items-center justify-between border-b bg-surface px-8 py-3 lg:flex"><span className="text-sm font-medium text-muted-foreground">Tanzania · {primaryRole === "customer" ? "Shipment workspace" : "Transport operations"}</span><div className="flex items-center gap-4"><NotificationBell /><Link to="/profile" aria-label="Account settings"><Avatar className="size-8"><AvatarFallback className="bg-primary text-primary-foreground text-xs">{initials}</AvatarFallback></Avatar></Link></div></div>
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          {profile && !profile.signature_path && (
            <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm">
              Add your signature to start requesting, quoting and signing.{" "}
              <Link to="/profile" className="font-medium underline">Add signature</Link>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}

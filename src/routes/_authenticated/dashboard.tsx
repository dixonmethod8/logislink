import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Package, Truck, Wallet, Star, TrendingUp, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/hooks/useAccount";
import { StatusBadge, VerificationBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatTzs } from "@/lib/logistics";
import { MapView } from "@/components/MapView";
import transportPhoto from "@/assets/tanzania-transport.jpg";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Overview — LogisLink" },
      { name: "description", content: "Track shipments, jobs, earnings and fleet activity." },
      { property: "og:title", content: "Overview — LogisLink" },
      { property: "og:description", content: "Your live logistics overview on LogisLink." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Package;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="surface-panel p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <Icon className="size-4 text-muted-foreground" />
      </div>
      <p className="mt-3 font-display text-2xl font-bold">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Dashboard() {
  const { user, profile, primaryRole, loading } = useAccount();

  const { data, isLoading } = useQuery({
    queryKey: ["dashboard", user?.id, primaryRole],
    enabled: Boolean(user),
    queryFn: async () => {
      const [shipments, jobs, driver, payments] = await Promise.all([
        supabase
          .from("shipments")
          .select("id, reference, status, price_tzs, budget_tzs, pickup_address, dropoff_address, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, created_at")
          .order("created_at", { ascending: false })
          .limit(6),
        supabase
          .from("shipments")
          .select("id, status")
          .in("status", ["requested", "quoted"])
          .limit(50),
        supabase
          .from("driver_profiles")
          .select("wallet_balance_tzs, rating, total_jobs, status, is_online")
          .eq("user_id", user!.id)
          .maybeSingle(),
        supabase.from("payments").select("amount_tzs, status").limit(100),
      ]);
      return {
        shipments: shipments.data ?? [],
        openJobs: jobs.data?.length ?? 0,
        driver: driver.data,
        paid: (payments.data ?? [])
          .filter((p) => p.status === "paid")
          .reduce((sum, p) => sum + p.amount_tzs, 0),
      };
    },
  });

  if (loading || isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  const isDriverish = primaryRole === "driver" || primaryRole === "company";

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">
            Karibu{profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}
          </h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
            <span className="capitalize">{primaryRole} account</span>
            <VerificationBadge status={profile?.verification ?? "unverified"} />
          </p>
        </div>
        <div className="flex gap-2">
          {isDriverish ? (
            <Button asChild variant="accent">
              <Link to="/jobs">Find loads</Link>
            </Button>
          ) : (
            <Button asChild variant="accent">
              <Link to="/request">Request transport</Link>
            </Button>
          )}
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Package}
          label={isDriverish ? "Open loads nearby" : "Active shipments"}
          value={String(
            isDriverish
              ? data?.openJobs ?? 0
              : (data?.shipments ?? []).filter(
                  (s) => !["delivered", "cancelled"].includes(s.status),
                ).length,
          )}
        />
        <StatCard
          icon={Truck}
          label="Completed trips"
          value={String(
            isDriverish
              ? data?.driver?.total_jobs ?? 0
              : (data?.shipments ?? []).filter((s) => s.status === "delivered").length,
          )}
        />
        <StatCard
          icon={isDriverish ? Wallet : TrendingUp}
          label={isDriverish ? "Wallet balance" : "Paid to date"}
          value={formatTzs(isDriverish ? data?.driver?.wallet_balance_tzs ?? 0 : data?.paid ?? 0)}
        />
        <StatCard
          icon={Star}
          label="Rating"
          value={isDriverish ? (data?.driver?.rating ?? 0).toFixed(1) : "—"}
          hint={isDriverish ? "Average of customer reviews" : "Rate drivers after delivery"}
        />
      </div>

      <section className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-lg font-semibold">{isDriverish ? "Transport overview" : "Shipment plan"}</h2><span className="text-xs text-muted-foreground">Pickup and destination overview</span></div>{data?.shipments.length ? <MapView className="h-80 w-full" markers={(data.shipments ?? []).flatMap((s) => [{ lat: s.pickup_lat, lng: s.pickup_lng, label: `${s.reference} pickup`, kind: "pickup" as const }, { lat: s.dropoff_lat, lng: s.dropoff_lng, label: `${s.reference} destination`, kind: "dropoff" as const }])} /> : <img src={transportPhoto} alt="Cargo transport in Tanzania" width={1536} height={768} className="h-64 w-full rounded-lg object-cover" />}<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{["Documents", "Transport", "Bills", "Delivery"].map((label) => <Button key={label} asChild variant="outline" className="justify-between"><Link to="/shipments">{label}<Package className="size-4" /></Link></Button>)}</div></section>

      <section className="border-t">
        <div className="flex items-center justify-between border-b p-5">
          <h2 className="font-display text-lg font-semibold">Recent activity</h2>
          <Button asChild variant="ghost" size="sm">
            <Link to={isDriverish ? "/jobs" : "/shipments"}>View all</Link>
          </Button>
        </div>
        {(data?.shipments.length ?? 0) === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            <Clock className="mx-auto mb-3 size-6" />
            Nothing here yet. {isDriverish ? "Check the job board for loads." : "Create your first shipment request."}
          </div>
        ) : (
          <ul className="divide-y">
            {data?.shipments.map((shipment) => (
              <li key={shipment.id}>
                <Link
                  to="/shipments/$id"
                  params={{ id: shipment.id }}
                  className="flex flex-wrap items-center justify-between gap-3 p-5 transition-colors hover:bg-accent/8"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{shipment.reference}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {shipment.pickup_address} → {shipment.dropoff_address}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium">
                      {formatTzs(shipment.price_tzs ?? shipment.budget_tzs)}
                    </span>
                    <StatusBadge status={shipment.status} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

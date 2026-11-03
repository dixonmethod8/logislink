import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PackagePlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/hooks/useAccount";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatTzs, vehicleLabel } from "@/lib/logistics";

export const Route = createFileRoute("/_authenticated/shipments/")({
  head: () => ({
    meta: [
      { title: "My shipments — LogisLink" },
      { name: "description", content: "All your transport requests, quotes and deliveries." },
      { property: "og:title", content: "My shipments — LogisLink" },
      { property: "og:description", content: "Every LogisLink shipment journey in one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ShipmentsList,
});

function ShipmentsList() {
  const { user } = useAccount();

  const { data, isLoading } = useQuery({
    queryKey: ["shipments", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      if (!user) return [];
      const legs = await supabase.from("shipment_legs").select("shipment_id").eq("transporter_id", user.id);
      if (legs.error) throw legs.error;
      const relayIds = [...new Set((legs.data ?? []).map((leg) => leg.shipment_id))];
      const { data, error } = await supabase
        .from("shipments")
        .select(
          "id, reference, status, pickup_address, dropoff_address, price_tzs, budget_tzs, preferred_vehicle, distance_km, created_at",
        )
        .or(`customer_id.eq.${user.id},driver_id.eq.${user.id}${relayIds.length ? `,id.in.(${relayIds.join(",")})` : ""}`)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">My shipments</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Follow every request from quote to delivery.
          </p>
        </div>
        <Button asChild>
          <Link to="/request">
            <PackagePlus className="size-4" /> New request
          </Link>
        </Button>
      </header>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (data?.length ?? 0) === 0 ? (
        <div className="surface-panel p-12 text-center">
          <p className="font-display text-lg font-semibold">No shipments yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Publish your first request and drivers will start quoting.
          </p>
          <Button asChild className="mt-5">
            <Link to="/request">Request transport</Link>
          </Button>
        </div>
      ) : (
        <ul className="grid gap-3">
          {data?.map((shipment) => (
            <li key={shipment.id} className="surface-panel">
              <Link
                to="/shipments/$id"
                params={{ id: shipment.id }}
                className="flex flex-wrap items-center justify-between gap-4 p-5 transition-colors hover:bg-accent/8"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{shipment.reference}</span>
                    <StatusBadge status={shipment.status} />
                  </div>
                  <p className="truncate text-sm text-muted-foreground">
                    {shipment.pickup_address} → {shipment.dropoff_address}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {vehicleLabel(shipment.preferred_vehicle)}
                    {shipment.distance_km ? ` · ${shipment.distance_km} km` : ""}
                  </p>
                </div>
                <span className="font-display text-lg font-semibold">
                  {formatTzs(shipment.price_tzs ?? shipment.budget_tzs)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

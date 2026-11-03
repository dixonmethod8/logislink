import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { MapPin, Navigation, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/hooks/useAccount";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatTzs, vehicleLabel } from "@/lib/logistics";
import type { Database } from "@/integrations/supabase/types";
import { RouteCostSimulation } from "@/components/RouteCostSimulation";

export const Route = createFileRoute("/_authenticated/jobs")({
  head: () => ({
    meta: [
      { title: "Transport jobs — LogisLink" },
      { name: "description", content: "Open loads near you, quotes and active trips for drivers." },
      { property: "og:title", content: "Transport jobs — LogisLink" },
      { property: "og:description", content: "Find loads and manage assigned journeys on LogisLink." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: JobBoard,
});

type ShipmentStatus = Database["public"]["Enums"]["shipment_status"];

const NEXT_STATUS: Partial<Record<ShipmentStatus, { next: ShipmentStatus; label: string }>> = {
  assigned: { next: "picked_up", label: "Confirm pickup" },
  picked_up: { next: "in_transit", label: "Start transit" },
  in_transit: { next: "delivered", label: "Mark delivered" },
};

function JobBoard() {
  const { user, profile } = useAccount();
  const queryClient = useQueryClient();
  const [quoteDrafts, setQuoteDrafts] = useState<Record<string, { price: string; eta: string }>>({});

  const driverQuery = useQuery({
    queryKey: ["driver-profile", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data } = await supabase
        .from("driver_profiles")
        .select("*")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (!data) {
        const { data: created, error } = await supabase
          .from("driver_profiles")
          .insert({ user_id: user!.id })
          .select("*")
          .single();
        if (error) throw error;
        return created;
      }
      return data;
    },
  });

  const openJobs = useQuery({
    queryKey: ["open-jobs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shipments")
        .select("*")
        .in("status", ["requested", "quoted"])
        .order("created_at", { ascending: false })
        .limit(40);
      if (error) throw error;
      return data;
    },
    refetchInterval: 20000,
  });

  const myQuotes = useQuery({
    queryKey: ["my-quotes", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quotes")
        .select("*")
        .eq("driver_id", user!.id);
      if (error) throw error;
      return data;
    },
  });

  const myJobs = useQuery({
    queryKey: ["my-jobs", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shipments")
        .select("*")
        .eq("driver_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    refetchInterval: 20000,
  });

  const vehicles = useQuery({
    queryKey: ["my-vehicles", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vehicles")
        .select("id, plate_number, category")
        .eq("owner_id", user!.id);
      if (error) throw error;
      return data;
    },
  });

  const isOnline = driverQuery.data?.is_online ?? false;

  // Stream GPS position to the active trip while online.
  useEffect(() => {
    if (!isOnline || !user || typeof navigator === "undefined" || !navigator.geolocation) return;
    const activeJob = myJobs.data?.find((job) =>
      ["assigned", "picked_up", "in_transit"].includes(job.status),
    );
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        void supabase
          .from("driver_profiles")
          .update({
            current_lat: latitude,
            current_lng: longitude,
            last_ping: new Date().toISOString(),
          })
          .eq("user_id", user.id);
        if (activeJob) {
          void supabase.from("tracking_events").insert({
            shipment_id: activeJob.id,
            driver_id: user.id,
            lat: latitude,
            lng: longitude,
            note: "Location update",
          });
        }
      },
      () => toast.error("Location permission is required while you are online"),
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [isOnline, user, myJobs.data]);

  const toggleOnline = useMutation({
    mutationFn: async (value: boolean) => {
      const { error } = await supabase
        .from("driver_profiles")
        .update({ is_online: value })
        .eq("user_id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["driver-profile", user?.id] }),
    onError: (error: Error) => toast.error(error.message),
  });

  const sendQuote = useMutation({
    mutationFn: async (shipmentId: string) => {
      const draft = quoteDrafts[shipmentId];
      const price = Number(draft?.price ?? 0);
      if (!profile?.signature_path) throw new Error("Upload your signature in Account settings before quoting");
      if (!price || price < 500) throw new Error("Enter a realistic price in TZS");
      const { error } = await supabase.from("quotes").insert({
        shipment_id: shipmentId,
        driver_id: user!.id,
        price_tzs: price,
        eta_minutes: draft?.eta ? Number(draft.eta) : null,
        vehicle_id: driverQuery.data?.active_vehicle_id ?? vehicles.data?.[0]?.id ?? null,
        company_id: driverQuery.data?.company_id ?? null,
      });
      if (error) throw error;
      await supabase.from("shipments").update({ status: "quoted" }).eq("id", shipmentId);
    },
    onSuccess: () => {
      toast.success("Quote sent to the customer");
      void queryClient.invalidateQueries({ queryKey: ["my-quotes", user?.id] });
      void queryClient.invalidateQueries({ queryKey: ["open-jobs"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const advanceStatus = useMutation({
    mutationFn: async ({ shipmentId, next }: { shipmentId: string; next: ShipmentStatus }) => {
      const { error } = await supabase
        .from("shipments")
        .update({ status: next })
        .eq("id", shipmentId);
      if (error) throw error;
      await supabase.from("tracking_events").insert({
        shipment_id: shipmentId,
        driver_id: user!.id,
        status: next,
        note:
          next === "picked_up"
            ? "Cargo picked up"
            : next === "in_transit"
              ? "Vehicle on the way"
              : "Cargo delivered",
      });
    },
    onSuccess: () => {
      toast.success("Status updated");
      void queryClient.invalidateQueries({ queryKey: ["my-jobs", user?.id] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const quotedIds = new Set((myQuotes.data ?? []).map((q) => q.shipment_id));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Job board</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Quote on open loads and manage your active trips.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-lg border px-4 py-2">
          <Navigation className={`size-4 ${isOnline ? "text-success" : "text-muted-foreground"}`} />
          <Label htmlFor="online" className="text-sm">
            {isOnline ? "Online — sharing location" : "Go online"}
          </Label>
          <Switch
            id="online"
            checked={isOnline}
            onCheckedChange={(value) => toggleOnline.mutate(value)}
          />
        </div>
      </header>

      <Tabs defaultValue="open">
        <TabsList>
          <TabsTrigger value="open">Open loads</TabsTrigger>
          <TabsTrigger value="mine">My trips</TabsTrigger>
        </TabsList>

        <TabsContent value="open" className="mt-6 space-y-3">
          {openJobs.isLoading ? (
            <Skeleton className="h-40" />
          ) : (openJobs.data?.length ?? 0) === 0 ? (
            <div className="surface-panel p-10 text-center text-sm text-muted-foreground">
              No open loads right now. Stay online — new requests appear instantly.
            </div>
          ) : (
            openJobs.data?.map((job) => (
              <article key={job.id} className="surface-panel space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{job.reference}</span>
                      <StatusBadge status={job.status} />
                    </div>
                    <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
                      <MapPin className="mt-0.5 size-3.5 shrink-0" />
                      <span>
                        {job.pickup_address} → {job.dropoff_address}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {job.cargo_description} · {vehicleLabel(job.preferred_vehicle)}
                      {job.distance_km ? ` · ${job.distance_km} km` : ""}
                      {job.weight_kg ? ` · ${job.weight_kg} kg` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-lg font-semibold">
                      {formatTzs(job.budget_tzs)}
                    </p>
                    <p className="text-xs text-muted-foreground">customer budget</p>
                  </div>
                </div>

                {quotedIds.has(job.id) ? (
                  <p className="text-sm font-medium text-success">Quote submitted</p>
                ) : (
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Your price (TZS)</Label>
                      <Input
                        className="w-40"
                        type="number"
                        value={quoteDrafts[job.id]?.price ?? ""}
                        onChange={(e) =>
                          setQuoteDrafts((current) => ({
                            ...current,
                            [job.id]: {
                              price: e.target.value,
                              eta: current[job.id]?.eta ?? "",
                            },
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">ETA (minutes)</Label>
                      <Input
                        className="w-32"
                        type="number"
                        value={quoteDrafts[job.id]?.eta ?? ""}
                        onChange={(e) =>
                          setQuoteDrafts((current) => ({
                            ...current,
                            [job.id]: {
                              price: current[job.id]?.price ?? "",
                              eta: e.target.value,
                            },
                          }))
                        }
                      />
                    </div>
                    <Button
                      disabled={sendQuote.isPending}
                      onClick={() => sendQuote.mutate(job.id)}
                    >
                      {sendQuote.isPending && <Loader2 className="size-4 animate-spin" />} Send
                      quote
                    </Button>
                  </div>
                )}
              </article>
            ))
          )}
        </TabsContent>

        <TabsContent value="mine" className="mt-6 space-y-3">
          {(myJobs.data?.length ?? 0) === 0 ? (
            <div className="surface-panel p-10 text-center text-sm text-muted-foreground">
              No assigned trips yet.
            </div>
          ) : (
            myJobs.data?.map((job) => {
              const step = NEXT_STATUS[job.status];
              return (
                <article key={job.id} className="surface-panel flex flex-wrap items-center justify-between gap-4 p-5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        to="/shipments/$id"
                        params={{ id: job.id }}
                        className="font-semibold hover:underline"
                      >
                        {job.reference}
                      </Link>
                      <StatusBadge status={job.status} />
                    </div>
                    <p className="truncate text-sm text-muted-foreground">
                      {job.pickup_address} → {job.dropoff_address}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-medium">{formatTzs(job.price_tzs)}</span>
                    {step && (
                      <Button
                        size="sm"
                        disabled={advanceStatus.isPending}
                        onClick={() =>
                          advanceStatus.mutate({ shipmentId: job.id, next: step.next })
                        }
                      >
                        {step.label}
                      </Button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </TabsContent>
      </Tabs>
      <RouteCostSimulation />
    </div>
  );
}

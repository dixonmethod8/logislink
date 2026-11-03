import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2, Route as RouteIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/hooks/useAccount";
import { LocationPicker, type PickedLocation } from "@/components/LocationPicker";
import { MapView } from "@/components/MapView";
import { computeRoute, type RouteInfo } from "@/lib/maps.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { VEHICLE_CATEGORIES, formatTzs } from "@/lib/logistics";
import { calculatePrice } from "@/lib/pricing";
import type { Database } from "@/integrations/supabase/types";
import { z } from "zod";

export const Route = createFileRoute("/_authenticated/request")({
  validateSearch: z.object({ repeat: z.string().uuid().optional() }),
  head: () => ({
    meta: [
      { title: "Request transport — LogisLink" },
      {
        name: "description",
        content: "Create a shipment request with live route distance and instant driver quotes.",
      },
      { property: "og:title", content: "Request transport — LogisLink" },
      { property: "og:description", content: "Book verified transport anywhere in Tanzania." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RequestTransport,
});

type VehicleCategory = Database["public"]["Enums"]["vehicle_category"];
type Urgency = Database["public"]["Enums"]["urgency_level"];

function RequestTransport() {
  const { repeat } = Route.useSearch();
  const { user, profile } = useAccount();
  const navigate = useNavigate();
  const route = useServerFn(computeRoute);

  const [pickup, setPickup] = useState<PickedLocation | null>(null);
  const [dropoff, setDropoff] = useState<PickedLocation | null>(null);
  const [routeInfo, setRouteInfo] = useState<RouteInfo | null>(null);
  const [routing, setRouting] = useState(false);

  const [category, setCategory] = useState<VehicleCategory>("pickup");
  const [urgency, setUrgency] = useState<Urgency>("standard");
  const [cargo, setCargo] = useState("");
  const [weight, setWeight] = useState("");
  const [dimensions, setDimensions] = useState("");
  const [instructions, setInstructions] = useState("");
  const [budget, setBudget] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  const [journeyType, setJourneyType] = useState("domestic");
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!repeat || !user) return;
    let active = true;
    void supabase.from("shipments").select("*").eq("id", repeat).eq("customer_id", user.id).single().then(({ data, error }) => {
      if (!active) return;
      if (error || !data) { toast.error("Could not load the original shipment"); return; }
      setPickup({ address: data.pickup_address, lat: data.pickup_lat, lng: data.pickup_lng });
      setDropoff({ address: data.dropoff_address, lat: data.dropoff_lat, lng: data.dropoff_lng });
      setCargo(data.cargo_description); setWeight(data.weight_kg?.toString() ?? ""); setDimensions(data.dimensions ?? ""); setCategory(data.preferred_vehicle ?? "pickup"); setJourneyType(data.journey_type); setInstructions(data.special_instructions ?? ""); setCopied(true);
      // Identity, approvals, references, signatures, payment and accepted quotes are never copied.
    });
    return () => { active = false; };
  }, [repeat, user]);

  useEffect(() => {
    if (!pickup || !dropoff) {
      setRouteInfo(null);
      return;
    }
    setRouting(true);
    route({
      data: {
        originLat: pickup.lat,
        originLng: pickup.lng,
        destLat: dropoff.lat,
        destLng: dropoff.lng,
      },
    })
      .then((info) => {
        setRouteInfo(info);
        setBudget((current) => current || String(calculatePrice({ category, distanceKm: info.distanceKm, weightKg: Number(weight) || 0, urgency }).total));
      })
      .catch((error: Error) => toast.error(error.message))
      .finally(() => setRouting(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickup, dropoff]);

  const breakdown = routeInfo ? calculatePrice({ category, distanceKm: routeInfo.distanceKm, weightKg: Number(weight) || 0, urgency }) : null;
  const suggested = breakdown?.total ?? null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!profile?.signature_path) {
      toast.error("Upload your signature in Account settings before requesting transport");
      return;
    }
    if (!user) return;
    if (!pickup || !dropoff) {
      toast.error("Choose both pickup and drop-off locations");
      return;
    }
    if (cargo.trim().length < 3) {
      toast.error("Describe the cargo");
      return;
    }

    setSubmitting(true);
    const { data, error } = await supabase
      .from("shipments")
      .insert({
        customer_id: user.id,
        pickup_address: pickup.address,
        pickup_lat: pickup.lat,
        pickup_lng: pickup.lng,
        dropoff_address: dropoff.address,
        dropoff_lat: dropoff.lat,
        dropoff_lng: dropoff.lng,
        cargo_description: cargo.trim(),
        weight_kg: weight ? Number(weight) : null,
        dimensions: dimensions.trim() || null,
        special_instructions: instructions.trim() || null,
        preferred_vehicle: category,
        urgency,
        budget_tzs: budget ? Number(budget) : null,
        distance_km: routeInfo?.distanceKm ?? null,
        duration_minutes: routeInfo?.durationMinutes ?? null,
        scheduled_for: scheduledFor ? new Date(scheduledFor).toISOString() : null,
        journey_type: journeyType,
        status: "requested",
      })
      .select("id, reference")
      .single();
    setSubmitting(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    await supabase.from("tracking_events").insert({
      shipment_id: data.id,
      status: "requested",
      note: "Shipment request published to drivers",
    });

    const requirementRows = [
      { shipment_id: data.id, title: "Cargo ownership or supplier evidence", category: "evidence", guidance: "Upload an invoice, receipt, packing list, or another document showing the cargo source." },
      { shipment_id: data.id, title: "Transport agreement", category: "agreement", guidance: "Customer and assigned transporter sign after a quote is accepted." },
      ...(journeyType === "regional_road" ? [{ shipment_id: data.id, title: "Border and customs documents", category: "authority", guidance: "Requirements depend on the corridor and cargo. LogisLink records evidence but does not issue customs release." }] : []),
      ...(journeyType === "sea" || journeyType === "air" ? [{ shipment_id: data.id, title: "Carrier booking and release records", category: "carrier", guidance: "Upload records issued by the contracted carrier or authorised agent." }] : []),
      ...(journeyType === "obtaining_goods" ? [{ shipment_id: data.id, title: "Purchase authority and supplier invoice", category: "evidence", guidance: "Confirm who may purchase or collect the goods and the approved spending limit." }] : []),
    ];
    await supabase.from("shipment_requirements").insert(requirementRows);

    toast.success(`Request ${data.reference} published`);
    navigate({ to: "/shipments/$id", params: { id: data.id } });
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-2xl font-bold">Request transport</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Verified drivers nearby will send you quotes within minutes.
        </p>
      </header>
      {copied && <p className="border-l-2 border-accent bg-accent/10 p-3 text-sm">New request from a previous shipment. Check the cargo and route; prices and requirements are recalculated. Old references, approvals and payments are not copied.</p>}

      <form className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]" onSubmit={submit}>
        <div className="space-y-6">
          <section className="surface-panel space-y-4 p-5">
            <h2 className="font-display text-base font-semibold">Route</h2>
            <LocationPicker label="Pickup (your current location by default)" autoLocate={!repeat} value={pickup} onChange={setPickup} />
            <LocationPicker label="Drop-off" value={dropoff} onChange={setDropoff} />
            <div className="flex items-center gap-3 rounded-lg bg-secondary/60 px-4 py-3 text-sm">
              <RouteIcon className="size-4 text-muted-foreground" />
              {routing ? (
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" /> Calculating road distance…
                </span>
              ) : routeInfo ? (
                <span>
                  <strong>{routeInfo.distanceKm} km</strong> · about{" "}
                  {Math.floor(routeInfo.durationMinutes / 60) > 0
                    ? `${Math.floor(routeInfo.durationMinutes / 60)} h `
                    : ""}
                  {routeInfo.durationMinutes % 60} min drive
                </span>
              ) : (
                <span className="text-muted-foreground">
                  Select both locations to see distance and travel time.
                </span>
              )}
            </div>
          </section>

          <section className="surface-panel space-y-4 p-5">
            <h2 className="font-display text-base font-semibold">Cargo</h2>
            <div className="space-y-2">
              <Label htmlFor="cargo">What are you sending?</Label>
              <Input
                id="cargo"
                value={cargo}
                onChange={(e) => setCargo(e.target.value)}
                placeholder="e.g. 40 bags of cement"
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="weight">Weight (kg)</Label>
                <Input
                  id="weight"
                  type="number"
                  min="0"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="dimensions">Dimensions</Label>
                <Input
                  id="dimensions"
                  value={dimensions}
                  onChange={(e) => setDimensions(e.target.value)}
                  placeholder="2m x 1m x 1m"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="instructions">Special instructions</Label>
              <Textarea
                id="instructions"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Loading help needed, fragile goods, gate code…"
              />
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="surface-panel space-y-4 p-5">
            <h2 className="font-display text-base font-semibold">Vehicle & timing</h2>
            <div className="space-y-2">
              <Label>Journey type</Label>
              <Select value={journeyType} onValueChange={setJourneyType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="domestic">Domestic Tanzania</SelectItem>
                  <SelectItem value="regional_road">Regional road corridor</SelectItem>
                  <SelectItem value="sea">Sea or lake freight</SelectItem>
                  <SelectItem value="air">Air freight</SelectItem>
                  <SelectItem value="obtaining_goods">Obtain goods for me</SelectItem>
                </SelectContent>
              </Select>
              {journeyType !== "domestic" && <p className="text-xs text-muted-foreground">External carrier, border and authority checks remain subject to manual review until approved connections are available.</p>}
            </div>
            <div className="space-y-2">
              <Label>Preferred vehicle</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as VehicleCategory)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {VEHICLE_CATEGORIES.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Urgency</Label>
              <Select value={urgency} onValueChange={(v) => setUrgency(v as Urgency)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="standard">Standard</SelectItem>
                  <SelectItem value="express">Express</SelectItem>
                  <SelectItem value="scheduled">Scheduled</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {urgency === "scheduled" && (
              <div className="space-y-2">
                <Label htmlFor="schedule">Pickup time</Label>
                <Input
                  id="schedule"
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="budget">Your budget (TZS)</Label>
              <Input
                id="budget"
                type="number"
                min="0"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              />
              {suggested && (
                <div className="rounded-lg bg-muted/50 p-3 text-xs">
                  <p className="font-semibold">Estimated charge: {formatTzs(suggested)}</p>
                  <ul className="mt-2 space-y-1 text-muted-foreground">{breakdown?.lines.map((line) => <li key={line.label} className="flex justify-between gap-3"><span>{line.label} · {line.detail}</span><span>{formatTzs(line.amount)}</span></li>)}</ul>
                  <div className="mt-2 flex justify-between border-t pt-2"><span>LogisLink service fee ({Math.round((breakdown?.commission ?? 0) / (breakdown?.subtotal || 1) * 100)}%)</span><span>{formatTzs(breakdown?.commission)}</span></div>
                  <div className="mt-1 flex justify-between"><span>Estimated transporter payout</span><span>{formatTzs(breakdown?.driverPayout)}</span></div>
                </div>
              )}
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting && <Loader2 className="size-4 animate-spin" />} Publish request
            </Button>
          </section>

          <MapView
            className="h-72 w-full"
            polyline={routeInfo?.polyline ?? null}
            markers={[
              ...(pickup ? [{ ...pickup, kind: "pickup" as const, label: "Pickup" }] : []),
              ...(dropoff ? [{ ...dropoff, kind: "dropoff" as const, label: "Drop-off" }] : []),
            ]}
          />
        </div>
      </form>
    </div>
  );
}

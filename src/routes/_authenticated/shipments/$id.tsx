import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Star, Truck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/hooks/useAccount";
import { MapView } from "@/components/MapView";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatTzs, PAYMENT_METHODS, vehicleLabel } from "@/lib/logistics";
import { initiatePayment, confirmSimulatedPayment } from "@/lib/payments.functions";
import { downloadReceipt } from "@/lib/receipt";
import { TrackingLabel } from "@/components/TrackingLabel";
import { TransportAgreement } from "@/components/TransportAgreement";
import { RelayLegs } from "@/components/RelayLegs";
import { ShipmentWorkspace } from "@/components/ShipmentWorkspace";
import { ShipmentIssueHelp } from "@/components/ShipmentIssueHelp";
import transportPhoto from "@/assets/tanzania-transport.jpg";

export const Route = createFileRoute("/_authenticated/shipments/$id")({
  head: () => ({
    meta: [
      { title: "Shipment tracking — LogisLink" },
      { name: "description", content: "Live map tracking, quotes and payment for your shipment." },
      { property: "og:title", content: "Shipment tracking — LogisLink" },
      { property: "og:description", content: "Follow your cargo in real time across Tanzania." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ShipmentDetail,
});

function ShipmentDetail() {
  const { id } = Route.useParams();
  const { user } = useAccount();
  const queryClient = useQueryClient();
  const pay = useServerFn(initiatePayment);
  const confirmSim = useServerFn(confirmSimulatedPayment);
  const [simPaymentId, setSimPaymentId] = useState<string | null>(null);
  const [pin, setPin] = useState("");

  const [method, setMethod] = useState("mpesa");
  const [payPhone, setPayPhone] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const shipmentQuery = useQuery({
    queryKey: ["shipment", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("shipments").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
    refetchInterval: 15000,
  });

  const quotesQuery = useQuery({
    queryKey: ["quotes", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quotes")
        .select("*")
        .eq("shipment_id", id)
        .order("price_tzs", { ascending: true });
      if (error) throw error;
      return data;
    },
    refetchInterval: 15000,
  });

  const eventsQuery = useQuery({
    queryKey: ["tracking", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tracking_events")
        .select("*")
        .eq("shipment_id", id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    refetchInterval: 10000,
  });

  const paymentsQuery = useQuery({
    queryKey: ["payments", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payments")
        .select("*")
        .eq("shipment_id", id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    refetchInterval: 10000,
  });

  useEffect(() => {
    const channel = supabase
      .channel(`shipment-${id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tracking_events", filter: `shipment_id=eq.${id}` },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["tracking", id] });
          void queryClient.invalidateQueries({ queryKey: ["shipment", id] });
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "quotes", filter: `shipment_id=eq.${id}` },
        () => queryClient.invalidateQueries({ queryKey: ["quotes", id] }),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id, queryClient]);

  const acceptQuote = useMutation({
    mutationFn: async (quoteId: string) => {
      const quote = quotesQuery.data?.find((q) => q.id === quoteId);
      if (!quote) throw new Error("Quote not found");
      const { error } = await supabase
        .from("shipments")
        .update({
          status: "assigned",
          driver_id: quote.driver_id,
          vehicle_id: quote.vehicle_id,
          accepted_quote_id: quote.id,
          price_tzs: quote.price_tzs,
        })
        .eq("id", id);
      if (error) throw error;
      await supabase.from("quotes").update({ status: "accepted" }).eq("id", quote.id);
      await supabase
        .from("quotes")
        .update({ status: "rejected" })
        .eq("shipment_id", id)
        .neq("id", quote.id);
      await supabase.from("tracking_events").insert({
        shipment_id: id,
        status: "assigned",
        driver_id: quote.driver_id,
        note: "Quote accepted — driver assigned",
      });
    },
    onSuccess: () => {
      toast.success("Quote accepted. Your driver has been notified.");
      void queryClient.invalidateQueries({ queryKey: ["shipment", id] });
      void queryClient.invalidateQueries({ queryKey: ["quotes", id] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const startPayment = useMutation({
    mutationFn: async () => {
      const payload = {
        shipmentId: id,
        method: method as "mpesa",
        origin: window.location.origin,
        ...(payPhone.trim() ? { phone: payPhone.trim() } : {}),
      };
      return pay({ data: payload });
    },
    onSuccess: (result) => {
      if (result.checkoutUrl) {
        window.location.href = result.checkoutUrl;
        return;
      }
      if (result.simulated) {
        setSimPaymentId(result.paymentId);
        toast.message("Simulation mode: enter any 4-digit PIN to approve.");
        return;
      }
      toast.success("Check your phone and approve the payment prompt.");
      void queryClient.invalidateQueries({ queryKey: ["payments", id] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const submitReview = useMutation({
    mutationFn: async () => {
      const shipment = shipmentQuery.data;
      if (!shipment?.driver_id || !user) throw new Error("No driver to review");
      const { error } = await supabase.from("reviews").insert({
        shipment_id: id,
        driver_id: shipment.driver_id,
        reviewer_id: user.id,
        rating,
        comment: comment.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => toast.success("Thanks for rating your driver"),
    onError: (error: Error) => toast.error(error.message),
  });

  const shipment = shipmentQuery.data;
  const vehiclePing = useMemo(
    () => eventsQuery.data?.find((event) => event.lat !== null && event.lng !== null),
    [eventsQuery.data],
  );

  if (shipmentQuery.isLoading || !shipment) {
    return <Skeleton className="h-96" />;
  }

  const paid = paymentsQuery.data?.some((p) => p.status === "paid");
  const isCustomer = shipment.customer_id === user?.id;

  return (
    <div className="space-y-6">
      <Link
        to="/shipments"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> All shipments
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-2xl font-bold">{shipment.reference}</h1>
            <StatusBadge status={shipment.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {shipment.cargo_description} · {vehicleLabel(shipment.preferred_vehicle)}
            {shipment.distance_km ? ` · ${shipment.distance_km} km` : ""}
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-bold">
            {formatTzs(shipment.price_tzs ?? shipment.budget_tzs)}
          </p>
          <p className="text-xs text-muted-foreground">
            {paid ? "Payment received" : shipment.price_tzs ? "Agreed price" : "Your budget"}
          </p>
        </div>
      </header>

      <div className="relative h-40 overflow-hidden rounded-lg"><img src={transportPhoto} alt="Cargo truck on a Tanzanian road" className="h-full w-full object-cover" width={1536} height={768} /><span className="absolute bottom-3 left-4 bg-sidebar px-3 py-1 text-sm font-medium text-sidebar-foreground">One shipment · One continuous journey</span></div>
      {isCustomer && <Button variant="outline" asChild><Link to="/request" search={{ repeat: id }}>Repeat shipment</Link></Button>}
      <ShipmentWorkspace shipmentId={id} status={shipment.status} journeyType={shipment.journey_type} price={shipment.price_tzs ?? shipment.budget_tzs} paid={Boolean(paid)} isCustomer={isCustomer} reference={shipment.reference} trackingCode={shipment.tracking_code} pickup={shipment.pickup_address} dropoff={shipment.dropoff_address} cargo={shipment.cargo_description} />

      <div id="shipment-tracking" className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-6">
          <MapView
            className="h-80 w-full"
            markers={[
              {
                lat: shipment.pickup_lat,
                lng: shipment.pickup_lng,
                label: "Pickup",
                kind: "pickup",
              },
              {
                lat: shipment.dropoff_lat,
                lng: shipment.dropoff_lng,
                label: "Drop-off",
                kind: "dropoff",
              },
              ...(vehiclePing?.lat && vehiclePing?.lng
                ? [
                    {
                      lat: vehiclePing.lat,
                      lng: vehiclePing.lng,
                      label: "Vehicle",
                      kind: "vehicle" as const,
                    },
                  ]
                : []),
            ]}
          />

          <section className="surface-panel p-5">
            <h2 className="font-display text-base font-semibold">Tracking timeline</h2>
            <ol className="mt-4 space-y-4">
              {(eventsQuery.data ?? []).map((event) => (
                <li key={event.id} className="flex gap-3">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" />
                  <div>
                    <p className="text-sm font-medium">
                      {event.note ?? event.status ?? "Update"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(event.created_at).toLocaleString("en-GB")}
                    </p>
                  </div>
                </li>
              ))}
              {(eventsQuery.data?.length ?? 0) === 0 && (
                <li className="text-sm text-muted-foreground">No updates yet.</li>
              )}
            </ol>
          </section>
        </div>

        <div className="space-y-6">
          {isCustomer && shipment.status === "requested" && (
            <section className="surface-panel p-5">
              <h2 className="font-display text-base font-semibold">
                Quotes ({quotesQuery.data?.length ?? 0})
              </h2>
              <div className="mt-4 space-y-3">
                {(quotesQuery.data ?? []).map((quote) => (
                  <div key={quote.id} className="rounded-lg border p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-lg font-semibold">
                        {formatTzs(quote.price_tzs)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        ETA {quote.eta_minutes ?? "—"} min
                      </span>
                    </div>
                    {quote.message && (
                      <p className="mt-2 text-sm text-muted-foreground">{quote.message}</p>
                    )}
                    <Button
                      size="sm"
                      className="mt-3 w-full"
                      disabled={acceptQuote.isPending}
                      onClick={() => acceptQuote.mutate(quote.id)}
                    >
                      Accept quote
                    </Button>
                  </div>
                ))}
                {(quotesQuery.data?.length ?? 0) === 0 && (
                  <p className="text-sm text-muted-foreground">
                    Waiting for drivers to respond — this usually takes a few minutes.
                  </p>
                )}
              </div>
            </section>
          )}

          {isCustomer && shipment.price_tzs && !paid && (
            <section className="surface-panel space-y-4 p-5">
              <h2 className="font-display text-base font-semibold">Pay for this trip</h2>
              <div className="space-y-2">
                <Label>Payment method</Label>
                <Select value={method} onValueChange={setMethod}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="pay-phone">Mobile money number</Label>
                <Input
                  id="pay-phone"
                  placeholder="0754 000 000"
                  value={payPhone}
                  onChange={(e) => setPayPhone(e.target.value)}
                />
              </div>
              <Button
                className="w-full"
                disabled={startPayment.isPending}
                onClick={() => startPayment.mutate()}
              >
                {startPayment.isPending && <Loader2 className="size-4 animate-spin" />}
                Pay {formatTzs(shipment.price_tzs)}
              </Button>
              {simPaymentId && (
                <div className="space-y-2 rounded-lg border border-dashed p-3">
                  <p className="text-xs text-muted-foreground">
                    Simulated mobile-money prompt — no real money moves until merchant credentials are added.
                  </p>
                  <Label htmlFor="sim-pin">Mobile money PIN</Label>
                  <Input id="sim-pin" inputMode="numeric" maxLength={4} type="password" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
                  <Button
                    className="w-full"
                    disabled={pin.length !== 4}
                    onClick={() =>
                      confirmSim({ data: { paymentId: simPaymentId, pin } })
                        .then(() => {
                          toast.success("Payment confirmed");
                          setSimPaymentId(null);
                          setPin("");
                          void queryClient.invalidateQueries({ queryKey: ["payments", id] });
                        })
                        .catch((e: Error) => toast.error(e.message))
                    }
                  >
                    Approve payment
                  </Button>
                </div>
              )}
              {(paymentsQuery.data?.length ?? 0) > 0 && (
                <p className="text-xs text-muted-foreground">
                  Last attempt: {paymentsQuery.data?.[0]?.status}
                </p>
              )}
            </section>
          )}

          {paid && (
            <section className="surface-panel p-5">
              <p className="flex items-center gap-2 text-sm font-medium text-success">
                <Truck className="size-4" /> Payment confirmed
              </p>
              {(() => {
                const receipt = paymentsQuery.data?.find((p) => p.status === "paid");
                return receipt ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() =>
                      void downloadReceipt({
                        reference: shipment.reference,
                        trackingCode: shipment.tracking_code ?? null,
                        pickup: shipment.pickup_address,
                        dropoff: shipment.dropoff_address,
                        amountTzs: receipt.amount_tzs,
                        method: receipt.method,
                        provider: receipt.provider ?? "",
                        paidAt: receipt.updated_at ?? receipt.created_at,
                        paymentId: receipt.id,
                      })
                    }
                  >
                    Download receipt (PDF)
                  </Button>
                ) : null;
              })()}
            </section>
          )}

          {isCustomer && shipment.status === "delivered" && (
            <section className="surface-panel space-y-3 p-5">
              <h2 className="font-display text-base font-semibold">Rate your driver</h2>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button key={value} type="button" onClick={() => setRating(value)}>
                    <Star
                      className={`size-6 ${value <= rating ? "fill-accent text-accent" : "text-muted-foreground"}`}
                    />
                  </button>
                ))}
              </div>
              <Textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="How was the service?"
              />
              <Button
                className="w-full"
                disabled={submitReview.isPending}
                onClick={() => submitReview.mutate()}
              >
                Submit review
              </Button>
            </section>
          )}

          <section className="surface-panel space-y-3 p-5 text-sm">
            <h2 className="font-display text-base font-semibold">Details</h2>
            <Detail label="Pickup" value={shipment.pickup_address} />
            <Detail label="Drop-off" value={shipment.dropoff_address} />
            <Detail label="Weight" value={shipment.weight_kg ? `${shipment.weight_kg} kg` : "—"} />
            <Detail label="Dimensions" value={shipment.dimensions ?? "—"} />
            <Detail label="Urgency" value={shipment.urgency} />
            <Detail label="Notes" value={shipment.special_instructions ?? "—"} />
          </section>
        </div>
      </div>

      <TrackingLabel trackingCode={shipment.tracking_code} reference={shipment.reference} pickup={shipment.pickup_address} dropoff={shipment.dropoff_address} cargo={shipment.cargo_description} weightKg={shipment.weight_kg} />
      {(shipment.driver_id || shipment.price_tzs) && <TransportAgreement shipmentId={id} />}
      <RelayLegs shipmentId={id} trackingCode={shipment.tracking_code} isCustomer={isCustomer} pickupLabel={shipment.pickup_address} dropoffLabel={shipment.dropoff_address} />
      {isCustomer && <ShipmentIssueHelp key={id} shipmentId={id} />}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium capitalize">{value}</span>
    </div>
  );
}

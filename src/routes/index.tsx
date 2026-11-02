import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Truck,
  MapPin,
  ShieldCheck,
  Smartphone,
  Timer,
  BadgeCheck,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { VEHICLE_CATEGORIES } from "@/lib/logistics";
import transportPhoto from "@/assets/tanzania-transport.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Tujuane — Continuous Cargo Journeys Across Tanzania" },
      {
        name: "description",
        content:
          "Tujuane connects Tanzanian customers with transporters through one shipment record, live tracking, handovers and recorded payments.",
      },
      { property: "og:title", content: "Tujuane — Tanzania Logistics Marketplace" },
      {
        property: "og:description",
        content:
          "Plan cargo journeys, share tracking and review documents with clearly labelled payment simulations.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const STEPS = [
  {
    icon: MapPin,
    title: "Tell us the route",
    body: "Pick up and drop off anywhere in Tanzania with real Google Maps addresses and live distance.",
  },
  {
    icon: Timer,
    title: "Compare real quotes",
    body: "Verified drivers and transport companies bid on your load. Accept the price and ETA that suit you.",
  },
  {
    icon: Smartphone,
    title: "Review the bill",
    body: "See itemised estimates and recorded payments. Simulation mode is clearly labelled; live payments require an approved provider.",
  },
  {
    icon: ShieldCheck,
    title: "Track to delivery",
    body: "Follow the vehicle on the map, get status updates and rate the driver when the cargo arrives.",
  },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b bg-surface/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <span className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
              <Truck className="size-5" />
            </span>
            <span className="font-display text-lg font-bold">Tujuane</span>
          </span>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost">
              <Link to="/auth">Sign in</Link>
            </Button>
            <Button asChild>
              <Link to="/auth" search={{ mode: "signup" }}>
                Get started
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <section className="transport-cover relative isolate overflow-hidden bg-sidebar">
        <img src={transportPhoto} alt="Cargo truck travelling through Tanzania" width={1536} height={768} className="absolute inset-0 h-full w-full object-cover" />
        <div className="relative z-10 mx-auto max-w-6xl px-4 py-16 sm:py-20">
          <div className="max-w-xl text-sidebar-foreground">
            <span className="inline-flex items-center gap-2 text-xs font-medium">
              <BadgeCheck className="size-3.5 text-accent" /> Tanzania · Continuous cargo journeys
            </span>
            <h1 className="mt-5 text-4xl font-bold leading-tight sm:text-5xl">
              Tujuane
            </h1>
            <p className="mt-4 max-w-md text-lg text-sidebar-foreground">
              Your shipment, from preparation to delivery. Compare transporter quotes, keep your documents together, and follow every handover.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" variant="accent">
                <Link to="/auth" search={{ mode: "signup", role: "customer" }}>
                  Request transport <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-sidebar-foreground/30 bg-sidebar/40 text-sidebar-foreground hover:bg-sidebar-accent"
              >
                <Link to="/auth" search={{ mode: "signup", role: "driver" }}>
                  Drive & earn
                </Link>
              </Button>
            </div>
            <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 text-sidebar-foreground">
              {[
                ["16", "Vehicle classes"],
                ["1", "Shipment record"],
                ["1", "Continuous timeline"],
              ].map(([value, label]) => (
                <div key={label}>
                  <dt className="font-display text-2xl font-bold">{value}</dt>
                  <dd className="text-xs text-sidebar-foreground/80">{label}</dd>
                </div>
              ))}
            </dl>
          </div>

        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="font-display text-3xl font-bold">How a delivery runs</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Every step stays inside one Tujuane shipment record — one code, one timeline, every handover.
        </p>
        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <article key={step.title} className="surface-panel p-5">
              <span className="grid size-10 place-items-center rounded-lg bg-accent/15 text-accent-foreground">
                <step.icon className="size-5" />
              </span>
              <p className="mt-4 text-xs font-semibold text-muted-foreground">
                STEP {index + 1}
              </p>
              <h3 className="mt-1 text-base font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{step.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y bg-secondary/50">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 md:grid-cols-3">
          {[
            {
              title: "For customers",
              body: "Individuals, shops, farms and construction sites booking transport on demand.",
              cta: "customer" as const,
            },
            {
              title: "For drivers",
              body: "Own a boda, pickup or truck? Get verified, receive nearby jobs and grow your rating.",
              cta: "driver" as const,
            },
            {
              title: "For companies",
              body: "Manage your fleet, assign drivers, quote in bulk and track every vehicle live.",
              cta: "company" as const,
            },
          ].map((card) => (
            <div key={card.title} className="surface-panel flex flex-col p-6">
              <h3 className="font-display text-xl font-semibold">{card.title}</h3>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">{card.body}</p>
              <Button asChild variant="outline" className="mt-5 w-fit">
                <Link to="/auth" search={{ mode: "signup", role: card.cta }}>
                  Create account
                </Link>
              </Button>
            </div>
          ))}
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-10 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <span>© {new Date().getFullYear()} Tujuane Tanzania</span>
        <span>Dar es Salaam · Arusha · Mwanza · Dodoma · Mbeya</span>
      </footer>
    </div>
  );
}

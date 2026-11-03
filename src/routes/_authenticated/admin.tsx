import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ShieldCheck, Users, Truck, Banknote } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/hooks/useAccount";
import { AdminCompliance } from "@/components/AdminCompliance";
import { VerificationBadge, StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatTzs, COMMISSION_RATE, vehicleLabel } from "@/lib/logistics";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Operations — LogisLink" },
      { name: "description", content: "Verify drivers, vehicles and companies, monitor revenue." },
      { property: "og:title", content: "Operations — LogisLink" },
      { property: "og:description", content: "Platform operations for LogisLink Tanzania." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminConsole,
});

function AdminConsole() {
  const { isAdmin, loading } = useAccount();
  const queryClient = useQueryClient();

  const stats = useQuery({
    queryKey: ["admin-stats"],
    enabled: isAdmin,
    queryFn: async () => {
      const [profiles, shipments, vehicles, payments] = await Promise.all([
        supabase.from("profiles").select("id, full_name, phone, verification, city, created_at"),
        supabase.from("shipments").select("id, reference, status, price_tzs, created_at"),
        supabase.from("vehicles").select("*"),
        supabase.from("payments").select("amount_tzs, status"),
      ]);
      const revenue = (payments.data ?? [])
        .filter((p) => p.status === "paid")
        .reduce((sum, p) => sum + p.amount_tzs, 0);
      return {
        profiles: profiles.data ?? [],
        shipments: shipments.data ?? [],
        vehicles: vehicles.data ?? [],
        revenue,
      };
    },
  });

  const companies = useQuery({
    queryKey: ["admin-companies"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data } = await supabase.from("companies").select("*");
      return data ?? [];
    },
  });

  const drivers = useQuery({
    queryKey: ["admin-drivers"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data } = await supabase
        .from("driver_profiles")
        .select("user_id, status, license_number, rating, total_jobs");
      return data ?? [];
    },
  });

  const verify = useMutation({
    mutationFn: async ({
      table,
      id,
      status,
    }: {
      table: "profiles" | "vehicles" | "companies" | "driver_profiles";
      id: string;
      status: "verified" | "rejected";
    }) => {
      const result =
        table === "profiles"
          ? await supabase.from("profiles").update({ verification: status }).eq("id", id)
          : table === "vehicles"
            ? await supabase.from("vehicles").update({ status }).eq("id", id)
            : table === "companies"
              ? await supabase.from("companies").update({ status }).eq("id", id)
              : await supabase.from("driver_profiles").update({ status }).eq("user_id", id);
      if (result.error) throw result.error;
    },

    onSuccess: () => {
      toast.success("Verification updated");
      void queryClient.invalidateQueries();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (loading) return <Skeleton className="h-72" />;
  if (!isAdmin) {
    return (
      <div className="surface-panel p-10 text-center">
        <ShieldCheck className="mx-auto size-6 text-muted-foreground" />
        <p className="mt-3 font-display text-lg font-semibold">Admins only</p>
        <p className="text-sm text-muted-foreground">
          Your account does not have platform administrator access.
        </p>
      </div>
    );
  }

  const revenue = stats.data?.revenue ?? 0;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-2xl font-bold">Admin console</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Verify participants and monitor marketplace health.
        </p>
      </header>

      <AdminCompliance />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: Users, label: "Registered users", value: String(stats.data?.profiles.length ?? 0) },
          { icon: Truck, label: "Vehicles", value: String(stats.data?.vehicles.length ?? 0) },
          {
            icon: ShieldCheck,
            label: "Shipments",
            value: String(stats.data?.shipments.length ?? 0),
          },
          {
            icon: Banknote,
            label: `Commission (${Math.round(COMMISSION_RATE * 100)}%)`,
            value: formatTzs(Math.round(revenue * COMMISSION_RATE)),
          },
        ].map((card) => (
          <div key={card.label} className="surface-panel p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{card.label}</span>
              <card.icon className="size-4 text-muted-foreground" />
            </div>
            <p className="mt-3 font-display text-2xl font-bold">{card.value}</p>
          </div>
        ))}
      </div>

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="drivers">Drivers</TabsTrigger>
          <TabsTrigger value="vehicles">Vehicles</TabsTrigger>
          <TabsTrigger value="companies">Companies</TabsTrigger>
          <TabsTrigger value="shipments">Shipments</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-5">
          <ReviewList
            rows={(stats.data?.profiles ?? []).map((profile) => ({
              id: profile.id,
              title: profile.full_name ?? "Unnamed user",
              subtitle: `${profile.phone ?? "no phone"} · ${profile.city ?? "—"}`,
              status: profile.verification,
            }))}
            onDecide={(id, status) => verify.mutate({ table: "profiles", id, status })}
          />
        </TabsContent>

        <TabsContent value="drivers" className="mt-5">
          <ReviewList
            rows={(drivers.data ?? []).map((driver) => ({
              id: driver.user_id,
              title: `Driver ${driver.user_id.slice(0, 8)}`,
              subtitle: `Licence ${driver.license_number ?? "—"} · ${driver.total_jobs} trips · ${driver.rating.toFixed(1)}★`,
              status: driver.status,
            }))}
            onDecide={(id, status) => verify.mutate({ table: "driver_profiles", id, status })}
          />
        </TabsContent>

        <TabsContent value="vehicles" className="mt-5">
          <ReviewList
            rows={(stats.data?.vehicles ?? []).map((vehicle) => ({
              id: vehicle.id,
              title: vehicle.plate_number,
              subtitle: vehicleLabel(vehicle.category),
              status: vehicle.status,
            }))}
            onDecide={(id, status) => verify.mutate({ table: "vehicles", id, status })}
          />
        </TabsContent>

        <TabsContent value="companies" className="mt-5">
          <ReviewList
            rows={(companies.data ?? []).map((company) => ({
              id: company.id,
              title: company.name,
              subtitle: `${company.city ?? "—"} · TIN ${company.tin ?? "—"}`,
              status: company.status,
            }))}
            onDecide={(id, status) => verify.mutate({ table: "companies", id, status })}
          />
        </TabsContent>

        <TabsContent value="shipments" className="mt-5">
          <ul className="surface-panel divide-y">
            {(stats.data?.shipments ?? []).map((shipment) => (
              <li key={shipment.id} className="flex items-center justify-between gap-4 p-4">
                <span className="font-medium">{shipment.reference}</span>
                <span className="text-sm">{formatTzs(shipment.price_tzs)}</span>
                <StatusBadge status={shipment.status} />
              </li>
            ))}
          </ul>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ReviewList({
  rows,
  onDecide,
}: {
  rows: { id: string; title: string; subtitle: string; status: string }[];
  onDecide: (id: string, status: "verified" | "rejected") => void;
}) {
  if (rows.length === 0) {
    return (
      <div className="surface-panel p-10 text-center text-sm text-muted-foreground">
        Nothing to review.
      </div>
    );
  }
  return (
    <ul className="surface-panel divide-y">
      {rows.map((row) => (
        <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold">{row.title}</p>
            <p className="truncate text-xs text-muted-foreground">{row.subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <VerificationBadge status={row.status} />
            <Button size="sm" variant="outline" onClick={() => onDecide(row.id, "verified")}>
              Verify
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onDecide(row.id, "rejected")}>
              Reject
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

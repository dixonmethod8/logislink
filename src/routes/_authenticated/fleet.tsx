import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Truck, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/hooks/useAccount";
import { VerificationBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { VEHICLE_CATEGORIES, vehicleLabel } from "@/lib/logistics";
import type { Database } from "@/integrations/supabase/types";
import { MapView } from "@/components/MapView";
import { RouteCostSimulation } from "@/components/RouteCostSimulation";

export const Route = createFileRoute("/_authenticated/fleet")({
  head: () => ({
    meta: [
      { title: "Fleet & drivers — LogisLink" },
      { name: "description", content: "Register vehicles, manage drivers and track verification." },
      { property: "og:title", content: "Fleet management — LogisLink" },
      { property: "og:description", content: "Manage your transport company fleet on LogisLink." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Fleet,
});

type VehicleCategory = Database["public"]["Enums"]["vehicle_category"];

function Fleet() {
  const { user } = useAccount();
  const queryClient = useQueryClient();

  const [companyName, setCompanyName] = useState("");
  const [tin, setTin] = useState("");
  const [city, setCity] = useState("");

  const [plate, setPlate] = useState("");
  const [category, setCategory] = useState<VehicleCategory>("medium_truck");
  const [make, setMake] = useState("");
  const [capacity, setCapacity] = useState("");

  const company = useQuery({
    queryKey: ["company", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data } = await supabase
        .from("companies")
        .select("*")
        .eq("owner_id", user!.id)
        .maybeSingle();
      return data;
    },
  });

  const vehicles = useQuery({
    queryKey: ["fleet-vehicles", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vehicles")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const drivers = useQuery({
    queryKey: ["company-drivers", company.data?.id],
    enabled: Boolean(company.data?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("driver_profiles")
        .select("user_id, status, rating, total_jobs, is_online, current_lat, current_lng, last_ping")
        .eq("company_id", company.data!.id);
      if (error) throw error;
      return data;
    },
  });

  const createCompany = useMutation({
    mutationFn: async () => {
      if (companyName.trim().length < 3) throw new Error("Enter the company name");
      const { error } = await supabase.from("companies").insert({
        owner_id: user!.id,
        name: companyName.trim(),
        tin: tin.trim() || null,
        city: city.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Company registered — pending verification");
      void queryClient.invalidateQueries({ queryKey: ["company", user?.id] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const addVehicle = useMutation({
    mutationFn: async () => {
      if (plate.trim().length < 4) throw new Error("Enter the plate number");
      const { error } = await supabase.from("vehicles").insert({
        owner_id: user!.id,
        company_id: company.data?.id ?? null,
        plate_number: plate.trim().toUpperCase(),
        category,
        make: make.trim() || null,
        capacity_kg: capacity ? Number(capacity) : null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Vehicle submitted for verification");
      setPlate("");
      setMake("");
      setCapacity("");
      void queryClient.invalidateQueries({ queryKey: ["fleet-vehicles", user?.id] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (company.isLoading) return <Skeleton className="h-72" />;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-2xl font-bold">Fleet & drivers</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Register your company, add vehicles and monitor your drivers.
        </p>
      </header>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-lg font-semibold">Fleet overview</h2><span className="text-xs text-muted-foreground">Last shared phone locations · not a dedicated device feed</span></div>
        <MapView className="h-80 w-full" markers={(drivers.data ?? []).flatMap((driver) => driver.current_lat !== null && driver.current_lng !== null ? [{ lat: driver.current_lat, lng: driver.current_lng, kind: "vehicle" as const, label: `${driver.is_online ? "Online" : "Offline"} · ${driver.last_ping ? new Date(driver.last_ping).toLocaleString() : "No timestamp"}` }] : [])} />
        {(drivers.data ?? []).filter((driver) => driver.current_lat !== null && driver.current_lng !== null).length === 0 && <p className="text-xs text-muted-foreground">No driver locations shared yet.</p>}
      </section>

      {!company.data ? (
        <section className="surface-panel max-w-xl space-y-4 p-5">
          <h2 className="font-display text-base font-semibold">Register your company</h2>
          <div className="space-y-2">
            <Label htmlFor="cname">Company name</Label>
            <Input id="cname" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="tin">TIN</Label>
              <Input id="tin" value={tin} onChange={(e) => setTin(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="city">City</Label>
              <Input id="city" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
          </div>
          <Button disabled={createCompany.isPending} onClick={() => createCompany.mutate()}>
            Register company
          </Button>
        </section>
      ) : (
        <section className="surface-panel flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="font-display text-lg font-semibold">{company.data.name}</h2>
            <p className="text-sm text-muted-foreground">
              {company.data.city ?? "Tanzania"} · TIN {company.data.tin ?? "—"}
            </p>
          </div>
          <VerificationBadge status={company.data.status} />
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="surface-panel space-y-4 p-5">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold">
            <Plus className="size-4" /> Add vehicle
          </h2>
          <div className="space-y-2">
            <Label htmlFor="plate">Plate number</Label>
            <Input
              id="plate"
              value={plate}
              onChange={(e) => setPlate(e.target.value)}
              placeholder="T123 ABC"
            />
          </div>
          <div className="space-y-2">
            <Label>Category</Label>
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
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="make">Make & model</Label>
              <Input id="make" value={make} onChange={(e) => setMake(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="capacity">Capacity (kg)</Label>
              <Input
                id="capacity"
                type="number"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
              />
            </div>
          </div>
          <Button disabled={addVehicle.isPending} onClick={() => addVehicle.mutate()}>
            Add vehicle
          </Button>
        </section>

        <div className="space-y-6">
          <section className="surface-panel p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold">
              <Truck className="size-4" /> Vehicles ({vehicles.data?.length ?? 0})
            </h2>
            <ul className="mt-4 divide-y">
              {(vehicles.data ?? []).map((vehicle) => (
                <li key={vehicle.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-semibold">{vehicle.plate_number}</p>
                    <p className="text-xs text-muted-foreground">
                      {vehicleLabel(vehicle.category)}
                      {vehicle.capacity_kg ? ` · ${vehicle.capacity_kg} kg` : ""}
                    </p>
                  </div>
                  <VerificationBadge status={vehicle.status} />
                </li>
              ))}
              {(vehicles.data?.length ?? 0) === 0 && (
                <li className="py-6 text-sm text-muted-foreground">No vehicles registered yet.</li>
              )}
            </ul>
          </section>

          <section className="surface-panel p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold">
              <Users className="size-4" /> Drivers ({drivers.data?.length ?? 0})
            </h2>
            <ul className="mt-4 divide-y">
              {(drivers.data ?? []).map((driver) => (
                <li key={driver.user_id} className="flex items-center justify-between py-3 text-sm">
                  <span className="font-mono text-xs text-muted-foreground">
                    {driver.user_id.slice(0, 8)}…
                  </span>
                  <span>
                    {driver.total_jobs} trips · {driver.rating.toFixed(1)}★
                  </span>
                  <VerificationBadge status={driver.status} />
                </li>
              ))}
              {(drivers.data?.length ?? 0) === 0 && (
                <li className="py-6 text-sm text-muted-foreground">
                  No drivers linked to this company yet.
                </li>
              )}
            </ul>
          </section>
        </div>
      </div>
      <RouteCostSimulation />
    </div>
  );
}

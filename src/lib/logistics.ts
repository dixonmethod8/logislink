export const VEHICLE_CATEGORIES = [
  { value: "motorcycle", label: "Motorcycle (Boda Boda)", capacity: "up to 50 kg" },
  { value: "bajaji", label: "Bajaji (Three-wheeler)", capacity: "up to 300 kg" },
  { value: "mini_van", label: "Mini Van", capacity: "up to 800 kg" },
  { value: "pickup", label: "Pickup", capacity: "up to 1.5 t" },
  { value: "small_truck", label: "Small Truck", capacity: "up to 3 t" },
  { value: "medium_truck", label: "Medium Truck", capacity: "up to 7 t" },
  { value: "heavy_truck", label: "Heavy Truck", capacity: "up to 20 t" },
  { value: "trailer", label: "Trailer", capacity: "up to 35 t" },
  { value: "tipper_truck", label: "Tipper Truck", capacity: "sand, gravel, soil" },
  { value: "fuel_tanker", label: "Fuel Tanker", capacity: "liquid fuel" },
  { value: "refrigerated_truck", label: "Refrigerated Truck", capacity: "cold chain" },
  { value: "container_truck", label: "Container Truck", capacity: "20ft / 40ft" },
  { value: "low_bed_trailer", label: "Low Bed Trailer", capacity: "machinery" },
  { value: "crane_truck", label: "Crane Truck", capacity: "lifting" },
  { value: "car_carrier", label: "Car Carrier", capacity: "vehicles" },
  { value: "livestock_truck", label: "Livestock Truck", capacity: "animals" },
] as const;

export type VehicleCategory = (typeof VEHICLE_CATEGORIES)[number]["value"];

export function vehicleLabel(value?: string | null) {
  return VEHICLE_CATEGORIES.find((c) => c.value === value)?.label ?? "Any vehicle";
}

export const SHIPMENT_STATUS_META: Record<
  string,
  { label: string; tone: "muted" | "info" | "warning" | "success" | "destructive" }
> = {
  draft: { label: "Draft", tone: "muted" },
  requested: { label: "Awaiting quotes", tone: "info" },
  quoted: { label: "Quotes received", tone: "warning" },
  assigned: { label: "Driver assigned", tone: "warning" },
  picked_up: { label: "Picked up", tone: "info" },
  in_transit: { label: "In transit", tone: "info" },
  delivered: { label: "Delivered", tone: "success" },
  cancelled: { label: "Cancelled", tone: "destructive" },
};

export const PAYMENT_METHODS = [
  { value: "mpesa", label: "M-Pesa", kind: "mobile" },
  { value: "airtel_money", label: "Airtel Money", kind: "mobile" },
  { value: "mixx", label: "Mixx by Yas", kind: "mobile" },
  { value: "halopesa", label: "HaloPesa", kind: "mobile" },
  { value: "card", label: "Debit / Credit card", kind: "card" },
  { value: "bank", label: "Bank transfer", kind: "bank" },
] as const;

export const COMMISSION_RATE = 0.12;

export function formatTzs(amount?: number | null) {
  if (amount === null || amount === undefined) return "—";
  return new Intl.NumberFormat("en-TZ", {
    style: "currency",
    currency: "TZS",
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Indicative fare used to pre-fill a customer's budget. Drivers still quote their own price. */
export function estimateFare(category: string | undefined, distanceKm: number) {
  const base: Record<string, [number, number]> = {
    motorcycle: [2500, 700],
    bajaji: [3500, 900],
    mini_van: [8000, 1300],
    pickup: [12000, 1700],
    small_truck: [20000, 2200],
    medium_truck: [35000, 2900],
    heavy_truck: [60000, 3800],
    trailer: [120000, 4800],
    tipper_truck: [70000, 4000],
    fuel_tanker: [140000, 5200],
    refrigerated_truck: [90000, 4400],
    container_truck: [110000, 4600],
    low_bed_trailer: [160000, 5600],
    crane_truck: [150000, 5200],
    car_carrier: [100000, 4400],
    livestock_truck: [80000, 4000],
  };
  const [flag, perKm] = base[category ?? "pickup"] ?? base["pickup"]!;
  return Math.round((flag + perKm * distanceKm) / 500) * 500;
}

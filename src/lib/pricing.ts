import { VEHICLE_CATEGORIES } from "@/lib/logistics";

export type PricingInput = {
  category?: string | null;
  distanceKm: number;
  weightKg?: number | null;
  urgency?: string | null;
  waitingMinutes?: number | null;
};

export type PriceLine = { label: string; detail: string; amount: number };

export type PriceBreakdown = {
  lines: PriceLine[];
  subtotal: number;
  commission: number;
  driverPayout: number;
  total: number;
  perKm: number;
  longDistance: boolean;
};

/** Base fee (TZS) and per-km rate (TZS/km) per vehicle class. */
const RATE_CARD: Record<string, { base: number; perKm: number; includedKg: number; perExtraKg: number }> = {
  motorcycle: { base: 2500, perKm: 700, includedKg: 30, perExtraKg: 25 },
  bajaji: { base: 3500, perKm: 900, includedKg: 200, perExtraKg: 15 },
  mini_van: { base: 8000, perKm: 1300, includedKg: 500, perExtraKg: 10 },
  pickup: { base: 12000, perKm: 1700, includedKg: 1000, perExtraKg: 8 },
  small_truck: { base: 20000, perKm: 2200, includedKg: 2000, perExtraKg: 6 },
  medium_truck: { base: 35000, perKm: 2900, includedKg: 5000, perExtraKg: 4 },
  heavy_truck: { base: 60000, perKm: 3800, includedKg: 15000, perExtraKg: 3 },
  trailer: { base: 120000, perKm: 4800, includedKg: 28000, perExtraKg: 2.5 },
  tipper_truck: { base: 70000, perKm: 4000, includedKg: 15000, perExtraKg: 3 },
  fuel_tanker: { base: 140000, perKm: 5200, includedKg: 20000, perExtraKg: 3 },
  refrigerated_truck: { base: 90000, perKm: 4400, includedKg: 8000, perExtraKg: 4 },
  container_truck: { base: 110000, perKm: 4600, includedKg: 24000, perExtraKg: 3 },
  low_bed_trailer: { base: 160000, perKm: 5600, includedKg: 30000, perExtraKg: 2.5 },
  crane_truck: { base: 150000, perKm: 5200, includedKg: 10000, perExtraKg: 4 },
  car_carrier: { base: 100000, perKm: 4400, includedKg: 12000, perExtraKg: 4 },
  livestock_truck: { base: 80000, perKm: 4000, includedKg: 10000, perExtraKg: 4 },
};

const URGENCY_UPLIFT: Record<string, number> = {
  standard: 0,
  scheduled: 0.03,
  express: 0.2,
};

export const LONG_DISTANCE_KM = 150;
export const COMMISSION_RATE = 0.12;

const round500 = (value: number) => Math.max(0, Math.round(value / 500) * 500);

export function calculatePrice({
  category,
  distanceKm,
  weightKg,
  urgency,
  waitingMinutes,
}: PricingInput): PriceBreakdown {
  const card = RATE_CARD[category ?? "pickup"] ?? RATE_CARD["pickup"]!;
  const km = Math.max(0, distanceKm || 0);
  const kg = Math.max(0, weightKg ?? 0);
  const lines: PriceLine[] = [];

  lines.push({
    label: "Base fee",
    detail: vehicleName(category),
    amount: card.base,
  });

  // Long trips get a tapered per-km rate: full rate for the first 150 km, 15% off beyond.
  const nearKm = Math.min(km, LONG_DISTANCE_KM);
  const farKm = Math.max(0, km - LONG_DISTANCE_KM);
  const distanceCost = nearKm * card.perKm + farKm * card.perKm * 0.85;
  lines.push({
    label: "Distance",
    detail: farKm
      ? `${km.toFixed(1)} km (first ${LONG_DISTANCE_KM} km @ ${card.perKm.toLocaleString()} TZS/km, rest -15%)`
      : `${km.toFixed(1)} km @ ${card.perKm.toLocaleString()} TZS/km`,
    amount: distanceCost,
  });

  const extraKg = Math.max(0, kg - card.includedKg);
  if (extraKg > 0) {
    lines.push({
      label: "Weight surcharge",
      detail: `${extraKg.toLocaleString()} kg over ${card.includedKg.toLocaleString()} kg included`,
      amount: extraKg * card.perExtraKg,
    });
  }

  const preUplift = lines.reduce((sum, line) => sum + line.amount, 0);
  const uplift = URGENCY_UPLIFT[urgency ?? "standard"] ?? 0;
  if (uplift > 0) {
    lines.push({
      label: urgency === "express" ? "Express priority" : "Scheduled booking",
      detail: `${Math.round(uplift * 100)}% of trip cost`,
      amount: preUplift * uplift,
    });
  }

  if (waitingMinutes && waitingMinutes > 30) {
    lines.push({
      label: "Loading / waiting time",
      detail: `${waitingMinutes - 30} min beyond 30 free minutes`,
      amount: (waitingMinutes - 30) * 250,
    });
  }

  const subtotal = round500(lines.reduce((sum, line) => sum + line.amount, 0));
  const commission = Math.round(subtotal * COMMISSION_RATE);

  return {
    lines: lines.map((line) => ({ ...line, amount: Math.round(line.amount) })),
    subtotal,
    commission,
    driverPayout: subtotal - commission,
    total: subtotal,
    perKm: km > 0 ? Math.round(subtotal / km) : 0,
    longDistance: km >= LONG_DISTANCE_KM,
  };
}

export function vehicleName(category?: string | null) {
  return VEHICLE_CATEGORIES.find((item) => item.value === category)?.label ?? "Any suitable vehicle";
}

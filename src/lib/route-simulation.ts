import { z } from "zod";
export const routeCostSchema = z.object({
  distanceKm: z.number().min(0).max(20000),
  detourKm: z.number().min(0).max(20000),
  litresPer100Km: z.number().min(0).max(200),
  fuelPrice: z.number().min(0).max(100000),
  waitingHours: z.number().min(0).max(1000),
  waitingRate: z.number().min(0).max(10000000),
  handling: z.number().min(0).max(100000000),
});
export function simulateRouteCost(input: unknown) {
  const data = routeCostSchema.parse(input);
  const fuel = Math.round((data.distanceKm + data.detourKm) * data.litresPer100Km / 100 * data.fuelPrice);
  const waiting = Math.round(data.waitingHours * data.waitingRate);
  return { fuel, waiting, handling: data.handling, total: fuel + waiting + data.handling };
}
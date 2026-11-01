import { it, expect } from "vitest";
import { simulateRouteCost } from "./route-simulation";
it("includes fuel, detour, waiting and handling without promising savings", () => {
  expect(simulateRouteCost({ distanceKm: 100, detourKm: 20, litresPer100Km: 10, fuelPrice: 3000, waitingHours: 2, waitingRate: 5000, handling: 4000 })).toEqual({ fuel: 36000, waiting: 10000, handling: 4000, total: 50000 });
});
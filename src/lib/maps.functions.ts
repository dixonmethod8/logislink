import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_maps";

function gatewayHeaders(extra: Record<string, string> = {}) {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const mapsKey = process.env["GOOGLE_MAPS_API_KEY"];
  if (!lovableKey || !mapsKey) throw new Error("Maps service is not configured");
  return {
    Authorization: `Bearer ${lovableKey}`,
    "X-Connection-Api-Key": mapsKey,
    ...extra,
  };
}

async function readError(response: Response) {
  const body = await response.text();
  if (response.status === 403) {
    throw new Error(`Maps request denied (403). ${body}`);
  }
  throw new Error(`Maps request failed [${response.status}]: ${body}`);
}

export type PlaceSuggestion = { placeId: string; label: string; secondary: string; sessionToken: string };

export const searchPlaces = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ query: z.string().trim().min(2).max(200), sessionToken: z.string().uuid() }).parse(input))
  .handler(async ({ data }): Promise<PlaceSuggestion[]> => {
    const response = await fetch(`${GATEWAY_URL}/places/v1/places:autocomplete`, {
      method: "POST",
      headers: gatewayHeaders({
        "Content-Type": "application/json",
        "X-Goog-FieldMask": "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,suggestions.placePrediction.structuredFormat.mainText.text,suggestions.placePrediction.structuredFormat.secondaryText.text",
      }),
      body: JSON.stringify({
        input: data.query,
        sessionToken: data.sessionToken,
        regionCode: "TZ",
        locationBias: {
          rectangle: {
            low: { latitude: -11.75, longitude: 29.3 },
            high: { latitude: -0.95, longitude: 40.5 },
          },
        },
      }),
    });
    if (!response.ok) await readError(response);
    const json = (await response.json()) as {
      suggestions?: Array<{ placePrediction?: { placeId?: string; text?: { text?: string }; structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } } } }>;
    };
    return (json.suggestions ?? []).flatMap((suggestion) => {
      const place = suggestion.placePrediction;
      if (!place?.placeId) return [];
      return [{
        placeId: place.placeId,
        label: place.structuredFormat?.mainText?.text ?? place.text?.text ?? "Unknown place",
        secondary: place.structuredFormat?.secondaryText?.text ?? "",
        sessionToken: data.sessionToken,
      }];
    });
  });

export type ResolvedPlace = { address: string; lat: number; lng: number };

export const resolvePlace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ placeId: z.string().trim().min(1).max(300), sessionToken: z.string().uuid() }).parse(input))
  .handler(async ({ data }): Promise<ResolvedPlace> => {
    const response = await fetch(
      `${GATEWAY_URL}/places/v1/places/${encodeURIComponent(data.placeId)}?sessionToken=${encodeURIComponent(data.sessionToken)}`,
      {
        headers: gatewayHeaders({ "X-Goog-FieldMask": "formattedAddress,location,displayName" }),
      },
    );
    if (!response.ok) await readError(response);
    const json = (await response.json()) as {
      formattedAddress?: string;
      displayName?: { text?: string };
      location?: { latitude: number; longitude: number };
    };
    if (!json.location) throw new Error("Could not resolve that location");
    return {
      address: json.formattedAddress ?? json.displayName?.text ?? "Selected location",
      lat: json.location.latitude,
      lng: json.location.longitude,
    };
  });

export const reverseGeocode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).parse(input),
  )
  .handler(async ({ data }): Promise<ResolvedPlace> => {
    const response = await fetch(
      `${GATEWAY_URL}/maps/api/geocode/json?latlng=${data.lat},${data.lng}&region=tz`,
      { headers: gatewayHeaders() },
    );
    if (!response.ok) await readError(response);
    const json = (await response.json()) as {
      results?: Array<{ formatted_address?: string }>;
    };
    return {
      address: json.results?.[0]?.formatted_address ?? `${data.lat.toFixed(5)}, ${data.lng.toFixed(5)}`,
      lat: data.lat,
      lng: data.lng,
    };
  });

export type RouteInfo = {
  distanceKm: number;
  durationMinutes: number;
  polyline: string | null;
};

export const computeRoute = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        originLat: z.number(),
        originLng: z.number(),
        destLat: z.number(),
        destLng: z.number(),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<RouteInfo> => {
    const response = await fetch(`${GATEWAY_URL}/routes/directions/v2:computeRoutes`, {
      method: "POST",
      headers: gatewayHeaders({
        "Content-Type": "application/json",
        "X-Goog-FieldMask":
          "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline",
      }),
      body: JSON.stringify({
        origin: {
          location: { latLng: { latitude: data.originLat, longitude: data.originLng } },
        },
        destination: {
          location: { latLng: { latitude: data.destLat, longitude: data.destLng } },
        },
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_AWARE",
        regionCode: "TZ",
      }),
    });
    if (!response.ok) await readError(response);
    const json = (await response.json()) as {
      routes?: Array<{
        distanceMeters?: number;
        duration?: string;
        polyline?: { encodedPolyline?: string };
      }>;
    };
    const route = json.routes?.[0];
    if (!route) throw new Error("No driving route found between those points");
    const seconds = Number.parseInt(route.duration?.replace("s", "") ?? "0", 10);
    return {
      distanceKm: Math.round(((route.distanceMeters ?? 0) / 1000) * 10) / 10,
      durationMinutes: Math.max(1, Math.round(seconds / 60)),
      polyline: route.polyline?.encodedPolyline ?? null,
    };
  });

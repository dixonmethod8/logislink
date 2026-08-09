import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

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

export type PlaceSuggestion = { placeId: string; label: string; secondary: string };

export const searchPlaces = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ query: z.string().trim().min(2).max(200) }).parse(input))
  .handler(async ({ data }): Promise<PlaceSuggestion[]> => {
    const response = await fetch(`${GATEWAY_URL}/places/v1/places:searchText`, {
      method: "POST",
      headers: gatewayHeaders({
        "Content-Type": "application/json",
        "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress",
      }),
      body: JSON.stringify({
        textQuery: data.query,
        regionCode: "TZ",
        maxResultCount: 6,
        locationBias: {
          circle: { center: { latitude: -6.369, longitude: 34.888 }, radius: 500000 },
        },
      }),
    });
    if (!response.ok) await readError(response);
    const json = (await response.json()) as {
      places?: Array<{ id: string; displayName?: { text?: string }; formattedAddress?: string }>;
    };
    return (json.places ?? []).map((place) => ({
      placeId: place.id,
      label: place.displayName?.text ?? place.formattedAddress ?? "Unknown place",
      secondary: place.formattedAddress ?? "",
    }));
  });

export type ResolvedPlace = { address: string; lat: number; lng: number };

export const resolvePlace = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ placeId: z.string().trim().min(1).max(300) }).parse(input))
  .handler(async ({ data }): Promise<ResolvedPlace> => {
    const response = await fetch(
      `${GATEWAY_URL}/places/v1/places/${encodeURIComponent(data.placeId)}`,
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

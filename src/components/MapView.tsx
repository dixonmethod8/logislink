import { useEffect, useRef, useState } from "react";

let loaderPromise: Promise<typeof google> | null = null;

export function loadGoogleMaps(): Promise<typeof google> {
  if (typeof window === "undefined") return Promise.reject(new Error("Maps need a browser"));
  if (window.google?.maps) return Promise.resolve(window.google);
  if (loaderPromise) return loaderPromise;

  const key = import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY"] as
    | string
    | undefined;
  const channel = import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID"] as
    | string
    | undefined;

  loaderPromise = new Promise((resolve, reject) => {
    if (!key) {
      reject(new Error("Map key is not configured"));
      return;
    }
    const callbackName = "__logislinkMapsReady";
    (window as unknown as Record<string, unknown>)[callbackName] = () => resolve(window.google);
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${key}&loading=async&libraries=geometry&callback=${callbackName}${
      channel ? `&channel=${channel}` : ""
    }`;
    script.async = true;
    script.onerror = () => reject(new Error("Failed to load Google Maps"));
    document.head.appendChild(script);
  });

  return loaderPromise;
}

export type MapMarker = {
  lat: number;
  lng: number;
  label?: string;
  kind?: "pickup" | "dropoff" | "vehicle";
};

type Props = {
  markers?: MapMarker[];
  polyline?: string | null;
  className?: string;
  onPick?: (coords: { lat: number; lng: number }) => void;
};

const PIN_COLORS: Record<string, string> = {
  pickup: "#1f6f4a",
  dropoff: "#b4611a",
  vehicle: "#2f4a7a",
};

export function MapView({ markers = [], polyline, className, onPick }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const overlaysRef = useRef<Array<google.maps.Marker | google.maps.Polyline>>([]);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then((g) => {
        if (cancelled || !containerRef.current) return;
        mapRef.current ??= new g.maps.Map(containerRef.current, {
          center: { lat: -6.7924, lng: 39.2083 },
          zoom: 11,
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: "greedy",
          clickableIcons: false,
          styles: [{ featureType: "poi", stylers: [{ visibility: "off" }] }],
        });

        if (onPick) {
          mapRef.current.addListener("click", (event: google.maps.MapMouseEvent) => {
            if (!event.latLng) return;
            onPick({ lat: event.latLng.lat(), lng: event.latLng.lng() });
          });
        }
        setReady(true);
      })
      .catch((err: Error) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const g = typeof window !== "undefined" ? window.google : undefined;
    if (!map || !g) return;

    overlaysRef.current.forEach((overlay) => overlay.setMap(null));
    overlaysRef.current = [];

    const bounds = new g.maps.LatLngBounds();

    markers.forEach((marker) => {
      const pin = new g.maps.Marker({
        map,
        position: { lat: marker.lat, lng: marker.lng },
        title: marker.label ?? null,
        icon: {
          path: g.maps.SymbolPath.CIRCLE,
          scale: marker.kind === "vehicle" ? 9 : 8,
          fillColor: PIN_COLORS[marker.kind ?? "pickup"] ?? "#2f4a7a",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 3,
        },
      });
      overlaysRef.current.push(pin);
      bounds.extend({ lat: marker.lat, lng: marker.lng });
    });

    if (polyline && g.maps.geometry?.encoding) {
      const path = g.maps.geometry.encoding.decodePath(polyline);
      const line = new g.maps.Polyline({
        map,
        path,
        strokeColor: "#2f4a7a",
        strokeOpacity: 0.85,
        strokeWeight: 4,
      });
      overlaysRef.current.push(line);
      path.forEach((point) => bounds.extend(point));
    }

    if (!bounds.isEmpty()) {
      if (markers.length === 1 && !polyline) {
        map.setCenter(bounds.getCenter());
        map.setZoom(16);
      } else {
        map.fitBounds(bounds, 72);
        const listener = g.maps.event.addListenerOnce(map, "idle", () => {
          const zoom = map.getZoom();
          // Keep inter-regional endpoints visible; only cap excessive street-level zoom.
          if (zoom !== undefined && zoom > 16) map.setZoom(16);
          g.maps.event.removeListener(listener);
        });
      }
    }
  }, [markers, polyline, ready]);

  if (error) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl border border-dashed bg-muted/40 p-6 text-center text-sm text-muted-foreground ${className ?? ""}`}
      >
        {error}
      </div>
    );
  }

  return <div ref={containerRef} className={`rounded-xl bg-muted ${className ?? ""}`} />;
}

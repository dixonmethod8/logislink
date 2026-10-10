import { useEffect, useMemo, useRef, useState } from "react";
import { MapPin, Loader2, LocateFixed } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { searchPlaces, resolvePlace, reverseGeocode, type PlaceSuggestion } from "@/lib/maps.functions";
import { Button } from "@/components/ui/button";

export type PickedLocation = { address: string; lat: number; lng: number };

type Props = {
  label: string;
  placeholder?: string;
  value: PickedLocation | null;
  onChange: (value: PickedLocation | null) => void;
  autoLocate?: boolean;
};

export function LocationPicker({ label, placeholder, value, onChange, autoLocate }: Props) {
  const search = useServerFn(searchPlaces);
  const resolve = useServerFn(resolvePlace);
  const reverse = useServerFn(reverseGeocode);
  const [query, setQuery] = useState(value?.address ?? "");
  const [options, setOptions] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const skipRef = useRef(false);
  const sessionTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (skipRef.current) {
      skipRef.current = false;
      return;
    }
    if (query.trim().length < 3) {
      setOptions([]);
      return;
    }
    const timer = setTimeout(() => {
      setBusy(true);
      sessionTokenRef.current ??= crypto.randomUUID();
      search({ data: { query: query.trim(), sessionToken: sessionTokenRef.current } })
        .then((results) => {
          setOptions(results);
          setOpen(true);
          setError(results.length === 0 ? "No matching places found. Try a nearby landmark." : null);
        })
        .catch((reason: Error) => {
          setOptions([]);
          setError(reason.message || "Place search is temporarily unavailable");
        })
        .finally(() => setBusy(false));
    }, 350);
    return () => clearTimeout(timer);
  }, [query, search]);

  const autoRan = useRef(false);
  useEffect(() => {
    if (!autoLocate || autoRan.current || value) return;
    autoRan.current = true;
    useCurrentLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoLocate]);

  const id = useMemo(() => `loc-${label.replace(/\s+/g, "-").toLowerCase()}`, [label]);

  async function pick(option: PlaceSuggestion) {
    setBusy(true);
    try {
      const place = await resolve({ data: { placeId: option.placeId, sessionToken: option.sessionToken } });
      skipRef.current = true;
      setQuery(place.address);
      setOpen(false);
      onChange(place);
      setError(null);
      sessionTokenRef.current = null;
    } finally {
      setBusy(false);
    }
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setError("Location is unavailable on this device");
      return;
    }
    setBusy(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setAccuracy(position.coords.accuracy);
        reverse({ data: { lat: position.coords.latitude, lng: position.coords.longitude } })
          .then((place) => {
            skipRef.current = true;
            setQuery(place.address);
            onChange(place);
          })
          .catch((reason: Error) => setError(reason.message || "Could not identify your address"))
          .finally(() => setBusy(false));
      },
      () => {
        setError("Allow location access in your browser, then try again");
        setBusy(false);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 15000 },
    );
  }

  return (
    <div className="relative space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          value={query}
          placeholder={placeholder ?? "Search a town, street or landmark"}
          className="pl-9"
          autoComplete="off"
          onChange={(event) => {
            setQuery(event.target.value);
            if (value) onChange(null);
          }}
          onFocus={() => options.length > 0 && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
        {busy && (
          <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={useCurrentLocation} disabled={busy}>
          <LocateFixed className="size-3.5" /> {autoLocate ? "Re-detect my location" : "Use my current location"}
        </Button>
        {accuracy !== null && value && <span className="text-xs text-muted-foreground">Accuracy ±{Math.round(accuracy)} m</span>}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      {open && options.length > 0 && (
        <ul className="absolute z-30 mt-1 w-full overflow-hidden rounded-lg border bg-popover shadow-lg">
          {options.map((option) => (
            <li key={option.placeId}>
              <button
                type="button"
                className="flex w-full flex-col items-start gap-0.5 px-3 py-2 text-left text-sm transition-colors hover:bg-accent/15"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => void pick(option)}
              >
                <span className="font-medium text-foreground">{option.label}</span>
                <span className="text-xs text-muted-foreground">{option.secondary}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

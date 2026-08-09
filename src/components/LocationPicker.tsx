import { useEffect, useMemo, useRef, useState } from "react";
import { MapPin, Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { searchPlaces, resolvePlace, type PlaceSuggestion } from "@/lib/maps.functions";

export type PickedLocation = { address: string; lat: number; lng: number };

type Props = {
  label: string;
  placeholder?: string;
  value: PickedLocation | null;
  onChange: (value: PickedLocation | null) => void;
};

export function LocationPicker({ label, placeholder, value, onChange }: Props) {
  const search = useServerFn(searchPlaces);
  const resolve = useServerFn(resolvePlace);
  const [query, setQuery] = useState(value?.address ?? "");
  const [options, setOptions] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const skipRef = useRef(false);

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
      search({ data: { query: query.trim() } })
        .then((results) => {
          setOptions(results);
          setOpen(true);
        })
        .catch(() => setOptions([]))
        .finally(() => setBusy(false));
    }, 350);
    return () => clearTimeout(timer);
  }, [query, search]);

  const id = useMemo(() => `loc-${label.replace(/\s+/g, "-").toLowerCase()}`, [label]);

  async function pick(option: PlaceSuggestion) {
    setBusy(true);
    try {
      const place = await resolve({ data: { placeId: option.placeId } });
      skipRef.current = true;
      setQuery(place.address);
      setOpen(false);
      onChange(place);
    } finally {
      setBusy(false);
    }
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

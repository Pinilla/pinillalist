import { useState, type FormEvent } from "react";
import { Link } from "wouter";
import { movedBy, type HomeLocation } from "../../shared/locations.ts";
import { api } from "../api.ts";
import { Page, toast, useBusy } from "../components.tsx";
import { useData } from "../data.tsx";

export function LocationsPage() {
  const { locations, loaded } = useData();
  const { busy, change } = useLocationChange();
  if (!loaded) {
    return <main className="wrap empty">Loading…</main>;
  }
  const keys = locations.map((l) => l.key);
  const move = (key: string, steps: number) =>
    change(() => api.put("/api/locations/order", { keys: movedBy(keys, key, steps) }));
  return (
    <Page
      title="Locations"
      width="medium"
      back={
        <Link className="btn plain" href="/catalog">
          ← Catalog
        </Link>
      }
    >
      <p className="muted">
        The places at home where groceries are kept. The stock check walks them in this order.
      </p>
      <div className="list">
        {locations.map((location, i) => (
          <LocationRow
            key={location.key}
            location={location}
            first={i === 0}
            last={i === locations.length - 1}
            busy={busy}
            onMove={(steps) => move(location.key, steps)}
            onChange={change}
          />
        ))}
        {locations.length === 0 && <p className="empty">No locations yet.</p>}
      </div>
      <AddLocationForm busy={busy} onChange={change} />
    </Page>
  );
}

type Change = (request: () => Promise<unknown>) => Promise<void>;

function useLocationChange(): { busy: boolean; change: Change } {
  const { reload } = useData();
  const { busy, run } = useBusy();
  const change: Change = (request) =>
    run(async () => {
      try {
        await request();
      } finally {
        await reload(["locations", "groceries"]);
      }
    });
  return { busy, change };
}

function LocationRow({
  location,
  first,
  last,
  busy,
  onMove,
  onChange,
}: {
  location: HomeLocation;
  first: boolean;
  last: boolean;
  busy: boolean;
  onMove: (steps: number) => void;
  onChange: Change;
}) {
  const { groceries } = useData();
  const url = `/api/locations/${encodeURIComponent(location.key)}`;
  const kept = groceries.filter((g) => g.location === location.key).length;

  const rename = () => {
    const label = prompt("New name", location.label);
    if (label !== null && label.trim() !== location.label) {
      void onChange(() => api.patch(url, { label }));
    }
  };
  const remove = () => {
    if (confirm(removeQuestion(location.label, kept))) {
      void onChange(() => api.del(url));
    }
  };

  return (
    <div className="li location-row" role="group" aria-label={location.label}>
      <span className="grow">
        <span className="name">{location.label}</span>
        <br />
        <span className="small muted">{groceryCount(kept)}</span>
      </span>
      <span className="row nowrap">
        <button
          className="btn plain"
          aria-label={`Move ${location.label} up`}
          disabled={busy || first}
          onClick={() => onMove(-1)}
        >
          ↑
        </button>
        <button
          className="btn plain"
          aria-label={`Move ${location.label} down`}
          disabled={busy || last}
          onClick={() => onMove(1)}
        >
          ↓
        </button>
        <button className="btn plain" disabled={busy} onClick={rename}>
          Rename
        </button>
        <button className="btn plain" disabled={busy} onClick={remove}>
          Remove
        </button>
      </span>
    </div>
  );
}

function groceryCount(count: number): string {
  return `${count} ${count === 1 ? "grocery" : "groceries"}`;
}

function removeQuestion(label: string, kept: number): string {
  return kept === 0
    ? `Remove ${label}?`
    : `Remove ${label}? ${groceryCount(kept)} will have no location.`;
}

function AddLocationForm({ busy, onChange }: { busy: boolean; onChange: Change }) {
  const [label, setLabel] = useState("");
  const add = (e: FormEvent) => {
    e.preventDefault();
    void onChange(async () => {
      await api.post("/api/locations", { label });
      setLabel("");
      toast("Added.");
    });
  };
  return (
    <form className="storebox" onSubmit={add}>
      <label className="field">
        <span>New location</span>
        <input type="text" value={label} onChange={(e) => setLabel(e.target.value)} required />
      </label>
      <button className="btn" disabled={busy}>
        Add location
      </button>
    </form>
  );
}

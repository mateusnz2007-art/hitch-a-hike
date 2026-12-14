import type { Store } from '@/types';
import Button from '@/components/Button';
import { Download, ClipboardList } from 'lucide-react';

interface Props {
  uid: string;
  admin: boolean;
  store: Store;
}

export default function TripsTab({ uid, admin, store }: Props) {
  const trips = Object.values(store.trips)
    .filter((trip) => admin || trip.rider === uid || trip.driver === uid)
    .sort((a, b) => b.ts - a.ts);

  const exportTrips = () => {
    const blob = new Blob([JSON.stringify(trips, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'hitch-a-hike-trips.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-6">
      <section className="overflow-hidden rounded-2xl border border-forest-100 bg-white shadow-card">
        <div className="flex items-center gap-2.5 border-b border-forest-50 px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-50 text-forest-600">
            <ClipboardList className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-forest-800">Trip records</h2>
            <p className="text-xs text-sage-500">Completed rides involving you</p>
          </div>
        </div>

        <div className="space-y-2 p-4">
          {trips.length === 0 ? (
            <p className="py-6 text-center text-sm text-sage-500">No trip records yet.</p>
          ) : (
            trips.map((trip) => (
              <article key={trip.id} className="rounded-xl border border-forest-100 p-3.5">
                <p className="text-xs text-sage-500">{new Date(trip.ts).toLocaleString()}</p>
                <p className="mt-1 font-semibold text-forest-900">
                  {trip.from} → {trip.to} <span className="font-normal text-sage-500">· {trip.km} km</span>
                </p>
                <p className="mt-1 text-xs text-sage-600">
                  Driver {trip.dname} ({trip.plate}) · Rider {trip.rname}
                </p>
              </article>
            ))
          )}
          {admin && (
            <Button variant="secondary" className="w-full" onClick={exportTrips}>
              <Download className="h-4 w-4" /> Export trips (JSON)
            </Button>
          )}
          <p className="pt-2 text-xs text-sage-500">
            Trip records are retained for safety. This page shows trips you took part in.
          </p>
        </div>
      </section>
    </div>
  );
}

import { useState } from 'react';
import type { Store } from '@/types';
import { supabase } from '@/lib/supabase';
import { nodeName, totalDistance, route, fuelContribution } from '@/lib/graph';
import Button from '@/components/Button';
import { Tag } from '@/components/Field';
import { useToast } from '@/hooks/useToast';
import { Inbox, Send, Check, X, Flag, Star, Download } from 'lucide-react';

interface Props {
  uid: string;
  admin: boolean;
  store: Store;
  reload: () => void;
}

export default function RequestsTab({ uid, admin, store, reload }: Props) {
  const { show } = useToast();
  const [dropId, setDropId] = useState<string | null>(null);
  const [dropDrv, setDropDrv] = useState<string | null>(null);

  const entries = Object.entries(store.requests);
  const mine = entries.filter(([, r]) => r.offer === uid && ['pending', 'accepted'].includes(r.status));
  const out = entries.filter(([, r]) => r.rider === uid && ['pending', 'accepted'].includes(r.status));

  const accept = async (id: string) => {
    const { error } = await supabase.from('requests').update({ status: 'accepted' }).eq('id', id);
    if (error) {
      show(/full/i.test(error.message) ? 'Car is full' : error.message);
      return;
    }
    reload();
  };
  const decline = async (id: string, riderUid: string) => {
    await supabase.from('requests').update({ status: riderUid === uid ? 'cancelled' : 'declined' }).eq('id', id);
    reload();
  };
  const drop = async (id: string, riderUid: string) => {
    const r = store.requests[id];
    const { error } = await supabase.from('requests').update({ status: 'dropped' }).eq('id', id);
    if (error) {
      show(error.message);
      return;
    }
    // record trip
    await supabase.from('trips').insert({
      driver_id: r.offer ?? '',
      rider_id: r.rider,
      from_node: r.from_node,
      to_node: r.to_node,
    });
    if (riderUid === uid) {
      setDropId(id);
      setDropDrv(r.offer);
    }
    reload();
  };

  if (dropId && dropDrv) {
    return <DropOff id={dropId} driverId={dropDrv} uid={uid} store={store} onDone={() => { setDropId(null); setDropDrv(null); }} reload={reload} show={show} />;
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 space-y-5">
      <Section icon={<Inbox className="h-5 w-5" />} title="Requests to you (driver)" tone="forest">
        {mine.length === 0 ? (
          <Empty text="No requests yet." />
        ) : (
          <div className="space-y-2.5">
            {mine.map(([id, r]) => (
              <div key={id} className="rounded-xl border border-forest-100 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-forest-900">{r.rname}</div>
                    <div className="text-xs text-sage-500">{r.rgender}, {r.rage} · {nodeName(r.from_node)} → {nodeName(r.to_node)}</div>
                  </div>
                  <Tag tone={r.rver.includes('verified') ? 'forest' : r.rver.includes('submitted') ? 'amber' : 'sage'}>{r.rver}</Tag>
                </div>
                <div className="mt-2.5 flex gap-2">
                  {r.status === 'pending' ? (
                    <>
                      <Button variant="primary" className="!py-2 !px-3 text-xs" onClick={() => accept(id)}><Check className="h-3.5 w-3.5" /> Accept</Button>
                      <Button variant="secondary" className="!py-2 !px-3 text-xs" onClick={() => decline(id, r.rider)}><X className="h-3.5 w-3.5" /> Decline</Button>
                    </>
                  ) : (
                    <>
                      <Tag tone="forest">On board</Tag>
                      <Button variant="secondary" className="!py-2 !px-3 text-xs" onClick={() => drop(id, r.rider)}><Flag className="h-3.5 w-3.5" /> Drop off</Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section icon={<Send className="h-5 w-5" />} title="Your rides (rider)" tone="sky">
        {out.length === 0 ? (
          <Empty text="No active rides." />
        ) : (
          <div className="space-y-2.5">
            {out.map(([id, r]) => {
              const o = store.offers[r.offer ?? ''];
              return (
                <div key={id} className="rounded-xl border border-forest-100 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-forest-900">{o?.name ?? 'Driver'}</div>
                      <div className="text-xs text-sage-500">{nodeName(r.from_node)} → {nodeName(r.to_node)}</div>
                    </div>
                    <Tag tone={r.status === 'accepted' ? 'forest' : 'amber'}>{r.status}</Tag>
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    {r.status === 'accepted' ? (
                      <Button variant="secondary" className="!py-2 !px-3 text-xs" onClick={() => drop(id, r.rider)}><Flag className="h-3.5 w-3.5" /> I'm here / leave</Button>
                    ) : (
                      <Button variant="secondary" className="!py-2 !px-3 text-xs" onClick={() => decline(id, r.rider)}><X className="h-3.5 w-3.5" /> Cancel</Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Section>

      {admin && <TripsList uid={uid} admin store={store} />}
    </div>
  );
}

function Section({ icon, title, tone, children }: { icon: React.ReactNode; title: string; tone: 'forest' | 'sky'; children: React.ReactNode }) {
  const bg = tone === 'forest' ? 'bg-forest-50 text-forest-600' : 'bg-sky-50 text-sky-600';
  return (
    <div className="rounded-2xl border border-forest-100 bg-white shadow-card overflow-hidden">
      <div className="flex items-center gap-2.5 border-b border-forest-50 px-4 py-3">
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${bg}`}>{icon}</span>
        <h2 className="text-sm font-bold text-forest-800">{title}</h2>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="py-6 text-center text-sm text-sage-500">{text}</div>;
}

function DropOff({
  id,
  driverId,
  uid,
  store,
  onDone,
  reload,
  show,
}: {
  id: string;
  driverId: string;
  uid: string;
  store: Store;
  onDone: () => void;
  reload: () => void;
  show: (m: string) => void;
}) {
  const r = store.requests[id];
  const d = totalDistance(route(r.from_node, r.to_node));
  const contrib = fuelContribution(d);

  const rate = async (stars: number) => {
    if (stars > 0) {
      const { error } = await supabase.from('ratings').insert({
        request_id: id,
        rider_id: uid,
        driver_id: driverId,
        stars,
      });
      if (error) show(error.message);
      else {
        // update driver aggregate
        const drv = store.drivers[driverId];
        if (drv) {
          await supabase.from('drivers').update({
            rating_sum: drv.sum + stars,
            rating_count: drv.n + 1,
          }).eq('user_id', driverId);
        }
      }
    }
    onDone();
    reload();
  };

  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <div className="rounded-2xl border border-forest-100 bg-white p-6 shadow-card text-center animate-slide-up">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-100 text-forest-600">
          <Flag className="h-7 w-7" />
        </div>
        <h2 className="text-lg font-bold text-forest-800">Dropped off</h2>
        <p className="mt-1 text-sm text-sage-600">{nodeName(r.from_node)} → {nodeName(r.to_node)}, {d.toFixed(1)} km</p>

        <div className="mt-4 rounded-xl bg-amber-50 p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-amber-700">Suggested fuel contribution</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-700">${contrib}</div>
          <div className="mt-1 text-xs text-amber-700/70">Optional. About 9 L/100 km at $2.90/L. Pay the driver yourself — the app doesn't handle money.</div>
        </div>

        <div className="mt-5">
          <div className="mb-2 text-sm font-semibold text-forest-800">Rate the driver</div>
          <div className="flex justify-center gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} onClick={() => rate(n)} className="rounded-xl border border-forest-200 p-2 text-amber-500 transition-colors hover:bg-amber-50 hover:border-amber-300">
                <Star className="h-5 w-5" />
              </button>
            ))}
          </div>
          <button onClick={() => rate(0)} className="mt-3 text-sm text-sage-500 hover:text-forest-700">Skip</button>
        </div>
      </div>
    </div>
  );
}

function TripsList({ uid, admin, store }: { uid: string; admin: boolean; store: Store }) {
  const trips = Object.values(store.trips)
    .filter((t) => admin || t.rider === uid || t.driver === uid)
    .sort((a, b) => b.ts - a.ts);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(trips, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'hitch-a-hike-trips.json';
    a.click();
  };

  return (
    <Section icon={<Download className="h-5 w-5" />} title="Trip records" tone="forest">
      {trips.length === 0 ? (
        <Empty text="No trips yet." />
      ) : (
        <div className="space-y-2">
          {trips.map((t) => (
            <div key={t.id} className="rounded-xl border border-forest-100 p-3 text-sm">
              <div className="font-medium text-forest-800">{new Date(t.ts).toLocaleString()}</div>
              <div className="text-sage-600">{t.from} → {t.to} · {t.km} km</div>
              <div className="text-xs text-sage-500">Driver {t.dname} ({t.plate}) · Rider {t.rname}</div>
            </div>
          ))}
        </div>
      )}
      {admin && <Button variant="secondary" className="mt-3 w-full" onClick={exportJson}><Download className="h-4 w-4" /> Export all (JSON)</Button>}
      <p className="mt-3 text-xs text-sage-500">Every trip is recorded for safety. Records are kept for the period the law says they can be used as evidence, then deleted — exact period to be confirmed with a lawyer.</p>
    </Section>
  );
}

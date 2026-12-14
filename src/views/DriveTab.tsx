import { useEffect, useRef, useState } from 'react';
import type { Store, OfferView } from '@/types';
import { supabase } from '@/lib/supabase';
import { nodeCodeOptions, nodeName, totalDistance, haversineKm, route } from '@/lib/graph';
import { getRouteCache, routeKey } from '@/lib/routing';
import MapView from '@/components/MapView';
import Button from '@/components/Button';
import { Field, Select, Tag } from '@/components/Field';
import { useToast } from '@/hooks/useToast';
import { Car, Navigation, Clock, MapPin, Square, FileText, Camera, User as UserIcon } from 'lucide-react';

interface Props {
  uid: string;
  store: Store;
  reload: () => void;
  setHighlightUid: (uid: string | null) => void;
}

export default function DriveTab({ uid, store, reload, setHighlightUid }: Props) {
  const driver = store.drivers[uid];
  const offer = store.offers[uid];
  const { show } = useToast();

  if (!driver) return <RegisterForm uid={uid} reload={reload} show={show} />;

  if (!offer || offer.status === 'done') {
    return <NewOffer uid={uid} reload={reload} show={show} />;
  }

  return (
    <DrivingView
      uid={uid}
      offer={offer}
      store={store}
      reload={reload}
      setHighlightUid={setHighlightUid}
      show={show}
    />
  );
}

function RegisterForm({ uid, reload, show }: { uid: string; reload: () => void; show: (m: string) => void }) {
  const [plate, setPlate] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [seats, setSeats] = useState(3);
  const [social, setSocial] = useState('');
  const [licence, setLicence] = useState<File | null>(null);
  const [vehiclePhoto, setVehiclePhoto] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const register = async () => {
    if (!plate || !vehicle || !licence || !vehiclePhoto || !selfie) {
      show('Plate, vehicle, licence, vehicle photo and selfie are required');
      return;
    }
    setBusy(true);
    const { error } = await supabase.from('drivers').insert({
      user_id: uid,
      vehicle,
      plate: plate.toUpperCase(),
      seats: seats || 3,
      social: social || null,
    });
    if (error) {
      show(error.message);
      setBusy(false);
      return;
    }
    const safe = (f: File) => f.name.replace(/[^\w.]/g, '_');
    for (const [k, f] of [['licence', licence], ['vehicle', vehiclePhoto], ['selfie', selfie]] as [string, File][]) {
      const { error: ue } = await supabase.storage
        .from('verification')
        .upload(`${uid}/${k}-${Date.now()}-${safe(f)}`, f);
      if (ue) show(`Upload problem (${k}): ${ue.message}`);
    }
    reload();
    setBusy(false);
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-forest-100 text-forest-700">
          <Car className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-forest-800">Register as a driver</h2>
          <p className="text-sm text-sage-600">List your vehicle to start offering lifts</p>
        </div>
      </div>

      <div className="rounded-2xl border border-forest-100 bg-white p-5 shadow-card space-y-4">
        <Field label="Plate" value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="ABC123" />
        <Field label="Vehicle (make, colour)" value={vehicle} onChange={(e) => setVehicle(e.target.value)} placeholder="Toyota Corolla, white" />
        <Select label="Seats for passengers" value={String(seats)} onChange={(e) => setSeats(+e.target.value)}>
          {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
        </Select>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FileInput icon={<FileText className="h-4 w-4" />} label="Licence photo" file={licence} onChange={setLicence} />
          <FileInput icon={<Camera className="h-4 w-4" />} label="Vehicle photo" file={vehiclePhoto} onChange={setVehiclePhoto} />
          <FileInput icon={<UserIcon className="h-4 w-4" />} label="Selfie" file={selfie} onChange={setSelfie} />
        </div>

        <Field label="Social link (optional)" value={social} onChange={(e) => setSocial(e.target.value)} placeholder="https://..." />

        <Button variant="primary" className="w-full" onClick={register} disabled={busy}>
          {busy ? 'Registering…' : 'Register vehicle'}
        </Button>
        <p className="text-xs text-sage-500">Files go to a private folder only you and the admin can open.</p>
      </div>
    </div>
  );
}

function FileInput({ icon, label, file, onChange }: { icon: React.ReactNode; label: string; file: File | null; onChange: (f: File | null) => void }) {
  return (
    <label className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border-2 border-dashed border-forest-200 bg-forest-50/40 px-3 py-4 text-center transition-colors hover:border-forest-400 hover:bg-forest-50">
      <span className="text-forest-500">{icon}</span>
      <span className="text-xs font-medium text-forest-700">{label}</span>
      <span className="text-xs text-sage-500 truncate max-w-full">{file ? file.name : 'Choose file'}</span>
      <input type="file" accept="image/*" className="hidden" onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
    </label>
  );
}

function NewOffer({ uid, reload, show }: { uid: string; reload: () => void; show: (m: string) => void }) {
  const [from, setFrom] = useState('RO');
  const [to, setTo] = useState('CB');
  const [busy, setBusy] = useState(false);

  const go = async () => {
    if (from === to) {
      show('Choose two different places');
      return;
    }
    setBusy(true);
    // Close any previous active offer
    await supabase.from('offers').update({ status: 'done' }).eq('driver_id', uid).neq('status', 'done');
    const { error } = await supabase.from('offers').insert({ driver_id: uid, path: route(from, to) });
    if (error) show(error.message);
    reload();
    setBusy(false);
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-forest-100 text-forest-700">
          <Navigation className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-forest-800">Where are you going?</h2>
          <p className="text-sm text-sage-600">Publish your route so riders can find you</p>
        </div>
      </div>

      <div className="rounded-2xl border border-forest-100 bg-white p-5 shadow-card space-y-4">
        <Select label="From" value={from} onChange={(e) => setFrom(e.target.value)}>
          {nodeCodeOptions().map((n) => <option key={n.code} value={n.code}>{n.name}</option>)}
        </Select>
        <Select label="To" value={to} onChange={(e) => setTo(e.target.value)}>
          {nodeCodeOptions().map((n) => <option key={n.code} value={n.code}>{n.name}</option>)}
        </Select>
        <Button variant="primary" className="w-full" onClick={go} disabled={busy}>
          {busy ? 'Publishing…' : 'Go available'}
        </Button>
        <p className="text-xs text-sage-500">Everyone can see your route. You can take several riders until the car is full.</p>
      </div>
    </div>
  );
}

function DrivingView({
  uid,
  offer,
  store,
  reload,
  setHighlightUid,
  show,
}: {
  uid: string;
  offer: OfferView;
  store: Store;
  reload: () => void;
  setHighlightUid: (uid: string | null) => void;
  show: (m: string) => void;
}) {
  const offers = Object.values(store.offers).filter((o) => o.status !== 'done');
  const simRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [, force] = useState(0);
  const cache = getRouteCache();
  const key = routeKey(offer.path);
  const rc = cache[key];
  const left = totalDistance(offer.path.slice(offer.idx | 0));
  const eta = Math.round((left / 50) * 60);

  useEffect(() => {
    setHighlightUid(uid);
    return () => setHighlightUid(null);
  }, [uid, setHighlightUid]);

  const start = async () => {
    await supabase.from('offers').update({ status: 'driving' }).eq('id', offer.id);
    reload();
    if (simRef.current) clearInterval(simRef.current);
    simRef.current = setInterval(async () => {
      const o = store.offers[uid];
      if (!o || o.status !== 'driving') {
        if (simRef.current) clearInterval(simRef.current);
        return;
      }
      if (o.idx >= o.path.length - 1) {
        if (simRef.current) clearInterval(simRef.current);
        await supabase.from('offers').update({ status: 'available' }).eq('id', o.id);
        show("You've arrived");
        reload();
        return;
      }
      await supabase.from('offers').update({ idx: o.idx + 1 }).eq('id', o.id);
      reload();
    }, 3500);
  };

  useEffect(() => () => { if (simRef.current) clearInterval(simRef.current); }, []);

  const stop = async () => {
    if (simRef.current) clearInterval(simRef.current);
    for (const [id, r] of Object.entries(store.requests)) {
      if (r.offer !== uid) continue;
      if (r.status === 'pending') await supabase.from('requests').update({ status: 'declined' }).eq('id', id);
      if (r.status === 'accepted') await supabase.from('requests').update({ status: 'dropped' }).eq('id', id);
    }
    await supabase.from('offers').update({ status: 'done' }).eq('id', offer.id);
    reload();
  };

  const steps = rc?.steps ?? null;

  return (
    <div className="relative h-[calc(100dvh-112px)] min-h-[460px] w-full overflow-hidden">
      <MapView offers={offers} highlightUid={uid} onSelect={() => {}} onRouteChange={() => force((x) => x + 1)} />

      <div className="absolute left-3 top-3 z-[1000] flex max-h-[calc(100%-24px)] w-[380px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-forest-100 bg-white/95 backdrop-blur-md shadow-panel">
        <div className="border-b border-forest-100 p-3.5">
          <div className="flex items-center gap-2">
            <Tag tone={offer.status === 'driving' ? 'amber' : 'forest'}>
              {offer.status === 'driving' ? 'Navigating' : 'Available'}
            </Tag>
            <h2 className="text-sm font-bold text-forest-800 truncate">
              {nodeName(offer.path[0])} → {nodeName(offer.path.at(-1)!)}
            </h2>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <Stat icon={<UserIcon className="h-3.5 w-3.5" />} label="Seats" value={`${offer.taken}/${offer.seats}`} />
            <Stat icon={<Navigation className="h-3.5 w-3.5" />} label="Left" value={`${left.toFixed(1)} km`} />
            <Stat icon={<Clock className="h-3.5 w-3.5" />} label="ETA" value={`${eta} min`} />
          </div>
        </div>

        <div className="scroll-thin overflow-y-auto p-3">
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-sage-500">
            <MapPin className="h-3.5 w-3.5" /> Turn-by-turn
          </h3>
          {steps ? (
            <ol className="space-y-1.5">
              {steps.map((s, i) => (
                <li key={i} className="flex items-start gap-2.5 rounded-lg px-2 py-1.5 text-sm text-forest-800 hover:bg-forest-50">
                  <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-forest-100 text-[10px] font-bold text-forest-700">{i + 1}</span>
                  <span className="flex-1">{s.t}</span>
                  <span className="text-xs text-sage-500">{s.d}</span>
                </li>
              ))}
            </ol>
          ) : (
            <ol className="space-y-1.5">
              {offer.path.slice(offer.idx | 0).map((k, i, a) => (
                <li key={i} className="flex items-start gap-2.5 rounded-lg px-2 py-1.5 text-sm text-forest-800 hover:bg-forest-50">
                  <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-forest-100 text-[10px] font-bold text-forest-700">{i + 1}</span>
                  <span className="flex-1">
                    {i < a.length - 1 ? `${i ? 'Then' : 'Head'} to ${nodeName(a[i + 1])}` : `Arrive at ${nodeName(k)}`}
                  </span>
                  {i < a.length - 1 && <span className="text-xs text-sage-500">{haversineKm(k, a[i + 1]).toFixed(1)} km</span>}
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="border-t border-forest-100 p-3 flex gap-2">
          {offer.status === 'available' && (
            <Button variant="primary" className="flex-1" onClick={start}>
              <Navigation className="h-4 w-4" /> Start driving
            </Button>
          )}
          <Button variant="danger" className={offer.status === 'driving' ? 'flex-1' : ''} onClick={stop}>
            <Square className="h-4 w-4" /> End / go offline
          </Button>
        </div>
      </div>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-forest-50 px-2 py-2">
      <div className="flex items-center justify-center gap-1 text-forest-500">{icon}</div>
      <div className="mt-0.5 text-sm font-bold text-forest-800">{value}</div>
      <div className="text-[10px] uppercase tracking-wide text-sage-500">{label}</div>
    </div>
  );
}

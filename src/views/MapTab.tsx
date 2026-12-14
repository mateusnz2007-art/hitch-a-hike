import { useCallback, useMemo, useState } from 'react';
import type { Store, OfferView } from '@/types';
import { supabase } from '@/lib/supabase';
import { NODES, nodeCodeOptions, nodeName, ratingDisplay, totalDistance } from '@/lib/graph';
import MapView from '@/components/MapView';
import Button from '@/components/Button';
import { Select, Tag } from '@/components/Field';
import { useToast } from '@/hooks/useToast';
import { MapPin, Filter, Star, Navigation, User, LocateFixed } from 'lucide-react';

type LatLng = [number, number];

interface Props {
  uid: string;
  store: Store;
  highlightUid: string | null;
  setHighlightUid: (uid: string | null) => void;
  reload: () => void;
}

export default function MapTab({ uid, store, highlightUid, setHighlightUid, reload }: Props) {
  const [dest, setDest] = useState('');
  const [routeDest, setRouteDest] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [ageFilter, setAgeFilter] = useState('');
  const [userPosition, setUserPosition] = useState<LatLng | null>(null);
  const [customDestination, setCustomDestination] = useState<LatLng | null>(null);
  const [plannedRoute, setPlannedRoute] = useState<LatLng[] | null>(null);
  const [routeStatus, setRouteStatus] = useState('');
  const [routeBusy, setRouteBusy] = useState(false);
  const { show } = useToast();
  const destination = routeDest
    ? [NODES[routeDest as keyof typeof NODES][1], NODES[routeDest as keyof typeof NODES][2]] as LatLng
    : customDestination;
  const destinationLabel = routeDest
    ? nodeName(routeDest)
    : customDestination
      ? `${customDestination[0].toFixed(5)}, ${customDestination[1].toFixed(5)}`
      : '';

  const setMapDestination = useCallback((position: LatLng) => {
    setRouteDest('');
    setCustomDestination(position);
    setPlannedRoute(null);
    setRouteStatus('Map point selected as destination.');
  }, []);

  const offers = useMemo(
    () => Object.values(store.offers).filter((o) => o.status !== 'done' && o.uid !== uid),
    [store.offers, uid]
  );

  const list = offers.filter((x) => {
    if (genderFilter && x.gender !== genderFilter) return false;
    if (ageFilter === '30' && x.age >= 30) return false;
    if (ageFilter === '99' && x.age < 30) return false;
    if (dest && !x.path.slice(x.idx | 0).includes(dest)) return false;
    return true;
  });

  const selected = highlightUid ? store.offers[highlightUid] : null;

  const ask = async (o: OfferView, from: string, to: string) => {
    if (o.path.indexOf(from) >= o.path.indexOf(to)) {
      show('Drop-off must come after pick-up');
      return;
    }
    const { error } = await supabase
      .from('requests')
      .insert({ offer_id: o.id, rider_id: uid, from_node: from, to_node: to });
    if (error) {
      show(error.message);
      return;
    }
    show('Request sent');
    reload();
  };

  const locateMe = () => {
    if (!navigator.geolocation) {
      setRouteStatus('Location is unavailable in this browser.');
      return;
    }
    setRouteStatus('Getting your location…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setUserPosition([coords.latitude, coords.longitude]);
        setPlannedRoute(null);
        setRouteStatus(`Location ready (±${Math.round(coords.accuracy)} m).`);
      },
      (error) => {
        setRouteStatus(
          error.code === 1
            ? 'Location permission was denied. Allow location access and try again.'
            : 'Could not get your location. Check device location settings and try again.'
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
  };

  const calculateRoute = async () => {
    if (!userPosition || !destination) {
      setRouteStatus('Choose a destination and get your location first.');
      return;
    }
    setRouteBusy(true);
    setPlannedRoute(null);
    setRouteStatus('Calculating road route…');
    try {
      const points = [userPosition, destination];
      const coordinates = points.map(([lat, lng]) => `${lng},${lat}`).join(';');
      const response = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=geojson`
      );
      if (!response.ok) throw new Error(`Routing service returned ${response.status}.`);
      const result = await response.json();
      const line = result.routes?.[0]?.geometry?.coordinates as [number, number][] | undefined;
      if (result.code !== 'Ok' || !line?.length) {
        throw new Error('No drivable route found. Choose a destination near a road.');
      }
      setPlannedRoute(line.map(([lng, lat]) => [lat, lng]));
      const distance = result.routes[0].distance;
      const duration = Math.max(1, Math.round(result.routes[0].duration / 60));
      setRouteStatus(
        `${(distance / 1000).toFixed(1)} km · ${duration < 60 ? `${duration} min` : `${Math.floor(duration / 60)} h ${duration % 60} min`} · blue line shows the road route.`
      );
    } catch (error) {
      setRouteStatus(error instanceof Error ? error.message : 'Could not calculate the route.');
    } finally {
      setRouteBusy(false);
    }
  };

  return (
    <div className="relative h-[calc(100dvh-112px)] min-h-[460px] w-full overflow-hidden">
      <MapView
        offers={offers}
        highlightUid={highlightUid}
        onSelect={(u) => setHighlightUid(u)}
        onRouteChange={reload}
        plannedRoute={plannedRoute}
        userPosition={userPosition}
        destination={destination}
        onMapPick={setMapDestination}
      />

      {/* Panel */}
      <div className="absolute left-3 top-3 z-[1000] flex max-h-[calc(100%-24px)] w-[380px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-forest-100 bg-white/95 backdrop-blur-md shadow-panel">
        <div className="border-b border-forest-100 p-3.5">
          <div className="flex items-center gap-2 text-forest-700">
            <MapPin className="h-4 w-4 text-forest-500" />
            <Select
              value={dest}
              onChange={(e) => setDest(e.target.value)}
              className="!border-0 !bg-transparent !px-1 !py-1 font-semibold"
            >
              <option value="">Where to? (any destination)</option>
              {nodeCodeOptions().map((n) => (
                <option key={n.code} value={n.code}>{n.name}</option>
              ))}
            </Select>
          </div>
          <div className="mt-2.5 flex gap-2">
            <Select value={genderFilter} onChange={(e) => setGenderFilter(e.target.value)} className="!py-2 text-xs">
              <option value="">Any gender</option>
              <option>Female</option>
              <option>Male</option>
              <option>Other</option>
            </Select>
            <Select value={ageFilter} onChange={(e) => setAgeFilter(e.target.value)} className="!py-2 text-xs">
              <option value="">Any age</option>
              <option value="30">Under 30</option>
              <option value="99">30+</option>
            </Select>
          </div>
        </div>

        <div className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-sage-500 border-b border-forest-50">
          <Filter className="h-3.5 w-3.5" />
          {list.length} {list.length === 1 ? 'driver' : 'drivers'} nearby
        </div>

        <div className="scroll-thin overflow-y-auto p-2.5 space-y-2">
          <section className="rounded-xl border border-forest-100 bg-white p-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-forest-800">
              <Navigation className="h-4 w-4 text-forest-600" /> Plan your route
            </h2>
            <p className="mt-1 text-xs text-sage-500">
              Your location stays on this device. Choose a destination or click the map; the blue line is the road route.
            </p>
            <Select
              label="Destination"
              value={routeDest}
              onChange={(e) => {
                setRouteDest(e.target.value);
                setCustomDestination(null);
                setPlannedRoute(null);
                setRouteStatus(e.target.value ? `Destination: ${nodeName(e.target.value)}.` : '');
              }}
            >
              <option value="">Choose a destination</option>
              {nodeCodeOptions().map((n) => (
                <option key={n.code} value={n.code}>{n.name}</option>
              ))}
            </Select>
            {destinationLabel && <p className="mb-2 text-xs text-forest-700">To: {destinationLabel}</p>}
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1 !px-2 text-xs" onClick={locateMe}>
                <LocateFixed className="h-4 w-4" /> Use my location
              </Button>
              <Button variant="primary" className="flex-1 !px-2 text-xs" onClick={calculateRoute} disabled={routeBusy || !destination}>
                {routeBusy ? 'Routing…' : 'Show blue route'}
              </Button>
            </div>
            {routeStatus && <p className="mt-2 text-xs text-sage-600" role="status">{routeStatus}</p>}
          </section>

          {list.length === 0 ? (
            <div className="px-3 py-8 text-center text-sm text-sage-500">
              No drivers match right now.
            </div>
          ) : (
            list.map((o) => {
              const d = store.drivers[o.uid];
              const km = totalDistance(o.path);
              const isSel = highlightUid === o.uid;
              return (
                <div
                  key={o.uid}
                  onClick={() => setHighlightUid(isSel ? null : o.uid)}
                  className={`cursor-pointer rounded-xl border p-3 transition-all ${
                    isSel
                      ? 'border-forest-500 bg-forest-50 shadow-card-hover'
                      : 'border-forest-100 hover:border-forest-300 hover:bg-forest-50/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-forest-100 text-forest-700">
                        <User className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-sm text-forest-900">{o.name}</div>
                        <div className="text-xs text-sage-500">{o.gender}, {o.age}</div>
                      </div>
                    </div>
                    <Tag tone={d && d.n ? 'amber' : 'sage'}>
                      <Star className="mr-0.5 inline h-3 w-3" />{ratingDisplay(d)}
                    </Tag>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-forest-700">
                    <Navigation className="h-3 w-3 text-forest-500" />
                    <span className="font-medium">{nodeName(o.path[0])} → {nodeName(o.path.at(-1)!)}</span>
                    <span className="text-sage-400">·</span>
                    <span>{km.toFixed(1)} km</span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs">
                    <span className="text-sage-500">{o.vehicle} · {o.plate}</span>
                    <Tag tone={o.seats - o.taken > 0 ? 'forest' : 'danger'}>
                      {o.seats - o.taken}/{o.seats} seats
                    </Tag>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {selected && selected.uid !== uid && (
          <RequestForm offer={selected} uid={uid} store={store} onAsk={ask} />
        )}
      </div>
    </div>
  );
}

function RequestForm({
  offer,
  uid,
  store,
  onAsk,
}: {
  offer: OfferView;
  uid: string;
  store: Store;
  onAsk: (o: OfferView, from: string, to: string) => void;
}) {
  const rest = offer.path.slice(offer.idx | 0);
  const [from, setFrom] = useState(rest[0] ?? offer.path[0]);
  const [to, setTo] = useState(rest[rest.length - 1] ?? offer.path.at(-1) ?? offer.path[0]);

  const existing = Object.values(store.requests).find(
    (r) => r.rider === uid && r.offer === offer.uid && ['pending', 'accepted'].includes(r.status)
  );

  return (
    <div className="border-t border-forest-100 bg-forest-50/60 p-3.5 animate-slide-up">
      <h3 className="text-sm font-bold text-forest-800">Ask {offer.name} for a lift</h3>
      {existing ? (
        <div className="mt-2">
          <Tag tone="amber">Request {existing.status}</Tag>
        </div>
      ) : offer.taken >= offer.seats ? (
        <p className="mt-2 text-sm text-sage-500">Car is full.</p>
      ) : (
        <div className="mt-2.5 space-y-2">
          <Select label="Pick-up" value={from} onChange={(e) => setFrom(e.target.value)}>
            {rest.map((k) => <option key={k} value={k}>{nodeName(k)}</option>)}
          </Select>
          <Select label="Drop-off (you can leave halfway)" value={to} onChange={(e) => setTo(e.target.value)}>
            {rest.slice(1).map((k) => <option key={k} value={k}>{nodeName(k)}</option>)}
          </Select>
          <Button variant="primary" className="w-full" onClick={() => onAsk(offer, from, to)}>
            Request a ride
          </Button>
          <p className="text-xs text-sage-500">Only the driver decides. This is a peer-to-peer lift, not a taxi.</p>
        </div>
      )}
    </div>
  );
}

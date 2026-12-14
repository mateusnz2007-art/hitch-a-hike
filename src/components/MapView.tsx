import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { OfferView } from '@/types';
import { NODES, LL, ROUTE_COLORS } from '@/lib/graph';
import { getRouteCache, fetchRoute } from '@/lib/routing';

interface Props {
  offers: OfferView[];
  highlightUid: string | null;
  onSelect: (uid: string) => void;
  onRouteChange: () => void;
  plannedRoute?: [number, number][] | null;
  userPosition?: [number, number] | null;
  destination?: [number, number] | null;
  onMapPick?: (position: [number, number]) => void;
}

export default function MapView({
  offers,
  highlightUid,
  onSelect,
  onRouteChange,
  plannedRoute = null,
  userPosition = null,
  destination = null,
  onMapPick,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const fitRef = useRef<string | null>(null);
  const plannedRouteRef = useRef<[number, number][] | null>(null);

  // init map once
  useEffect(() => {
    if (mapRef.current || !containerRef.current) return;
    const map = L.map(containerRef.current).setView([-43.56, 172.5], 11);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors',
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 100);
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onMapPick) return;
    const handleMapClick = (event: L.LeafletMouseEvent) => {
      onMapPick([event.latlng.lat, event.latlng.lng]);
    };
    map.on('click', handleMapClick);
    return () => {
      map.off('click', handleMapClick);
    };
  }, [onMapPick]);

  // draw whenever offers/highlight change
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    map.invalidateSize();
    layer.clearLayers();
    const cache = getRouteCache();
    const active = offers.filter((o) => o.status !== 'done');

    // Draw nodes
    (Object.keys(NODES) as (keyof typeof NODES)[]).forEach((k) => {
      const m = L.marker(LL(k), {
        icon: L.divIcon({ className: 'node-marker', iconSize: [12, 12], html: '' }),
        interactive: false,
      });
      m.addTo(layer);
    });

    // Draw routes
    active.forEach((o, i) => {
      const color = ROUTE_COLORS[i % ROUTE_COLORS.length];
      const key = o.path.join('-');
      const on = highlightUid === o.uid;
      if (!cache[key]) {
        fetchRoute(o.path, onRouteChange);
      }
      const r = cache[key];
      if (r && r.line) {
        L.polyline(r.line, {
          color,
          weight: on ? 7 : 4,
          opacity: highlightUid && !on ? 0.25 : 0.9,
          lineJoin: 'round',
          lineCap: 'round',
        }).addTo(layer);
      } else {
        // pending — draw straight line as placeholder until OSRM responds
        L.polyline(o.path.map(LL), {
          color,
          weight: on ? 5 : 3,
          opacity: highlightUid && !on ? 0.2 : 0.5,
          dashArray: '8 6',
          lineJoin: 'round',
        }).addTo(layer);
      }

      // driver marker at current position
      const posIdx = Math.min(o.idx | 0, o.path.length - 1);
      const m = L.marker(LL(o.path[posIdx]), {
        icon: L.divIcon({
          className: `driver-marker${on ? ' selected' : ''}`,
          iconSize: [34, 34],
          html: `<span style="color:${color}">🚗</span>`,
        }),
        title: o.name,
      });
      m.on('click', () => onSelect(o.uid));
      m.addTo(layer);
    });

    if (plannedRoute) {
      L.polyline(plannedRoute, {
        color: '#1976d2',
        weight: 6,
        opacity: 0.95,
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(layer);
      if (plannedRouteRef.current !== plannedRoute) {
        plannedRouteRef.current = plannedRoute;
        map.fitBounds(L.latLngBounds(plannedRoute as L.LatLngExpression[]), { padding: [40, 40] });
      }
    } else {
      plannedRouteRef.current = null;
    }
    if (userPosition) {
      L.circle(userPosition, { radius: 25, color: '#1976d2', weight: 1, fillOpacity: 0.08 }).addTo(layer);
      L.circleMarker(userPosition, {
        radius: 8,
        color: '#fff',
        weight: 3,
        fillColor: '#1976d2',
        fillOpacity: 1,
      }).bindTooltip('Your location').addTo(layer);
    }
    if (destination) {
      L.marker(destination).bindTooltip('Route destination').addTo(layer);
    }

    // Fit bounds to highlighted route
    if (!plannedRoute && highlightUid) {
      const o = active.find((x) => x.uid === highlightUid);
      if (o) {
        const key = o.path.join('-');
        const r = cache[key];
        if (r && r.line && fitRef.current !== highlightUid) {
          fitRef.current = highlightUid;
          const bounds = L.latLngBounds(r.line as L.LatLngExpression[]);
          map.fitBounds(bounds, { padding: [40, 40] });
        }
      }
    } else if (!plannedRoute) {
      fitRef.current = null;
    }
  }, [offers, highlightUid, onSelect, onRouteChange, plannedRoute, userPosition, destination, onMapPick]);

  return <div ref={containerRef} className="absolute inset-0" />;
}

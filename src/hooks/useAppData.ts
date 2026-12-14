import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type {
  Profile,
  Driver,
  Offer,
  RideRequest,
  Trip,
  OfferView,
  RequestView,
  TripView,
  DriverView,
  Store,
} from '@/types';
import { NODES, route, totalDistance, nodeName } from '@/lib/graph';

const EMPTY: Store = { offers: {}, requests: {}, drivers: {}, trips: {} };

export interface AppState {
  uid: string | null;
  me: Profile | null;
  admin: boolean;
  store: Store;
  loading: boolean;
}

export function useAppData() {
  const [state, setState] = useState<AppState>({
    uid: null,
    me: null,
    admin: false,
    store: EMPTY,
    loading: true,
  });
  const busyRef = useRef(false);
  const pendingRef = useRef(false);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const loadAll = useCallback(async (uid: string | null) => {
    if (!uid) {
      setState({ uid: null, me: null, admin: false, store: EMPTY, loading: false });
      return;
    }
    if (busyRef.current) {
      pendingRef.current = true;
      return;
    }
    busyRef.current = true;
    try {
      const [pr, dr, of, rq, tr] = await Promise.all([
        supabase.from('profiles').select('*'),
        supabase.from('drivers').select('*'),
        supabase.from('offers').select('*').order('created_at', { ascending: false }).limit(300),
        supabase.from('requests').select('*'),
        supabase.from('trips').select('*'),
      ]);

      const profiles: Record<string, Profile> = {};
      (pr.data as Profile[] || []).forEach((p) => { profiles[p.id] = p; });
      const me = profiles[uid] || null;
      const admin = !!(me && me.is_admin);

      const drivers: Record<string, DriverView> = {};
      (dr.data as Driver[] || []).forEach((d) => {
        const p = profiles[d.user_id] || ({} as Profile);
        drivers[d.user_id] = {
          name: p.name,
          age: p.age,
          gender: p.gender,
          vehicle: d.vehicle,
          plate: d.plate,
          seats: d.seats,
          sum: Number(d.rating_sum),
          n: d.rating_count,
        };
      });

      const offerMap: Record<string, string> = {};
      const offers: Record<string, OfferView> = {};
      (of.data as Offer[] || []).forEach((o) => {
        offerMap[o.id] = o.driver_id;
        const d = drivers[o.driver_id];
        if (!d || o.status === 'done' || offers[o.driver_id]) return;
        offers[o.driver_id] = {
          id: o.id,
          uid: o.driver_id,
          name: d.name,
          age: d.age,
          gender: d.gender,
          vehicle: d.vehicle,
          plate: d.plate,
          seats: d.seats,
          taken: o.taken,
          path: o.path,
          idx: o.idx,
          status: o.status,
        };
      });

      const requests: Record<string, RequestView> = {};
      (rq.data as RideRequest[] || []).forEach((r) => {
        const p = profiles[r.rider_id] || ({} as Profile);
        requests[r.id] = {
          id: r.id,
          offer_id: r.offer_id,
          offer: offerMap[r.offer_id] || null,
          rider: r.rider_id,
          rname: p.name,
          rage: p.age,
          rgender: p.gender,
          rver:
            p.id_status === 'verified'
              ? 'ID verified'
              : p.id_status === 'submitted'
              ? 'ID submitted'
              : 'ID not verified',
          from_node: r.from_node,
          to_node: r.to_node,
          status: r.status,
        };
      });

      const trips: Record<string, TripView> = {};
      (tr.data as Trip[] || []).forEach((t) => {
        const d = drivers[t.driver_id] || ({} as DriverView);
        trips[t.id] = {
          id: t.id,
          driver: t.driver_id,
          rider: t.rider_id,
          dname: (profiles[t.driver_id] || ({} as Profile)).name,
          rname: (profiles[t.rider_id] || ({} as Profile)).name,
          plate: d.plate,
          from: nodeName(t.from_node),
          to: nodeName(t.to_node),
          km:
            NODES[t.from_node as keyof typeof NODES] && NODES[t.to_node as keyof typeof NODES]
              ? +totalDistance(route(t.from_node, t.to_node)).toFixed(1)
              : 0,
          ts: Date.parse(t.created_at),
        };
      });

      setState({ uid, me, admin, store: { offers, requests, drivers, trips }, loading: false });
    } catch (e) {
      console.error('loadAll failed', e);
      setState((s) => ({ ...s, loading: false }));
    }
    busyRef.current = false;
    if (pendingRef.current) {
      pendingRef.current = false;
      loadAll(uid);
    }
  }, []);

  // Auth boot
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        const uid = data.session?.user.id ?? null;
        await loadAll(uid);
        if (uid && !channelRef.current) {
          channelRef.current = supabase
            .channel('hah')
            .on('postgres_changes', { event: '*', schema: 'public' }, () => loadAll(uid))
            .subscribe();
        }
      } catch (e) {
        console.error('Auth boot failed', e);
        if (mounted) setState((s) => ({ ...s, loading: false }));
      }
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      const newUid = session?.user.id ?? null;
      (async () => {
        try {
          await loadAll(newUid);
          if (newUid && !channelRef.current) {
            channelRef.current = supabase
              .channel('hah')
              .on('postgres_changes', { event: '*', schema: 'public' }, () => loadAll(newUid))
              .subscribe();
          } else if (!newUid && channelRef.current) {
            channelRef.current.unsubscribe();
            channelRef.current = null;
          }
        } catch (e) {
          console.error('Auth state change failed', e);
          setState((s) => ({ ...s, loading: false }));
        }
      })();
    });

    // Periodic refresh as a safety net
    const interval = setInterval(() => {
      setState((s) => {
        if (s.uid) loadAll(s.uid);
        return s;
      });
    }, 12000);

    // Safety net: if getSession hangs, force loading off after 6s
    const timeout = setTimeout(() => {
      setState((s) => (s.loading ? { ...s, loading: false } : s));
    }, 6000);

    return () => {
      mounted = false;
      clearTimeout(timeout);
      sub.subscription.unsubscribe();
      if (channelRef.current) {
        channelRef.current.unsubscribe();
        channelRef.current = null;
      }
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reload = useCallback(() => {
    setState((s) => {
      if (s.uid) loadAll(s.uid);
      return s;
    });
  }, [loadAll]);

  return { ...state, reload, loadAll };
}

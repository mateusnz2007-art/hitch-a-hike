import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAppData } from '@/hooks/useAppData';
import { useToast } from '@/hooks/useToast';
import { nodeName } from '@/lib/graph';
import AuthView from '@/views/AuthView';
import MapTab from '@/views/MapTab';
import DriveTab from '@/views/DriveTab';
import RequestsTab from '@/views/RequestsTab';
import TripsTab from '@/views/TripsTab';
import SafetyTab from '@/views/SafetyTab';
import { Car, Map as MapIcon, Navigation, Inbox, ClipboardList, ShieldAlert, LogOut, AlertCircle } from 'lucide-react';

type Tab = 'map' | 'drive' | 'req' | 'trips' | 'safe';

export default function App() {
  const { uid, me, admin, store, loading, reload } = useAppData();
  const [tab, setTab] = useState<Tab>('map');
  const [highlightUid, setHighlightUid] = useState<string | null>(null);
  const { msg, show } = useToast();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-forest-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin-slow rounded-full border-4 border-forest-200 border-t-forest-600" />
          <p className="text-sm text-sage-600">Loading Hitch a Hike…</p>
        </div>
      </div>
    );
  }

  if (!me) {
    return <AuthView uid={uid} onDone={reload} />;
  }

  const currentUid = uid!;
  const myReqCount = Object.values(store.requests).filter(
    (r) =>
      (r.offer === currentUid && r.status === 'pending') ||
      (r.rider === currentUid && ['pending', 'accepted'].includes(r.status))
  ).length;

  const tabs: { key: Tab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { key: 'map', label: 'Map', icon: <MapIcon className="h-4 w-4" /> },
    { key: 'drive', label: 'Drive', icon: <Navigation className="h-4 w-4" /> },
    { key: 'req', label: 'Requests', icon: <Inbox className="h-4 w-4" />, badge: myReqCount },
    { key: 'trips', label: 'Trips', icon: <ClipboardList className="h-4 w-4" /> },
    { key: 'safe', label: 'Safety', icon: <ShieldAlert className="h-4 w-4" /> },
  ];

  const fullScreen = tab === 'map' || (tab === 'drive' && !!store.offers[currentUid] && store.offers[currentUid].status !== 'done' && !!store.drivers[currentUid]);

  const sos = async () => {
    location.href = 'tel:111';
    try {
      // A driver has their own offer. A rider is on someone else's offer, so look
      // up the accepted request first. Without this the message said "unknown".
      const accepted = Object.values(store.requests).find(
        (r) => r.rider === currentUid && r.status === 'accepted'
      );
      const o = store.offers[currentUid] ?? (accepted?.offer ? store.offers[accepted.offer] : undefined);
      const place = o ? nodeName(o.path[Math.min(o.idx | 0, o.path.length - 1)]) : 'unknown';
      await navigator.clipboard.writeText(
        `I need help. Trip location: ${place} - tracking via Hitch a Hike`
      );
      show('Trip link copied. Send it to a contact');
    } catch {
      show('Calling 111…');
    }
  };

  const logout = async () => {
    await supabase.auth.signOut();
    reload();
  };

  return (
    <div className="flex min-h-screen flex-col bg-forest-50">
      {/* Header */}
      <header className="sticky top-0 z-[1100] w-full border-b border-forest-100 bg-white/90 backdrop-blur-md">
        <div className="flex w-full items-center justify-between px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-600 text-white shadow-sm">
              <Car className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold leading-tight text-forest-800">Hitch a Hike</h1>
              <p className="text-[11px] leading-tight text-sage-500">Rolleston → Christchurch</p>
            </div>
          </div>
          <div className="ml-auto flex items-center justify-end gap-2">
            <span className="hidden text-sm text-sage-600 sm:inline">{me.name}</span>
            <button
              onClick={logout}
              className="flex items-center gap-1.5 rounded-xl border border-forest-200 px-3 py-1.5 text-xs font-semibold text-forest-700 transition-colors hover:bg-forest-50"
            >
              <LogOut className="h-3.5 w-3.5" /> Log out
            </button>
            <button
              onClick={sos}
              className="flex items-center gap-1.5 rounded-xl bg-danger-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-danger-700"
            >
              <AlertCircle className="h-3.5 w-3.5" /> SOS
            </button>
          </div>
        </div>
      </header>

      {/* Nav */}
      <nav className="sticky top-[57px] z-[1050] border-b border-forest-100 bg-white/90 backdrop-blur-md">
        <div className="flex w-full gap-1 overflow-x-auto px-3 py-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => { setTab(t.key); setHighlightUid(null); }}
              className={`relative flex flex-shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-all ${
                tab === t.key
                  ? 'bg-forest-600 text-white shadow-sm'
                  : 'text-sage-600 hover:bg-forest-50 hover:text-forest-700'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.badge ? (
                <span className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold ${
                  tab === t.key ? 'bg-white text-forest-700' : 'bg-amber-500 text-white'
                }`}>{t.badge}</span>
              ) : null}
            </button>
          ))}
        </div>
      </nav>

      {/* Content */}
      <main className={`flex-1 ${fullScreen ? 'p-0' : 'p-0'}`}>
        {tab === 'map' && (
          <MapTab uid={currentUid} store={store} highlightUid={highlightUid} setHighlightUid={setHighlightUid} reload={reload} />
        )}
        {tab === 'drive' && (
          <DriveTab uid={currentUid} store={store} reload={reload} setHighlightUid={setHighlightUid} />
        )}
        {tab === 'req' && (
          <RequestsTab uid={currentUid} admin={admin} store={store} reload={reload} />
        )}
        {tab === 'trips' && (
          <TripsTab uid={currentUid} admin={admin} store={store} />
        )}
        {tab === 'safe' && <SafetyTab />}
      </main>

      {/* Toast */}
      {msg && (
        <div className="fixed bottom-5 left-1/2 z-[2000] -translate-x-1/2 animate-slide-up rounded-full bg-forest-900 px-5 py-2.5 text-sm font-medium text-white shadow-lg">
          {msg}
        </div>
      )}
    </div>
  );
}

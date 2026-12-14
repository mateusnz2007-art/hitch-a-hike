import { Shield, AlertTriangle, Phone, FileText, Star, Eye, LogOut } from 'lucide-react';

export default function SafetyTab() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-6 space-y-5">
      <div className="rounded-2xl border border-forest-100 bg-white shadow-card overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-forest-50 bg-danger-50 px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-danger-100 text-danger-600"><AlertTriangle className="h-5 w-5" /></span>
          <h2 className="text-sm font-bold text-danger-800">Emergency</h2>
        </div>
        <div className="p-4">
          <a href="tel:111" className="flex items-center justify-center gap-2 rounded-xl bg-danger-600 px-4 py-3 font-bold text-white transition-colors hover:bg-danger-700">
            <Phone className="h-5 w-5" /> Call 111
          </a>
          <p className="mt-2 text-xs text-sage-500">SOS calls 111 and copies your live trip link to share with a contact.</p>
        </div>
      </div>

      <div className="rounded-2xl border border-forest-100 bg-white shadow-card overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-forest-50 px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-100 text-forest-600"><Shield className="h-5 w-5" /></span>
          <h2 className="text-sm font-bold text-forest-800">Safety</h2>
        </div>
        <div className="p-4 space-y-2.5 text-sm text-forest-800">
          <Item icon={<Phone className="h-4 w-4" />}>SOS calls 111 and copies your live trip link to share.</Item>
          <Item icon={<Eye className="h-4 w-4" />}>Check the plate and licence photo before you get in.</Item>
          <Item icon={<LogOut className="h-4 w-4" />}>Leave the ride whenever you want.</Item>
          <Item icon={<Star className="h-4 w-4" />}>Drivers are rated; every trip is recorded.</Item>
        </div>
      </div>

      <div className="rounded-2xl border border-forest-100 bg-white shadow-card overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-forest-50 px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sage-100 text-sage-600"><FileText className="h-5 w-5" /></span>
          <h2 className="text-sm font-bold text-forest-800">Terms (draft — needs a lawyer)</h2>
        </div>
        <div className="p-4">
          <p className="text-sm leading-relaxed text-sage-700">
            Hitch a Hike connects people already travelling the same way for voluntary peer-to-peer lifts. We are not a taxi, rideshare or transport operator. Drivers are never obliged to accept. Any fuel contribution is optional, limited to running costs and not a fare. We do not guarantee anyone's safety, identity checks or insurance. Normal NZ road rules apply. You must be 18+.
          </p>
        </div>
      </div>
    </div>
  );
}

function Item({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 text-forest-500">{icon}</span>
      <span>{children}</span>
    </div>
  );
}

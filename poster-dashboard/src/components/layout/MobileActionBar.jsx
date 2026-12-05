import { useNavigate } from 'react-router-dom';
import { Plus, Truck } from 'lucide-react';

export function MobileActionBar() {
  const navigate = useNavigate();
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/90 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2.5 backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-lg gap-2 px-4">
        <button onClick={() => navigate('/sales/new')} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary text-[0.86rem] font-semibold text-on-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.18)]">
          <Plus size={18} strokeWidth={2.2} /> New Sale
        </button>
        <button onClick={() => navigate('/home-delivery', { state: { newOrder: true } })} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-line-2 bg-card text-[0.86rem] font-semibold text-ink">
          <Truck size={17} strokeWidth={1.8} /> Home Delivery
        </button>
      </div>
    </div>
  );
}

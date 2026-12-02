import { useNavigate } from 'react-router-dom';
import { Plus, Truck } from 'lucide-react';

export function MobileActionBar() {
  const navigate = useNavigate();
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card pb-[max(env(safe-area-inset-bottom),0.35rem)] pt-2 lg:hidden">
      <div className="mx-auto flex max-w-lg gap-2 px-4">
        <button onClick={() => navigate('/sales/new')} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-md bg-primary text-[0.84rem] font-medium text-on-ink">
          <Plus size={17} strokeWidth={1.6} /> New Sale
        </button>
        <button onClick={() => navigate('/home-delivery', { state: { newOrder: true } })} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-md border border-line-2 bg-transparent text-[0.84rem] font-medium text-ink">
          <Truck size={16} strokeWidth={1.5} /> Home Delivery
        </button>
      </div>
    </div>
  );
}

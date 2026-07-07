import { useState } from 'react';
import { CatalogScreen } from './screens/CatalogScreen';
import { BannersScreen } from './screens/BannersScreen';
import { BuilderScreen } from './screens/BuilderScreen';

type Tab = 'catalog' | 'banners' | 'builder';

export default function App() {
  const [tab, setTab] = useState<Tab>('catalog');
  const [activeBannerId, setActiveBannerId] = useState<string | null>(null);

  const openBuilder = (bannerId: string) => { setActiveBannerId(bannerId); setTab('builder'); };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <nav className="flex gap-1 border-b bg-white px-4">
        {(['catalog', 'banners', 'builder'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-3 text-sm font-semibold capitalize ${tab === t ? 'border-b-2 border-red-600 text-red-600' : 'text-gray-500'}`}
          >
            {t}
          </button>
        ))}
      </nav>
      <main className="p-4">
        {tab === 'catalog' && <CatalogScreen />}
        {tab === 'banners' && <BannersScreen onOpen={openBuilder} />}
        {tab === 'builder' && <BuilderScreen bannerId={activeBannerId} />}
      </main>
    </div>
  );
}

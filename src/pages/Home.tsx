import * as React from 'react';
import MainHeader from '../components/MainHeader';
import Footer from '../components/Footer';
import { useMarkets } from '@seer-pm/react';
import { MarketStatus, type Market } from '@seer-pm/sdk';
import { DEFAULT_MARKET_CHAIN_ID } from '../config/market';
import { MarketPreviewCard } from '../components/MarketPreviewCard';

type MarketFilter = 'all' | 'active';

const FILTER_OPTIONS: { id: MarketFilter; label: string }[] = [
  { id: 'all', label: 'All Markets' },
  { id: 'active', label: 'Active Markets' },
];

export const Home: React.FC = () => {
  const [filter, setFilter] = React.useState<MarketFilter>('all');

  const {
    data,
    isLoading,
    isError,
  } = useMarkets({
    chainsList: [String(DEFAULT_MARKET_CHAIN_ID)],
    marketStatusList:
      filter === 'active' ? [MarketStatus.OPEN] : undefined,
  });

  const markets = data?.markets ?? [];

  return (
    <>
      <MainHeader />
      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-10">
        {/* Home hero */}
        <section className="pb-6 border-b border-border-muted">
          <div className="flex flex-col gap-4">
            <div className="max-w-2xl mx-auto text-center">
              <h1 className="text-4xl md:text-5xl font-black tracking-[-0.04em] leading-[1.1] text-text-main uppercase">
                Decentralized Prediction Markets
              </h1>
              <p className="mt-4 text-sm text-text-secondary max-w-xl mx-auto">
                Trade on real-world outcomes with on-chain markets — live odds shaped by participants, not headlines.
              </p>
            </div>
            <div className="flex w-full items-center justify-between gap-4 mt-6 text-[11px] font-bold uppercase tracking-[0.18em] text-text-secondary">
              <span className="text-[13px] font-black tracking-[0.22em] text-text-main">
                Browse Markets
              </span>
              <div className="flex items-center gap-3">
                {FILTER_OPTIONS.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFilter(id)}
                    className={
                      filter === id
                        ? 'text-text-main border-b-2 border-text-main pb-1'
                        : 'hover:text-text-main transition-colors'
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Market Grid Section */}
        <section className="mt-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {isLoading && (
              <div className="bg-surface border border-border-muted rounded-none p-6 flex flex-col items-center">
                <p className="text-slate-400">Loading markets…</p>
              </div>
            )}
            {isError && (
              <div className="bg-surface border border-border-muted rounded-none p-6 flex flex-col items-center">
                <p className="text-red-400">Failed to load markets.</p>
              </div>
            )}
            {!isLoading &&
              !isError &&
              markets.length === 0 && (
                <div className="col-span-full bg-surface border border-border-muted rounded-none p-6 flex flex-col items-center">
                  <p className="text-slate-400">
                    {filter === 'active'
                      ? 'No active markets right now.'
                      : 'No markets available.'}
                  </p>
                </div>
              )}
            {markets.map((market: Market) => (
              <MarketPreviewCard
                key={`${market.chainId}-${market.id}`}
                market={market}
              />
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
};

export default Home;

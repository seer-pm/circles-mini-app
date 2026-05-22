import * as React from 'react';
import { useParams } from 'react-router-dom';
import MainHeader from '../components/MainHeader';
import MarketOutcomes from '../components/MarketOutcomes';
import TradingWidget from '../components/TradingWidget';
import Footer from '../components/Footer';
import { useMarket } from '@seer-pm/react';
import { Address, zeroAddress } from 'viem';
import {
  SupportedChain,
  getMarketType,
  MarketTypes,
  STATUS_TEXTS,
  MARKET_TYPES_TEXTS,
  getMarketStatus,
} from '@seer-pm/sdk';
import { networks } from '../config/wagmi';

export const MarketPage: React.FC = () => {
  const { chainId, marketId = zeroAddress } = useParams<{ chainId: string; marketId: Address }>();
  const { data: market, isLoading, isError } = useMarket(
    marketId,
    Number(chainId ?? 0) as SupportedChain
  );

  if (!chainId || !marketId) {
    return (
      <>
        <MainHeader />
        <main className="flex-grow max-w-7xl mx-auto w-full px-6 lg:px-20 py-10">
          <p className="text-red-400">Invalid market URL.</p>
        </main>
        <Footer />
      </>
    );
  }

  if (isLoading) {
    return (
      <>
        <MainHeader />
        <main className="flex-grow max-w-7xl mx-auto w-full px-6 lg:px-20 py-10">
          <p className="text-gray-400">Loading market…</p>
        </main>
        <Footer />
      </>
    );
  }

  if (isError || !market) {
    return (
      <>
        <MainHeader />
        <main className="flex-grow max-w-7xl mx-auto w-full px-6 lg:px-20 py-10">
          <p className="text-red-400">Failed to load market.</p>
        </main>
        <Footer />
      </>
    );
  }

  const rawMarketType = getMarketType(market);
  const displayMarketType =
    MARKET_TYPES_TEXTS[rawMarketType as MarketTypes] ??
    (typeof rawMarketType === 'string' ? rawMarketType : 'Unknown');

  const rawStatus = getMarketStatus(market);
  const marketStatusText =
    STATUS_TEXTS[rawStatus]?.(market.liquidityUSD !== undefined) ?? 'Open';

  const isVerified = market.verification?.status === 'verified';

  const chain = networks.find((n) => n.id === market.chainId);
  const blockExplorerUrl = chain?.blockExplorers?.default?.url;
  const contractAddressDisplay = `${market.id.slice(0, 6)}...${market.id.slice(-4)}`;

  return (
    <>
      <MainHeader />
      <main className="flex-grow max-w-7xl mx-auto w-full px-6 py-10">
        {/* Market hero - per-market header */}
        <section className="pt-4 pb-0 border-b border-border-muted mb-10">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <span className="px-3 py-1 text-[9px] font-bold bg-text-main text-white uppercase rounded-none tracking-widest">
                {displayMarketType}
              </span>
              <span className="px-3 py-1 text-[9px] font-bold border border-border-muted text-text-secondary uppercase rounded-none tracking-tight">
                Status: {marketStatusText}
              </span>
            </div>
            <h2 className="text-4xl md:text-5xl font-black uppercase tracking-[-0.04em] leading-[1.1] text-text-main max-w-4xl">
              {market.marketName}
            </h2>
            <div className="flex flex-wrap items-center gap-0 w-full mt-6 py-5 border-t border-border-muted text-text-main">
              <div className="flex items-center gap-3 pr-8">
                <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-text-secondary font-mono">
                  Verified
                </span>
                <span className="text-[15px] font-bold font-mono">
                  {isVerified ? 'Yes' : 'No'}
                </span>
              </div>
              <div className="h-4 w-px bg-border-muted" />
              <div className="flex items-center gap-3 px-8">
                <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-text-secondary font-mono">
                  Liquidity
                </span>
                <span className="text-[15px] font-bold font-mono">
                  {market.liquidityUSD !== undefined
                    ? `$${Number(market.liquidityUSD).toLocaleString()}`
                    : '—'}
                </span>
              </div>
              <div className="h-4 w-px bg-border-muted" />
              <div className="flex items-center gap-3 px-8">
                <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-text-secondary font-mono">
                  Contract
                </span>
                <a
                  href={
                    blockExplorerUrl
                      ? `${blockExplorerUrl}/address/${market.id}`
                      : '#'
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="text-[15px] font-bold font-mono text-primary-aquamarine hover:underline"
                >
                  {contractAddressDisplay}
                </a>
              </div>
              <div className="h-4 w-px bg-border-muted" />
              {/* <div className="flex items-center gap-3 pl-8">
                <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-text-secondary font-mono">
                  View on Seer
                </span>
                <a
                  href={`https://app.seer.pm/markets/${market.chainId}/${market.url}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[15px] font-bold font-mono text-text-main hover:text-primary-aquamarine"
                >
                  Open
                  <span className="material-symbols-outlined text-sm">
                    open_in_new
                  </span>
                </a>
              </div> */}
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <MarketOutcomes market={market} />
          <TradingWidget market={market} />
        </div>
      </main>
      <Footer />
    </>
  );
};

export default MarketPage;

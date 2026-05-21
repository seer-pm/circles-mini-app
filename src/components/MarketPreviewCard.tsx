import * as React from 'react';
import { Link } from 'react-router-dom';
import type { Market } from '@seer-pm/sdk';
import {
  getMarketType,
  MarketTypes,
  getMarketStatus,
  MARKET_TYPES_TEXTS,
  STATUS_TEXTS,
} from '@seer-pm/sdk';
import { formatBigNumbers } from '../utils/format';

export interface MarketPreviewCardProps {
  readonly market: Market;
}

function getBestOddsOutcome(market: Market): {
  label: string | null;
  displayPrice: string | null;
} {
  const odds = market.odds ?? [];
  const rawOutcomes = market.outcomes ?? [];

  let leadingIndex = 0;
  let leadingOdds = Number(odds[0] ?? 0);
  for (let i = 1; i < odds.length; i++) {
    const value = Number(odds[i] ?? 0);
    if (value > leadingOdds) {
      leadingOdds = value;
      leadingIndex = i;
    }
  }

  const leadingPercent = Math.round(leadingOdds);
  const label =
    typeof rawOutcomes[leadingIndex] === 'string'
      ? (rawOutcomes[leadingIndex] as string)
      : odds.length > 0
        ? `Outcome ${leadingIndex + 1}`
        : null;
  const displayPrice =
    Number.isFinite(leadingPercent) && leadingPercent > 0
      ? (leadingPercent / 100).toFixed(2)
      : null;

  return { label, displayPrice };
}

export const MarketPreviewCard: React.FC<MarketPreviewCardProps> = ({
  market,
}) => {
  const { label: leadingLabel, displayPrice } = getBestOddsOutcome(market);

  const rawMarketType = getMarketType(market);
  const displayMarketType =
    MARKET_TYPES_TEXTS[rawMarketType as MarketTypes] ??
    (typeof rawMarketType === 'string' ? rawMarketType : 'Unknown');

  const rawStatus = getMarketStatus(market);
  const marketStatusText =
    STATUS_TEXTS[rawStatus]?.(market.liquidityUSD !== undefined) ?? 'Open';

  return (
    <Link
      to={`/markets/${market.chainId}/${market.id}`}
      className="bg-surface border border-border-muted rounded-none p-6 flex flex-col gap-4 hover:border-primary-aquamarine transition-colors group cursor-pointer"
    >
      <div className="flex items-center justify-between gap-2 text-[9px] font-bold uppercase tracking-[0.18em] text-text-secondary font-mono">
        <div className="flex items-center gap-2">
          <span className="px-2 py-1 bg-text-main text-surface">
            {displayMarketType}
          </span>
          <span className="px-2 py-1 border border-border-muted bg-surface">
            {marketStatusText}
          </span>
        </div>
        <span className="material-symbols-outlined text-primary-aquamarine text-base">
          query_stats
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-xl font-black uppercase leading-tight group-hover:text-primary-aquamarine transition-colors line-clamp-2">
          {market.marketName ?? 'Market'}
        </h3>
      </div>
      <div className="mt-3 pt-4 pb-3 border-t border-border-muted flex items-start justify-between gap-6">
        <div className="flex flex-col gap-1">
          <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-text-secondary font-mono">
            Liquidity
          </span>
          <span className="text-[20px] font-black font-mono text-text-main">
            {market.liquidityUSD !== undefined
              ? `$${formatBigNumbers(Number(market.liquidityUSD))}`
              : '—'}
          </span>
        </div>
        <div className="flex flex-col gap-1 items-end">
          <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-text-secondary font-mono text-right max-w-[140px] line-clamp-2">
            {leadingLabel ? `${leadingLabel} Price` : 'Price'}
          </span>
          <span className="text-[20px] font-black font-mono text-primary-aquamarine">
            {displayPrice ? `$${displayPrice}` : '—'}
          </span>
        </div>
      </div>
      <div className="mt-3 pt-3 border-t border-border-muted">
        <div className="w-full py-3 bg-primary-aquamarine text-surface font-bold uppercase tracking-[0.18em] text-[11px] text-center hover:bg-opacity-90 transition-colors">
          View Market
        </div>
      </div>
    </Link>
  );
};

export default MarketPreviewCard;


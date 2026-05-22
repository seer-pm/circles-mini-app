import * as React from 'react';
import { useAccount } from 'wagmi';
import { formatUnits } from 'viem';
import { WRAPPED_OUTCOME_TOKEN_DECIMALS } from '@seer-pm/sdk';
import { useTokenBalance } from '@seer-pm/react';
import type { Market } from '@seer-pm/sdk';
import MarketChart from './MarketChart/MarketChart';

export interface MarketOutcomesProps {
  readonly className?: string;
  readonly market: Market;
}

interface OutcomeCardProps {
  readonly market: Market;
  readonly outcomeIndex: number;
  readonly label: string;
  readonly odds: number;
}

function OutcomeCard({ market, outcomeIndex, label, odds }: OutcomeCardProps) {
  const { address: account } = useAccount();
  const tokenAddress = market.wrappedTokens[outcomeIndex] as `0x${string}` | undefined;
  const { data: balance = 0n } = useTokenBalance(account, tokenAddress, market.chainId);

  const percent = Math.round(Number(odds));
  const balanceFormatted = account
    ? Number(formatUnits(balance, WRAPPED_OUTCOME_TOKEN_DECIMALS)).toFixed(2)
    : '0.00';
  const hasPosition = account && balance > 0n;

  return (
    <div
      className={`bg-surface border border-border-muted p-5 rounded-none flex items-center gap-5 group transition-colors cursor-pointer ${
        hasPosition ? 'border-primary-aquamarine bg-primary-aquamarine/5' : 'hover:border-primary-aquamarine'
      }`}
    >
      <div className="w-16 h-16 bg-slate-100 flex-shrink-0 flex items-center justify-center">
        <span className="text-xs font-black uppercase tracking-[0.12em] text-text-secondary font-mono">
          {label.slice(0, 3)}
        </span>
      </div>
      <div className="flex-1">
        <h3 className="text-lg font-black uppercase leading-tight">{label}</h3>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-text-secondary font-mono">
            Pos: {balanceFormatted}
          </span>
        </div>
      </div>
      <div className="text-right flex flex-col items-end">
        <span className="text-2xl font-black font-mono leading-none" id={`prob-${outcomeIndex}`}>
          {percent}%
        </span>
        <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-primary-aquamarine font-mono mt-1">
          {Number.isFinite(percent) ? `$${(percent / 100).toFixed(2)}` : '—'}
        </span>
      </div>
      <span className="material-symbols-outlined text-text-secondary group-hover:text-primary-aquamarine transition-transform group-hover:translate-x-1">
        chevron_right
      </span>
    </div>
  );
}

export const MarketOutcomes: React.FC<MarketOutcomesProps> = ({
  className = '',
  market,
}: MarketOutcomesProps) => {
  const outcomes = React.useMemo(() => {
    const wrapped = market.wrappedTokens ?? [];
    const rawOutcomes = market.outcomes ?? [];
    const odds = market.odds ?? [];
    return wrapped.map((_, i) => ({
      label: typeof rawOutcomes[i] === 'string' ? (rawOutcomes[i] as string) : `Outcome ${i + 1}`,
      odds: odds[i] ?? 0,
    }));
  }, [market.wrappedTokens, market.outcomes, market.odds]);

  return (
    <section
      className={`lg:col-span-8 space-y-8 ${className}`}
      data-purpose="market-visualization"
    >
      <div className="flex items-center justify-between border-b-2 border-text-main pb-3">
        <h2 className="text-xs font-black uppercase tracking-[0.2em] text-text-main">
          Price History
        </h2>
      </div>
      <MarketChart market={market} />

      <div className="flex items-center justify-between border-b-2 border-text-main pb-3 pt-4">
        <h2 className="text-xs font-black uppercase tracking-[0.2em] text-text-main">
          Market Outcomes
        </h2>
        <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-text-secondary">
          Win probability / Balance
        </span>
      </div>
      <div className="flex flex-col gap-4 mt-4">
        {outcomes.map(({ label, odds: outcomeOdds }, i) => (
          <OutcomeCard
            key={i}
            market={market}
            outcomeIndex={i}
            label={label}
            odds={outcomeOdds}
          />
        ))}
      </div>
    </section>
  );
};

export default MarketOutcomes;


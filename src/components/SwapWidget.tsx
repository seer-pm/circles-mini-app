import * as React from 'react';
import { useAccount, useSwitchChain } from 'wagmi';
import { formatUnits, isAddressEqual, parseUnits, zeroAddress } from 'viem';
import type { Market, Token } from '@seer-pm/sdk';
import {
  TradeType,
  isSeerCredits,
  getMaximumAmountIn,
  WRAPPED_OUTCOME_TOKEN_DECIMALS,
  getActivePrimaryCollateral,
} from '@seer-pm/sdk';
import {
  useMarket,
  useMarketHasLiquidity,
  useQuoteTrade,
  useTokenBalance,
  useTokenInfo,
  useApproveTokens,
  useCheck7702Support,
} from '@seer-pm/react';
import { toastify, toastifyTx } from '../lib/toastify';
import { GCRC_AVATAR_ADDRESS } from '../config/circles';
import { useGcrcBalance } from '../hooks/useGcrcBalance';
import { useTradeWithGcrc } from '../hooks/useTradeWithGcrc';
import { isMiniappMode } from '../lib/circlesMiniAppConnector';
import { TokensDropdown } from './TokensDropdown';

export type PayTokenKind = 'sgcrc' | 'gcrc';

const GCRC_DECIMALS = 18;

function buildGcrcPayToken(market: Market): Token {
  return {
    address: GCRC_AVATAR_ADDRESS,
    chainId: market.chainId,
    symbol: 'gCRC',
    decimals: GCRC_DECIMALS,
  };
}

export interface SwapWidgetProps {
  readonly market: Market;
}

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = React.useState<T>(value);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}

function buildOutcomeTokens(market: Market): Token[] {
  const tokens: Token[] = [];
  const wrapped = market.wrappedTokens ?? [];
  const rawOutcomes = market.outcomes ?? [];

  for (let i = 0; i < wrapped.length; i += 1) {
    const address = wrapped[i];
    if (!address) continue;

    const raw = rawOutcomes[i];
    const symbol =
      typeof raw === 'string'
        ? raw
        : `OUTCOME_${i + 1}`;

    tokens.push({
      address: address as `0x${string}`,
      chainId: market.chainId,
      symbol,
      decimals: WRAPPED_OUTCOME_TOKEN_DECIMALS,
    });
  }

  return tokens;
}

function getSelectedCollateral(
  market: Market,
  outcomeToken: Token,
  parentCollateral?: Token
): Token {
  const parentId = market.parentMarket.id;
  const hasParent =
    typeof parentId === 'string' &&
    !isAddressEqual(parentId, zeroAddress) &&
    parentCollateral;

  if (hasParent && parentCollateral) {
    return parentCollateral;
  }

  return (
    getActivePrimaryCollateral(market.chainId) ?? outcomeToken
  );
}

export function SwapWidget({
  market,
}: SwapWidgetProps): React.ReactElement {
  const { address: account, chainId: connectedChainId } = useAccount();
  const { switchChain, isPending: isSwitchPending } = useSwitchChain();
  const isWrongChain =
    account != null &&
    connectedChainId != null &&
    connectedChainId !== market.chainId;
  const lastAutoSwitchChainIdRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (!account || connectedChainId == null) return;
    if (connectedChainId === market.chainId) return;
    if (lastAutoSwitchChainIdRef.current === market.chainId) return;
    lastAutoSwitchChainIdRef.current = market.chainId;
    switchChain({ chainId: market.chainId });
  }, [account, connectedChainId, market.chainId, switchChain]);

  const [mode, setMode] = React.useState<'buy' | 'sell'>('buy');
  const [payTokenKind, setPayTokenKind] = React.useState<PayTokenKind>('sgcrc');
  const [outcomeIndex, setOutcomeIndex] = React.useState(0);
  const [amount, setAmount] = React.useState('');

  React.useEffect(() => {
    if (mode === 'sell') {
      setPayTokenKind('sgcrc');
    }
  }, [mode]);

  const outcomeTokens = React.useMemo(
    () => buildOutcomeTokens(market),
    [market]
  );

  const parentId = market.parentMarket.id;
  const isChildMarket =
    typeof parentId === 'string' &&
    !isAddressEqual(parentId, zeroAddress);

  const parentOutcomeIndex = isChildMarket
    ? Number(market.parentOutcome)
    : undefined;

  const { data: parentMarket } = useMarket(
    market.parentMarket.id,
    market.chainId
  );

  const parentCollateralAddress =
    isChildMarket && parentMarket && parentOutcomeIndex !== undefined
      ? parentMarket.wrappedTokens?.[parentOutcomeIndex]
      : undefined;

  const { data: parentCollateral } = useTokenInfo(
    parentCollateralAddress,
    market.chainId
  );

  const debouncedAmount = useDebounce(amount, 500);

  const safeOutcomeIndex =
    outcomeTokens.length === 0
      ? 0
      : Math.min(Math.max(outcomeIndex, 0), outcomeTokens.length - 1);

  const outcomeToken =
    outcomeTokens[safeOutcomeIndex] ?? outcomeTokens[0];

  const hasLiquidity = useMarketHasLiquidity(
    market,
    safeOutcomeIndex
  );

  const selectedCollateral = getSelectedCollateral(
    market,
    outcomeToken,
    parentCollateral
  );

  const primaryCollateral = getActivePrimaryCollateral(market.chainId);
  const canPayWithGcrc =
    mode === 'buy' &&
    !isChildMarket &&
    primaryCollateral != null &&
    isAddressEqual(
      selectedCollateral.address,
      primaryCollateral.address
    );

  React.useEffect(() => {
    if (!canPayWithGcrc) {
      setPayTokenKind('sgcrc');
    }
  }, [canPayWithGcrc]);

  const payWithGcrc = canPayWithGcrc && payTokenKind === 'gcrc';
  const gcrcPayToken = React.useMemo(
    () => buildGcrcPayToken(market),
    [market]
  );

  const { gcrcBalance, error: gcrcBalanceError } = useGcrcBalance(
    market.chainId
  );

  const supports7702 =
    useCheck7702Support(true) || isMiniappMode();

  const amountForQuote =
    isAddressEqual(
      selectedCollateral.address,
      outcomeToken.address
    )
      ? ''
      : debouncedAmount;

  const sellToken = mode === 'buy' ? selectedCollateral : outcomeToken;

  const { data: sgcrcBalance = 0n } = useTokenBalance(
    account,
    selectedCollateral?.address,
    market.chainId
  );

  const gcrcWrapAmount = React.useMemo(() => {
    if (!payWithGcrc || !debouncedAmount) return undefined;
    try {
      const parsed = parseUnits(debouncedAmount, GCRC_DECIMALS);
      return parsed > 0n ? parsed : undefined;
    } catch {
      return undefined;
    }
  }, [payWithGcrc, debouncedAmount]);

  const {
    data: quoteData,
    isLoading: quoteIsLoading,
    error: quoteError,
  } = useQuoteTrade(
    market.chainId,
    account,
    amountForQuote,
    outcomeToken,
    selectedCollateral,
    mode,
    TradeType.EXACT_INPUT,
    '1',
    false
  );

  const requiredAmount = quoteData?.trade
    ? getMaximumAmountIn(quoteData.trade)
    : 0n;

  const insufficientBalance = React.useMemo(() => {
    if (mode === 'buy' && payWithGcrc) {
      if (!gcrcWrapAmount || gcrcWrapAmount <= 0n) return false;
      return gcrcBalance != null && gcrcWrapAmount > gcrcBalance;
    }
    return (
      !!quoteData?.trade &&
      requiredAmount > 0n &&
      sgcrcBalance < requiredAmount
    );
  }, [
    mode,
    payWithGcrc,
    gcrcWrapAmount,
    gcrcBalance,
    quoteData?.trade,
    requiredAmount,
    sgcrcBalance,
  ]);

  const isSeerCreditsCollateral = selectedCollateral
    ? isSeerCredits(market.chainId, selectedCollateral.address)
    : false;

  const approveTokensMutation = useApproveTokens(toastifyTx);

  const { tradeTokens, approvals: { data: missingApprovals = [], isLoading: isApprovalLoading } } = useTradeWithGcrc({
    account,
    trade: quoteData?.trade,
    isSeerCredits: isSeerCreditsCollateral,
    onSuccess: () => {
      setAmount('');
    },
    supports7702,
    orderNotifier: toastify,
    txNotifier: toastifyTx,
    payWithGcrc,
    gcrcWrapAmount,
  });

  const needsTokenApproval =
  !isSeerCreditsCollateral && missingApprovals.length > 0;

  const executeTrade = tradeTokens.mutateAsync;
  const isTradePending = tradeTokens.isPending;

  const receivedAmount = quoteData
    ? Number(formatUnits(quoteData.value, quoteData.decimals))
    : 0;

  const isDisabled = hasLiquidity === false;

  const outcomeOptions: readonly Token[] =
    React.useMemo(() => outcomeTokens, [outcomeTokens]);

  const selectedOutcomeToken = outcomeToken;

  const payToken =
    mode === 'buy'
      ? payWithGcrc
        ? gcrcPayToken
        : selectedCollateral
      : selectedOutcomeToken;

  const receiveToken =
    mode === 'buy' ? selectedOutcomeToken : selectedCollateral;

  const { data: outcomeShares = 0n } = useTokenBalance(
    account,
    outcomeToken?.address,
    market.chainId
  );

  const payBalanceRaw =
    mode === 'buy'
      ? payWithGcrc
        ? (gcrcBalance ?? 0n)
        : sgcrcBalance
      : outcomeShares;

  const payDecimals =
    mode === 'buy'
      ? payWithGcrc
        ? GCRC_DECIMALS
        : (selectedCollateral?.decimals ?? 18)
      : WRAPPED_OUTCOME_TOKEN_DECIMALS;

  const payBalanceHuman = Number(formatUnits(payBalanceRaw, payDecimals));

  const setAmountToPercent = React.useCallback(
    (pct: number) => {
      const value = (payBalanceHuman * pct) / 100;
      setAmount(
        value <= 0 ? '0' : value.toFixed(4).replace(/\.?0+$/, '')
      );
    },
    [payBalanceHuman]
  );

  const payBalance =
    mode === 'buy'
      ? account
        ? Number(formatUnits(payBalanceRaw, payDecimals)).toLocaleString(
            undefined,
            {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }
          )
        : '0.00'
      : account
      ? Number(
          formatUnits(
            outcomeShares,
            WRAPPED_OUTCOME_TOKEN_DECIMALS
          )
        ).toLocaleString(undefined, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 4,
        })
      : '0.00';

  const receiveBalance =
    mode === 'buy'
      ? account
        ? Number(
            formatUnits(
              outcomeShares,
              WRAPPED_OUTCOME_TOKEN_DECIMALS
            )
          ).toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 4,
          })
        : '0.00'
      : account
      ? Number(
          formatUnits(
            sgcrcBalance,
            selectedCollateral?.decimals ?? 18
          )
        ).toLocaleString(undefined, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : '0.00';

  const displayReceiveAmount =
    quoteData && Number(debouncedAmount) > 0 && !quoteIsLoading
      ? receivedAmount.toLocaleString(undefined, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 4,
        })
      : '0.0';

  const amountIn = Number(debouncedAmount) || 0;
  const amountOut = receivedAmount;

  const avgPrice =
    quoteData && amountIn > 0 && amountOut > 0 && !quoteIsLoading
      ? mode === 'buy'
        ? amountIn / amountOut
        : amountOut / amountIn
      : null;

  const avgPriceDisplay =
    avgPrice != null
      ? `${avgPrice.toFixed(4)} ${selectedCollateral?.symbol ?? ''}`
      : '—';

  const mapTokenToIndex = React.useCallback(
    (token: Token): number => {
      const addr = token.address.toLowerCase();
      const idx = outcomeTokens.findIndex(
        (t) => t.address.toLowerCase() === addr
      );
      return idx >= 0 ? idx : 0;
    },
    [outcomeTokens]
  );

  const payTokenOptions =
    mode === 'buy'
      ? canPayWithGcrc
        ? [gcrcPayToken, selectedCollateral].filter((t): t is Token =>
            Boolean(t)
          )
        : [selectedCollateral].filter((t): t is Token => Boolean(t))
      : outcomeOptions;

  const receiveTokenOptions =
    mode === 'buy'
      ? outcomeOptions
      : [receiveToken].filter((t): t is Token => Boolean(t));

  const handleSelectPayToken = React.useCallback(
    (token: Token) => {
      if (mode === 'buy') {
        if (isAddressEqual(token.address, GCRC_AVATAR_ADDRESS)) {
          setPayTokenKind('gcrc');
        } else {
          setPayTokenKind('sgcrc');
        }
        return;
      }
      setOutcomeIndex(mapTokenToIndex(token));
    },
    [mode, mapTokenToIndex]
  );

  const handleSelectReceiveToken = React.useCallback(
    (token: Token) => {
      if (mode === 'buy') {
        setOutcomeIndex(mapTokenToIndex(token));
      }
    },
    [mode, mapTokenToIndex]
  );

  const handleApprove = React.useCallback(async () => {
    if (!missingApprovals[0]) return;
    const a = missingApprovals[0];
    await approveTokensMutation.mutateAsync({
      tokenAddress: a.address,
      spender: a.spender,
      amount: a.amount,
      chainId: market.chainId,
    });
  }, [approveTokensMutation, missingApprovals, market.chainId]);

  const canSubmit =
    !isDisabled &&
    !insufficientBalance &&
    !isTradePending &&
    !!account &&
    !!quoteData?.trade &&
    !isApprovalLoading;

  const handleSwitchNetwork = React.useCallback(
    () => switchChain({ chainId: market.chainId }),
    [switchChain, market.chainId]
  );

  const sellTokenSymbol = payWithGcrc
    ? 'gCRC'
    : (sellToken?.symbol ?? undefined);

  const collateralSymbol = selectedCollateral?.symbol ?? 's-gCRC';

  const onFormSubmit = React.useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!account || !quoteData?.trade || insufficientBalance || isTradePending)
        return;
      try {
        await executeTrade({
          trade: quoteData.trade,
          account,
          isBuyExactOutputNative: false,
          isSellToNative: false,
          isSeerCredits: isSeerCreditsCollateral,
        });
      } catch (err) {
        console.error('Trade failed:', err);
      }
    },
    [
      account,
      quoteData?.trade,
      insufficientBalance,
      isTradePending,
      executeTrade,
      isSeerCreditsCollateral,
    ]
  );

  return (
      <div
        className={`bg-surface border border-border-muted p-8 rounded-none sticky top-24 ${isDisabled ? 'opacity-90' : ''}`}
      >
        <div className="flex items-center justify-between border-b border-border-muted pb-6 mb-6">
          <h3 className="text-xs font-black uppercase tracking-[0.2em] flex items-center gap-2 text-text-main">
            <span className="w-3 h-3 bg-primary-aquamarine inline-block" />
            Quick Trade
          </h3>
          <div className="flex gap-6">
            <button
              type="button"
              onClick={() => setMode('buy')}
              className={`text-[11px] font-black uppercase pb-1 ${
                mode === 'buy'
                  ? 'border-b-2 border-primary-aquamarine text-text-main'
                  : 'text-text-secondary hover:text-text-main transition-colors'
              }`}
            >
              Buy
            </button>
            <button
              type="button"
              onClick={() => setMode('sell')}
              className={`text-[11px] font-black uppercase pb-1 ${
                mode === 'sell'
                  ? 'border-b-2 border-primary-aquamarine text-text-main'
                  : 'text-text-secondary hover:text-text-main transition-colors'
              }`}
            >
              Sell
            </button>
          </div>
        </div>
        {isDisabled && (
          <div className="mb-4 bg-amber-50 border border-amber-300 px-4 py-3">
            <p className="text-[11px] font-mono text-amber-900">
              This outcome lacks sufficient liquidity for trading. You can mint tokens or provide liquidity.
            </p>
          </div>
        )}
        {insufficientBalance && !isDisabled && (
          <div className="mb-4 bg-red-50 border border-red-300 px-4 py-3">
            <p className="text-[11px] font-mono text-red-900">
              Insufficient balance. You need more {sellTokenSymbol ?? 'tokens'} to complete this trade.
            </p>
          </div>
        )}
        {payWithGcrc && gcrcBalanceError && !isDisabled && (
          <div className="mb-4 bg-amber-50 border border-amber-300 px-4 py-3">
            <p className="text-[11px] font-mono text-amber-900">
              {gcrcBalanceError}
            </p>
          </div>
        )}
        {payWithGcrc && isMiniappMode() && !isDisabled && (
          <div className="mb-4 bg-bg-off-white border border-border-muted px-4 py-3">
            <p className="text-[11px] font-mono text-text-secondary">
              Wrap and swap run as separate on-chain steps. If the swap fails after wrapping, you will hold {collateralSymbol} in your wallet.
            </p>
          </div>
        )}
        <form className="space-y-6" onSubmit={onFormSubmit}>
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-end">
                <label className="text-[11px] font-bold uppercase tracking-[0.12em] text-text-secondary font-mono">
                  Payment Amount
                </label>
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-text-main font-mono">
                  Bal: {payBalance}
                </span>
              </div>
              <div className="flex gap-0 border border-border-muted">
                <div className="relative flex-1">
                  <input
                    id="pay-amount"
                    type="number"
                    placeholder="0.00"
                    min="0"
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    disabled={isDisabled}
                    className="w-full bg-surface border border-border-muted px-3 py-3 text-sm focus:outline-none focus:border-primary-aquamarine rounded-none font-mono text-xl pr-14 !border-r-0"
                  />
                  <button
                    type="button"
                    onClick={() => setAmountToPercent(100)}
                    disabled={isDisabled || payBalanceHuman <= 0}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-bold uppercase tracking-[0.12em] text-primary-aquamarine hover:text-text-main font-mono"
                  >
                    Max
                  </button>
                </div>
                <div className="w-[100px] flex-shrink-0">
                  {payToken && (
                    <TokensDropdown
                      options={payTokenOptions}
                      value={payToken}
                      onSelect={handleSelectPayToken}
                    />
                  )}
                </div>
              </div>
              {payWithGcrc && Number(debouncedAmount) > 0 && (
                <p className="text-[11px] font-mono text-text-secondary">
                  Wrap {debouncedAmount} gCRC → ~{debouncedAmount} {collateralSymbol}, then swap to outcome shares
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-end">
                <label className="text-[11px] font-bold uppercase tracking-[0.12em] text-text-secondary font-mono">
                  Market Outcome
                </label>
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-text-main font-mono">
                  Bal: {receiveBalance}
                </span>
              </div>
              <div className="flex gap-0 border border-border-muted">
                <div className="relative flex-1">
                  <input
                    readOnly
                    type="text"
                    placeholder="0.00"
                    value={
                      quoteIsLoading && Number(amount) > 0
                        ? '…'
                        : displayReceiveAmount
                    }
                    className="w-full bg-surface border border-border-muted px-3 py-3 text-sm focus:outline-none rounded-none font-mono text-xl !border-r-0"
                  />
                </div>
                <div className="w-[100px] flex-shrink-0">
                  {receiveToken && (
                    <TokensDropdown
                      options={receiveTokenOptions}
                      value={receiveToken}
                      onSelect={handleSelectReceiveToken}
                    />
                  )}
                </div>
              </div>
              {mode === 'sell' && !isChildMarket && (
                <p className="text-[11px] font-mono text-text-secondary">
                  You receive {collateralSymbol}. Convert to gCRC via Convert CRC in the menu.
                </p>
              )}
            </div>
          </div>
          {quoteError && Number(amount) > 0 && (
            <p className="mt-4 text-xs text-red-400 pt-2">
              {quoteError.message === 'No route found'
                ? 'Not enough liquidity. Try a smaller amount.'
                : quoteError.message}
            </p>
          )}
          <div className="mt-6 bg-bg-off-white border border-border-muted p-5 flex flex-col gap-3">
            <div className="flex justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-text-secondary font-mono">
                Est. Shares
              </span>
              <span className="font-mono text-sm font-bold text-text-main">
                {displayReceiveAmount}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-text-secondary font-mono">
                Avg Price
              </span>
              <span className="font-mono text-sm font-bold text-text-main">
                {avgPriceDisplay}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-text-secondary font-mono">
                Slippage Tolerance
              </span>
              <span className="font-mono text-sm font-bold text-text-main">0.5%</span>
            </div>
          </div>
          {isWrongChain ? (
            <button
              type="button"
              onClick={handleSwitchNetwork}
              disabled={isSwitchPending}
              className="w-full mt-6 py-4 bg-amber-500 text-black font-black uppercase tracking-widest text-sm rounded-none hover:bg-opacity-90 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSwitchPending ? 'Switching…' : 'Change network'}
            </button>
          ) : !insufficientBalance && needsTokenApproval ? (
            <button
              type="button"
              onClick={() => {
                void handleApprove();
              }}
              disabled={
                approveTokensMutation.isPending || isApprovalLoading
              }
              className="w-full mt-6 py-4 bg-amber-500 text-black font-black uppercase tracking-widest text-sm rounded-none hover:bg-opacity-90 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {approveTokensMutation.isPending || isApprovalLoading
                ? 'Approving…'
                : 'Approve'}
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSubmit}
              className="w-full mt-6 py-4 bg-primary-aquamarine text-white font-bold uppercase tracking-[0.24em] text-[11px] rounded-none hover:bg-opacity-90 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isTradePending ? 'Executing…' : 'Place Trade'}
            </button>
          )}
        </form>
      </div>
  );
}

export default SwapWidget;


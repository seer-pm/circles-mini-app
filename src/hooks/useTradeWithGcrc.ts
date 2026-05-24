import {
  buildTradeCalls7702,
  CoWTrade,
  type NotifierFn,
  type Trade,
  type TradeTokensProps,
  type TxNotifierFn,
} from '@seer-pm/sdk';
import { useTrade } from '@seer-pm/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { sendCalls } from '@wagmi/core';
import type { Address, TransactionReceipt } from 'viem';
import { wagmiConfig } from '../config/wagmi';
import { DEFAULT_MARKET_CHAIN_ID } from '../config/market';
import {
  executeGcrcWrap,
  getGcrcWrapExecution,
} from '../lib/gcrcExecutions';
import { toastify } from '../lib/toastify';
import { invalidateGcrcBalances } from './useGcrcBalance';

export interface UseTradeWithGcrcOptions {
  readonly account: Address | undefined;
  readonly trade: Trade | undefined;
  readonly isSeerCredits: boolean;
  readonly onSuccess: () => void;
  readonly supports7702: boolean;
  readonly orderNotifier: NotifierFn;
  readonly txNotifier: TxNotifierFn;
  readonly payWithGcrc: boolean;
  readonly gcrcWrapAmount: bigint | undefined;
}

export function useTradeWithGcrc({
  account,
  trade,
  isSeerCredits,
  onSuccess,
  supports7702,
  orderNotifier,
  txNotifier,
  payWithGcrc,
  gcrcWrapAmount,
}: UseTradeWithGcrcOptions) {
  const queryClient = useQueryClient();
  const baseTrade = useTrade(
    account,
    trade,
    isSeerCredits,
    onSuccess,
    supports7702,
    orderNotifier,
    txNotifier
  );

  const tradeWithGcrc = useMutation({
    mutationFn: async (props: TradeTokensProps) => {
      const shouldWrap =
        payWithGcrc &&
        gcrcWrapAmount != null &&
        gcrcWrapAmount > 0n &&
        !(props.trade instanceof CoWTrade);

      if (!shouldWrap) {
        return baseTrade.tradeTokens.mutateAsync(props);
      }

      if (!account) {
        throw new Error('Wallet not connected');
      }

      if (supports7702) {
        const wrapExecution = getGcrcWrapExecution(
          gcrcWrapAmount,
          props.trade.chainId
        );
        const tradeCalls = await buildTradeCalls7702(props);
        const calls = [wrapExecution, ...tradeCalls];

        const result = await txNotifier(
          () =>
            sendCalls(wagmiConfig, {
              calls,
              chainId: props.trade.chainId,
            }),
          {
            txSent: { title: 'Wrapping gCRC and executing trade…' },
            txSuccess: { title: 'Trade executed!' },
          }
        );

        if (!result.status) {
          throw result.error;
        }
        return result.receipt as TransactionReceipt;
      }

      const wrapResult = await toastify(
        () => executeGcrcWrap(account, gcrcWrapAmount),
        {
          txSent: { title: 'Wrapping gCRC…', subtitle: 'Confirm in your wallet' },
          txSuccess: { title: 'Wrapped to s-gCRC' },
        }
      );
      if (!wrapResult.status) {
        throw wrapResult.error;
      }

      return baseTrade.tradeTokens.mutateAsync(props);
    },
    onSuccess: (result: TransactionReceipt | string) => {
      if (typeof result === 'string') {
        queryClient.invalidateQueries({ queryKey: ['useCowOrders'] });
      }
      queryClient.invalidateQueries({ queryKey: ['useQuote'] });
      queryClient.invalidateQueries({ queryKey: ['useMarketPositions'] });
      queryClient.invalidateQueries({ queryKey: ['useTokenBalance'] });
      if (payWithGcrc) {
        void invalidateGcrcBalances(
          queryClient,
          account,
          trade?.chainId ?? DEFAULT_MARKET_CHAIN_ID
        );
      }
      onSuccess();
    },
  });

  const isPending = baseTrade.tradeTokens.isPending || tradeWithGcrc.isPending;

  const mutateAsync = payWithGcrc
    ? tradeWithGcrc.mutateAsync
    : baseTrade.tradeTokens.mutateAsync;

  return {
    approvals: baseTrade.approvals,
    tradeTokens: {
      ...baseTrade.tradeTokens,
      mutateAsync,
      isPending,
    },
  };
}

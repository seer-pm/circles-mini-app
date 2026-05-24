import * as React from 'react';
import { Sdk } from '@aboutcircles/sdk';
import { useQueryClient } from '@tanstack/react-query';
import { readContract } from '@wagmi/core';
import { useAccount, useSwitchChain } from 'wagmi';
import { erc20Abi, formatUnits, parseUnits } from 'viem';
import {
  GCRC_AVATAR_ADDRESS,
  getSgCrcCollateral,
} from '../config/circles';
import { DEFAULT_MARKET_CHAIN_ID } from '../config/market';
import { createWagmiCirclesRunner } from '../lib/wagmiCirclesRunner';
import { wagmiConfig } from '../config/wagmi';
import { toastError, toastInfo, toastSuccess } from '../lib/toastify';
import { useCirclesWalletAddress } from './useCirclesWallet';
import { invalidateGcrcBalances, useGcrcBalance } from './useGcrcBalance';

const CRC_DECIMALS = 18;

export type ConvertDirection = 'wrap' | 'unwrap';

function resolveConnectedAddress(
  wagmiAddress: string | undefined,
  hostAddress: string | null
): string | undefined {
  return wagmiAddress ?? hostAddress ?? undefined;
}

export function useGcrcConvert() {
  const queryClient = useQueryClient();
  const collateral = React.useMemo(() => getSgCrcCollateral(), []);
  const hostAddress = useCirclesWalletAddress();
  const { address: wagmiAddress, chainId, isConnected } = useAccount();
  const address = resolveConnectedAddress(wagmiAddress, hostAddress);
  const { switchChain, isPending: isSwitchPending } = useSwitchChain();

  const isWrongChain =
    isConnected && chainId != null && chainId !== DEFAULT_MARKET_CHAIN_ID;

  const {
    gcrcBalance,
    isLoading: isLoadingGcrc,
    error: gcrcBalanceError,
    refetch: refetchGcrc,
    isConnected: gcrcHookConnected,
  } = useGcrcBalance();

  const [sgcrcBalance, setSgcrcBalance] = React.useState<bigint | undefined>();
  const [isLoadingSg, setIsLoadingSg] = React.useState(false);
  const [avatarError, setAvatarError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const fetchSgBalance = React.useCallback(async () => {
    if (!address || isWrongChain) {
      setSgcrcBalance(undefined);
      return;
    }

    setIsLoadingSg(true);
    try {
      const sgBalance = await readContract(wagmiConfig, {
        address: collateral.address,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: [address as `0x${string}`],
        chainId: DEFAULT_MARKET_CHAIN_ID,
      });
      setSgcrcBalance(sgBalance);
    } catch {
      setSgcrcBalance(undefined);
    } finally {
      setIsLoadingSg(false);
    }
  }, [address, collateral.address, isWrongChain]);

  React.useEffect(() => {
    void fetchSgBalance();
  }, [fetchSgBalance]);

  const fetchBalances = React.useCallback(async () => {
    await Promise.all([refetchGcrc(), fetchSgBalance()]);
  }, [refetchGcrc, fetchSgBalance]);

  const switchToGnosis = React.useCallback(() => {
    switchChain({ chainId: DEFAULT_MARKET_CHAIN_ID });
  }, [switchChain]);

  const execute = React.useCallback(
    async (direction: ConvertDirection, amountInput: string) => {
      if (!address) return;
      if (isWrongChain) {
        switchToGnosis();
        return;
      }

      let amount: bigint;
      try {
        const decimals =
          direction === 'wrap' ? CRC_DECIMALS : collateral.decimals;
        amount = parseUnits(amountInput, decimals);
      } catch {
        toastError({ title: 'Invalid amount' });
        return;
      }

      if (amount <= 0n) {
        toastError({ title: 'Enter an amount greater than zero' });
        return;
      }

      const sourceBalance =
        direction === 'wrap' ? gcrcBalance : sgcrcBalance;
      if (sourceBalance != null && amount > sourceBalance) {
        toastError({ title: 'Amount exceeds balance' });
        return;
      }

      setIsSubmitting(true);
      setAvatarError(null);
      const isWrap = direction === 'wrap';
      toastInfo({
        title: isWrap ? 'Wrapping gCRC…' : 'Unwrapping s-gCRC…',
        subtitle: 'Confirm in your wallet',
      });

      try {
        const runner = createWagmiCirclesRunner();
        await runner.init();
        const sdk = new Sdk(undefined, runner);
        const avatar = await sdk.getAvatar(address as `0x${string}`);

        if (isWrap) {
          await avatar.wrap.asInflationary(GCRC_AVATAR_ADDRESS, amount);
        } else {
          await avatar.wrap.unwrapInflationary(collateral.address, amount);
        }

        toastSuccess({
          title: isWrap ? 'Wrapped to s-gCRC' : 'Unwrapped to gCRC',
        });
        await Promise.all([
          fetchBalances(),
          invalidateGcrcBalances(
            queryClient,
            address,
            DEFAULT_MARKET_CHAIN_ID
          ),
          queryClient.invalidateQueries({ queryKey: ['useTokenBalance'] }),
        ]);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Transaction failed';
        if (
          message.includes('Avatar not found') ||
          message.includes('SDK_AVATAR_NOT_FOUND')
        ) {
          setAvatarError(
            'This wallet is not registered as a Circles avatar. Open the Circles app to create your identity first.'
          );
        }
        toastError({ title: message });
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      address,
      collateral.address,
      collateral.decimals,
      fetchBalances,
      gcrcBalance,
      isWrongChain,
      queryClient,
      sgcrcBalance,
      switchToGnosis,
    ]
  );

  const gcrcFormatted =
    gcrcBalance != null
      ? formatUnits(gcrcBalance, CRC_DECIMALS)
      : undefined;
  const sgcrcFormatted =
    sgcrcBalance != null
      ? formatUnits(sgcrcBalance, collateral.decimals)
      : undefined;

  const isLoadingBalances = isLoadingGcrc || isLoadingSg;
  const balanceError = gcrcBalanceError ?? avatarError;

  return {
    collateral,
    gcrcBalance,
    sgcrcBalance,
    gcrcFormatted,
    sgcrcFormatted,
    isLoadingBalances,
    isSubmitting,
    isWrongChain,
    isSwitchPending,
    isConnected: gcrcHookConnected,
    avatarError: balanceError,
    switchToGnosis,
    execute,
    refetchBalances: fetchBalances,
  };
}

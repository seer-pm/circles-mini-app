import * as React from 'react';
import { Sdk } from '@aboutcircles/sdk';
import type { TokenBalance } from '@aboutcircles/sdk-types';
import { readContract } from '@wagmi/core';
import { useAccount, useSwitchChain } from 'wagmi';
import { erc20Abi, formatUnits, parseAbi, parseUnits } from 'viem';
import {
  CIRCLES_HUB_V2_ADDRESS,
  GCRC_ERC1155_TOKEN_ID,
  GCRC_AVATAR_ADDRESS,
  getSgCrcCollateral,
} from '../config/circles';
import { DEFAULT_MARKET_CHAIN_ID } from '../config/market';
import { createWagmiCirclesRunner } from '../lib/wagmiCirclesRunner';
import { wagmiConfig } from '../config/wagmi';
import { toastError, toastInfo, toastSuccess } from '../lib/toastify';
import { useCirclesWalletAddress } from './useCirclesWallet';

const CRC_DECIMALS = 18;

export type ConvertDirection = 'wrap' | 'unwrap';

function normalizeAddress(addr: string): string {
  return addr.toLowerCase();
}

/** Unwrapped gCRC (ERC-1155) from circles_getTokenBalances — uses attoCircles, not `balance`. */
function findGcrcBalance(balances: TokenBalance[]): bigint {
  const target = normalizeAddress(GCRC_AVATAR_ADDRESS);
  const entry = balances.find(
    (b) =>
      (normalizeAddress(b.tokenAddress) === target ||
        normalizeAddress(b.tokenId) === target) &&
      !b.isWrapped
  );
  return entry?.attoCircles ?? 0n;
}

function resolveConnectedAddress(
  wagmiAddress: string | undefined,
  hostAddress: string | null
): string | undefined {
  return wagmiAddress ?? hostAddress ?? undefined;
}

const hubBalanceOfAbi = parseAbi([
  'function balanceOf(address account, uint256 id) view returns (uint256)',
]);

async function fetchGcrcBalanceFromHub(holder: `0x${string}`): Promise<bigint> {
  return readContract(wagmiConfig, {
    address: CIRCLES_HUB_V2_ADDRESS,
    abi: hubBalanceOfAbi,
    functionName: 'balanceOf',
    args: [holder, GCRC_ERC1155_TOKEN_ID],
    chainId: DEFAULT_MARKET_CHAIN_ID,
  });
}

export function useGcrcConvert() {
  const collateral = React.useMemo(() => getSgCrcCollateral(), []);
  const hostAddress = useCirclesWalletAddress();
  const { address: wagmiAddress, chainId, isConnected } = useAccount();
  const address = resolveConnectedAddress(wagmiAddress, hostAddress);
  const { switchChain, isPending: isSwitchPending } = useSwitchChain();

  const isWrongChain =
    isConnected && chainId != null && chainId !== DEFAULT_MARKET_CHAIN_ID;

  const [gcrcBalance, setGcrcBalance] = React.useState<bigint | undefined>();
  const [sgcrcBalance, setSgcrcBalance] = React.useState<bigint | undefined>();
  const [isLoadingBalances, setIsLoadingBalances] = React.useState(false);
  const [avatarError, setAvatarError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const fetchBalances = React.useCallback(async () => {
    if (!address || isWrongChain) {
      setGcrcBalance(undefined);
      setSgcrcBalance(undefined);
      setAvatarError(null);
      return;
    }

    setIsLoadingBalances(true);
    setAvatarError(null);

    try {
      const sdk = new Sdk();
      const [sgBalance, tokenBalances] = await Promise.all([
        readContract(wagmiConfig, {
          address: collateral.address,
          abi: erc20Abi,
          functionName: 'balanceOf',
          args: [address as `0x${string}`],
          chainId: DEFAULT_MARKET_CHAIN_ID,
        }) as Promise<bigint>,
        sdk.data.getBalances(address as `0x${string}`),
      ]);

      setSgcrcBalance(sgBalance);

      let gcrc = findGcrcBalance(tokenBalances);
      if (gcrc === 0n) {
        gcrc = await fetchGcrcBalanceFromHub(address as `0x${string}`);
      }
      setGcrcBalance(gcrc);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to load balances';
      setAvatarError(message);
      setGcrcBalance(undefined);
      setSgcrcBalance(undefined);
    } finally {
      setIsLoadingBalances(false);
    }
  }, [address, collateral.address, isWrongChain]);

  React.useEffect(() => {
    void fetchBalances();
  }, [fetchBalances]);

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
        await fetchBalances();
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
    isConnected: Boolean(address),
    avatarError,
    switchToGnosis,
    execute,
    refetchBalances: fetchBalances,
  };
}

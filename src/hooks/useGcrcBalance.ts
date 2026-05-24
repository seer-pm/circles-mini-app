import { Sdk } from '@aboutcircles/sdk';
import type { TokenBalance } from '@aboutcircles/sdk-types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { readContract } from '@wagmi/core';
import { useAccount } from 'wagmi';
import { parseAbi } from 'viem';
import {
  CIRCLES_HUB_V2_ADDRESS,
  GCRC_ERC1155_TOKEN_ID,
  GCRC_AVATAR_ADDRESS,
} from '../config/circles';
import { DEFAULT_MARKET_CHAIN_ID } from '../config/market';
import { wagmiConfig } from '../config/wagmi';
import { useCirclesWalletAddress } from './useCirclesWallet';

function normalizeAddress(addr: string): string {
  return addr.toLowerCase();
}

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

export async function fetchGcrcBalance(
  holder: `0x${string}`
): Promise<bigint> {
  const sdk = new Sdk();
  const tokenBalances = await sdk.data.getBalances(holder);
  let gcrc = findGcrcBalance(tokenBalances);
  if (gcrc === 0n) {
    gcrc = await fetchGcrcBalanceFromHub(holder);
  }
  return gcrc;
}

export function getGcrcBalanceQueryKey(
  address: string | undefined,
  chainId: number = DEFAULT_MARKET_CHAIN_ID
) {
  return ['gcrcBalance', address?.toLowerCase() ?? '', chainId] as const;
}

/** Invalidate gCRC balance everywhere (swap widget, convert modal, etc.). */
export function invalidateGcrcBalances(
  queryClient: ReturnType<typeof useQueryClient>,
  address?: string,
  chainId: number = DEFAULT_MARKET_CHAIN_ID
) {
  if (address) {
    return queryClient.invalidateQueries({
      queryKey: getGcrcBalanceQueryKey(address, chainId),
    });
  }
  return queryClient.invalidateQueries({ queryKey: ['gcrcBalance'] });
}

export function useGcrcBalance(chainId: number = DEFAULT_MARKET_CHAIN_ID) {
  const hostAddress = useCirclesWalletAddress();
  const { address: wagmiAddress, chainId: connectedChainId, isConnected } =
    useAccount();
  const address = resolveConnectedAddress(wagmiAddress, hostAddress);

  const isWrongChain =
    isConnected && connectedChainId != null && connectedChainId !== chainId;

  const query = useQuery({
    queryKey: getGcrcBalanceQueryKey(address, chainId),
    queryFn: () => fetchGcrcBalance(address as `0x${string}`),
    enabled: Boolean(address) && !isWrongChain,
  });

  const error =
    query.error instanceof Error
      ? query.error.message
      : query.error
        ? 'Failed to load gCRC balance'
        : null;

  return {
    gcrcBalance: query.data,
    isLoading: query.isLoading,
    error,
    refetch: query.refetch,
    isWrongChain,
    isConnected: Boolean(address),
    address,
  };
}

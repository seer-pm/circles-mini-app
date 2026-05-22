import { getActivePrimaryCollateral } from '@seer-pm/sdk';
import type { Address } from 'viem';
import { DEFAULT_MARKET_CHAIN_ID } from './market';

/** Circles Hub V2 on Gnosis — ERC-1155 balances for CRC tokens. */
export const CIRCLES_HUB_V2_ADDRESS =
  '0xc12C1E50ABB450d6205Ea2C3Fa861b3B834d13e8' as Address;

/** Global CRC avatar (ERC-1155) underlying the inflationary s-gCRC wrapper. */
export const GCRC_AVATAR_ADDRESS =
  '0xC19BC204eb1c1D5B3FE500E5E5dfaBaB625F286c' as Address;

/** ERC-1155 token id for gCRC is the avatar address interpreted as uint256. */
export const GCRC_ERC1155_TOKEN_ID = BigInt(GCRC_AVATAR_ADDRESS);

export function getSgCrcCollateral() {
  return getActivePrimaryCollateral(DEFAULT_MARKET_CHAIN_ID);
}

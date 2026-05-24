import { Sdk } from '@aboutcircles/sdk';
import type { Execution } from '@seer-pm/sdk';
import { encodeFunctionData, parseAbi } from 'viem';
import {
  CIRCLES_HUB_V2_ADDRESS,
  GCRC_AVATAR_ADDRESS,
} from '../config/circles';
import { createWagmiCirclesRunner } from './wagmiCirclesRunner';

/** Circles Hub V2 — inflationary wrap (matches @aboutcircles/sdk CirclesType.Inflation). */
const CIRCLES_TYPE_INFLATIONARY = 1;

const hubWrapAbi = parseAbi([
  'function wrap(address _avatar, uint256 _amount, uint8 _circlesType) external',
]);

/** 1:1 preview: inflationary gCRC wrap mints the same atto-circles amount as s-gCRC. */
export function previewGcrcToSgCrc(gcrcAmount: bigint): bigint {
  return gcrcAmount;
}

export function getGcrcWrapExecution(
  amount: bigint,
  chainId: number
): Execution {
  return {
    to: CIRCLES_HUB_V2_ADDRESS,
    value: 0n,
    data: encodeFunctionData({
      abi: hubWrapAbi,
      functionName: 'wrap',
      args: [GCRC_AVATAR_ADDRESS, amount, CIRCLES_TYPE_INFLATIONARY],
    }),
    chainId,
  };
}

/** Wrap gCRC → s-gCRC via Circles SDK (standalone tx, fallback when batch unavailable). */
export async function executeGcrcWrap(
  account: `0x${string}`,
  amount: bigint
): Promise<void> {
  const runner = createWagmiCirclesRunner();
  await runner.init();
  const sdk = new Sdk(undefined, runner);
  const avatar = await sdk.getAvatar(account);
  await avatar.wrap.asInflationary(GCRC_AVATAR_ADDRESS, amount);
}

import { configureCollateral, configureRpcProviders, ChainId } from '@seer-pm/sdk';
import { CIRCLES_COLLATERAL_PROFILE } from './app';
import { gnosisPrimaryRpcUrl } from './rpc';

/** Seer SDK boot — Circles collateral only (s-gCRC on Gnosis). */
export function configureSeerSdk(): void {
  configureCollateral(CIRCLES_COLLATERAL_PROFILE);
  configureRpcProviders({
    [ChainId.GNOSIS]: gnosisPrimaryRpcUrl,
  });
}

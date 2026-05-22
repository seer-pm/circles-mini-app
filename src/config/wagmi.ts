import { getDefaultConfig } from 'connectkit';
import { createConfig } from 'wagmi';
import { gnosis } from 'wagmi/chains';
import { fallback, http, type Chain } from 'viem';
import { circlesMiniApp, isMiniappMode } from '../lib/circlesMiniAppConnector';
import { APP_CONFIG } from './app';
import { gnosisCustomRpcUrl } from './rpc';

const walletConnectProjectId =
  import.meta.env.VITE_REOWN_PROJECT_ID ?? '';

if (
  typeof window !== 'undefined' &&
  !isMiniappMode() &&
  !walletConnectProjectId
) {
  console.warn(
    'VITE_REOWN_PROJECT_ID is not set. Get a project ID at https://dashboard.reown.com and add it to .env'
  );
}

const getTransport = (chain: Chain, customRpc?: string) => {
  const publicRpc = chain.rpcUrls.default?.http[0];

  if (customRpc && publicRpc) {
    return fallback([http(customRpc), http(publicRpc)]);
  }

  if (customRpc) {
    return http(customRpc);
  }

  if (publicRpc) {
    return http(publicRpc);
  }

  throw new Error(`No RPC URL available for chain ${chain.id}`);
};

const gnosisTransport = getTransport(gnosis, gnosisCustomRpcUrl);

export const networks = [gnosis] as const;

function createEmbeddedConfig() {
  return createConfig({
    chains: [...networks],
    connectors: [circlesMiniApp()],
    transports: { [gnosis.id]: gnosisTransport },
    ssr: false,
  });
}

function createConnectKitConfig() {
  return createConfig(
    getDefaultConfig({
      chains: [...networks],
      transports: { [gnosis.id]: gnosisTransport },
      walletConnectProjectId,
      appName: APP_CONFIG.name,
      appDescription: APP_CONFIG.description,
      appUrl: typeof window !== 'undefined' ? window.location.origin : '',
      appIcon: 'https://avatars.githubusercontent.com/u/179229932',
      ssr: false,
    })
  );
}

export const isEmbeddedMiniapp =
  typeof window !== 'undefined' && isMiniappMode();
console.log("isEmbeddedMiniapp", isEmbeddedMiniapp);
export const wagmiConfig = isEmbeddedMiniapp
  ? createEmbeddedConfig()
  : createConnectKitConfig();

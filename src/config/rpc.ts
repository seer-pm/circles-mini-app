import { gnosis } from 'wagmi/chains';

export const gnosisCustomRpcUrl = import.meta.env.VITE_GNOSIS_RPC_URL as
  | string
  | undefined;

export const gnosisPrimaryRpcUrl =
  gnosisCustomRpcUrl ?? gnosis.rpcUrls.default.http[0];

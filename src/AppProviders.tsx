import type { ReactNode } from 'react';
import { ConnectKitProvider } from 'connectkit';
import { isEmbeddedMiniapp } from './config/wagmi';

export function AppProviders({ children }: { children: ReactNode }) {
  if (isEmbeddedMiniapp) {
    return <>{children}</>;
  }
  return <ConnectKitProvider>{children}</ConnectKitProvider>;
}

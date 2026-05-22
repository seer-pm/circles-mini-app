import * as React from 'react';
import { onWalletChange } from '@aboutcircles/miniapp-sdk';
import { useConnect, useConnection } from 'wagmi';
import { circlesMiniApp } from '../lib/circlesMiniAppConnector';
import { isEmbeddedMiniapp } from '../config/wagmi';

export function useCirclesWalletAddress(): string | null {
  const [address, setAddress] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isEmbeddedMiniapp) return;
    return onWalletChange(setAddress);
  }, []);

  return address;
}

/** Auto-connect wagmi when the Circles host provides an address. */
export function useCirclesAutoConnect(): void {
  const { status } = useConnection();
  const { connect } = useConnect();

  React.useEffect(() => {
    if (!isEmbeddedMiniapp || status === 'connected') return;

    return onWalletChange((addr) => {
      if (addr && status !== 'connected') {
        connect({ connector: circlesMiniApp() });
      }
    });
  }, [connect, status]);
}

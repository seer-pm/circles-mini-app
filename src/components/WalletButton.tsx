import * as React from 'react';
import { ConnectKitButton } from 'connectkit';
import { useConnection } from 'wagmi';
import { APP_CONFIG } from '../config/app';
import { isEmbeddedMiniapp } from '../config/wagmi';
import { useCirclesProfile } from '../hooks/useCirclesProfile';
import { useCirclesWalletAddress } from '../hooks/useCirclesWallet';

function truncateAddress(address: string, chars = 6): string {
  return `${address.slice(0, chars)}...${address.slice(-4)}`;
}

const buttonClassName =
  'inline-flex items-center gap-2 px-5 py-2.5 bg-text-main text-surface border border-text-main rounded-none text-[11px] font-bold uppercase tracking-[0.16em] hover:bg-surface hover:text-text-main transition-colors group';

function CirclesEmbeddedWalletButton(): React.ReactElement {
  const hostAddress = useCirclesWalletAddress();
  const { address: wagmiAddress } = useConnection();
  const address = wagmiAddress ?? hostAddress ?? undefined;
  const { displayName } = useCirclesProfile(address);
console.log(address);
  const label = address
    ? displayName ?? truncateAddress(address)
    : APP_CONFIG.openInCirclesLabel;

  return (
    <button type="button" className={buttonClassName} disabled={!address}>
      <span className="material-symbols-outlined text-primary-aquamarine text-[20px] group-hover:scale-110 transition-transform">
        account_balance_wallet
      </span>
      <span>{label}</span>
    </button>
  );
}

export function WalletButton(): React.ReactElement {
  if (isEmbeddedMiniapp) {
    return <CirclesEmbeddedWalletButton />;
  }

  return (
    <ConnectKitButton.Custom>
      {({
        isConnected,
        address,
        show,
      }: {
        isConnected: boolean;
        address?: string;
        show?: () => void;
      }) => (
        <button
          type="button"
          onClick={() => show?.()}
          className={buttonClassName}
        >
          <span className="material-symbols-outlined text-primary-aquamarine text-[20px] group-hover:scale-110 transition-transform">
            account_balance_wallet
          </span>
          <span>
            {isConnected && address
              ? truncateAddress(address)
              : APP_CONFIG.connectWalletLabel}
          </span>
        </button>
      )}
    </ConnectKitButton.Custom>
  );
}

export default WalletButton;

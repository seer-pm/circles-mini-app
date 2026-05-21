import * as React from 'react';
import { Link } from 'react-router-dom';
import { ConnectKitButton } from 'connectkit';

export const HEADER_CONFIG = {
  badge: 'National',
  title: 'Seer',
  titleHighlight: 'Template',
  titleSuffix: '',
  connectWalletLabel: 'Connect Wallet',
};

function truncateAddress(address: string, chars = 6): string {
  return `${address.slice(0, chars)}...${address.slice(-4)}`;
}

export interface MainHeaderProps {
  readonly className?: string;
}

export const MainHeader: React.FC<MainHeaderProps> = ({ className = '' }) => {
  return (
    <header
      className={`border-b border-border-muted px-6 lg:px-20 py-4 flex items-center justify-between sticky top-0 z-50 bg-surface ${className}`}
    >
      <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="flex items-center gap-2 group transition-all hover:opacity-80"
          >
            <div className="w-8 h-8 bg-surface border border-border-muted rounded-none flex items-center justify-center">
              <span className="material-symbols-outlined text-primary-aquamarine text-xl font-bold">
                analytics
              </span>
            </div>
            <span className="text-xl font-extrabold tracking-tighter text-text-main uppercase">
              {HEADER_CONFIG.title}{' '}
              <span className="text-primary-aquamarine font-light">
                {HEADER_CONFIG.titleHighlight}
              </span>
              {HEADER_CONFIG.titleSuffix ? (
                <span className="text-text-secondary"> {HEADER_CONFIG.titleSuffix}</span>
              ) : null}
            </span>
          </Link>
        </div>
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
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-text-main text-surface border border-text-main rounded-none text-[11px] font-bold uppercase tracking-[0.16em] hover:bg-surface hover:text-text-main transition-colors group"
            >
              <span className="material-symbols-outlined text-primary-aquamarine text-[20px] group-hover:scale-110 transition-transform">
                account_balance_wallet
              </span>
              <span>
                {isConnected && address
                  ? truncateAddress(address)
                  : HEADER_CONFIG.connectWalletLabel}
              </span>
            </button>
          )}
        </ConnectKitButton.Custom>
      </div>
    </header>
  );
};

export default MainHeader;

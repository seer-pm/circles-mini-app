import * as React from 'react';
import { Link } from 'react-router-dom';
import { APP_CONFIG } from '../config/app';
import { WalletButton } from './WalletButton';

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
              {APP_CONFIG.shortName}{' '}
              <span className="text-primary-aquamarine font-light">
                {APP_CONFIG.titleHighlight}
              </span>
            </span>
          </Link>
        </div>
        <WalletButton />
      </div>
    </header>
  );
};

export default MainHeader;

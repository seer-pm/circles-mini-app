import * as React from 'react';
import { Link } from 'react-router-dom';
import { useAccount } from 'wagmi';
import { APP_CONFIG } from '../config/app';
import { GcrcConvertModal } from './GcrcConvertModal';
import { WalletButton } from './WalletButton';

export interface MainHeaderProps {
  readonly className?: string;
}

const headerActionClassName =
  'inline-flex items-center gap-2 px-4 py-2.5 bg-surface text-text-main border border-border-muted rounded-none text-[11px] font-bold uppercase tracking-[0.16em] hover:border-text-main transition-colors';

export const MainHeader: React.FC<MainHeaderProps> = ({ className = '' }) => {
  const { isConnected } = useAccount();
  const [isConvertOpen, setIsConvertOpen] = React.useState(false);

  return (
    <>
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
          <div className="flex items-center gap-2">
            {isConnected && (
              <button
                type="button"
                onClick={() => setIsConvertOpen(true)}
                className={headerActionClassName}
              >
                <span className="material-symbols-outlined text-primary-aquamarine text-[18px]">
                  swap_horiz
                </span>
                <span className="hidden sm:inline">Convert CRC</span>
              </button>
            )}
            <WalletButton />
          </div>
        </div>
      </header>
      <GcrcConvertModal
        isOpen={isConvertOpen}
        onClose={() => setIsConvertOpen(false)}
      />
    </>
  );
};

export default MainHeader;

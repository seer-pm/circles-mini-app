import * as React from 'react';
import { APP_CONFIG } from '../config/app';

export interface FooterProps {
  readonly className?: string;
}

export const Footer: React.FC<FooterProps> = ({
  className = '',
}) => {
  return (
    <footer
      className={`border-t border-border-muted px-6 lg:px-20 py-8 bg-surface mt-auto ${className}`}
    >
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-surface border border-border-muted rounded-none flex items-center justify-center">
              <span className="material-symbols-outlined text-primary-aquamarine text-xl font-bold">
                analytics
              </span>
            </div>
            <span className="text-sm font-black tracking-[0.3em] text-text-main uppercase">
              {APP_CONFIG.shortName}{' '}
              <span className="text-primary-aquamarine">{APP_CONFIG.titleHighlight}</span>
            </span>
          </div>
        </div>
        <div className="flex items-center gap-8 text-[10px] font-bold uppercase text-text-secondary">
          <a
            href={APP_CONFIG.seerUrl}
            target="_blank"
            rel="noreferrer"
            className="tracking-widest hover:text-primary-aquamarine transition-colors"
          >
            Seer
          </a>
          <a
            href={APP_CONFIG.circlesUrl}
            target="_blank"
            rel="noreferrer"
            className="tracking-widest hover:text-primary-aquamarine transition-colors"
          >
            Circles
          </a>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

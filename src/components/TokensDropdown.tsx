import * as React from 'react';
import type { Token } from '@seer-pm/sdk';

export interface TokensDropdownProps {
  readonly options: readonly Token[];
  readonly value: Token;
  readonly onSelect: (value: Token) => void;
}

export function TokensDropdown({
  options,
  value,
  onSelect,
}: TokensDropdownProps): React.ReactElement {
  const [open, setOpen] = React.useState(false);
  const selected = options.find((t) => t.address === value.address);
  const label = selected?.symbol ?? value.symbol;

  if (options.length <= 1) {
    return (
      <div
        className="w-[100px] h-full flex items-center border-l border-border-muted bg-surface cursor-default px-3"
      >
        <span className="font-bold text-[11px] uppercase tracking-[0.12em] text-text-main truncate">
          {label}
        </span>
      </div>
    );
  }

  return (
    <div className="relative w-[100px] h-full">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full h-full bg-surface border-l border-border-muted px-3 py-3 flex items-center justify-between gap-2 cursor-pointer transition-colors"
      >
        <span className="font-bold text-[11px] uppercase tracking-[0.12em] text-text-main">
          {label}
        </span>
        <span className="material-symbols-outlined text-sm text-text-secondary">
          expand_more
        </span>
      </button>
      {open && (
        <>
          <div
            className="fixed inset-0 z-20"
            aria-hidden
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-full mt-1 z-30 py-1 bg-surface border border-border-muted rounded-none shadow-xl min-w-[100%]">
            {options.map((token) => (
              <button
                key={token.address}
                type="button"
                onClick={() => {
                  onSelect(token);
                  setOpen(false);
                }}
                className={`w-full px-4 py-2 text-left font-bold text-[11px] uppercase tracking-[0.12em] ${
                  value.address === token.address
                    ? 'text-primary-aquamarine bg-primary-aquamarine/5'
                    : 'text-text-secondary hover:bg-bg-off-white'
                }`}
              >
                {token.symbol}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default TokensDropdown;

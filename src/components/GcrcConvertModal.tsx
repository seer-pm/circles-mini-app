import * as React from 'react';
import { formatUnits } from 'viem';
import {
  useGcrcConvert,
  type ConvertDirection,
} from '../hooks/useGcrcConvert';

export interface GcrcConvertModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

export function GcrcConvertModal({
  isOpen,
  onClose,
}: GcrcConvertModalProps): React.ReactElement | null {
  const {
    collateral,
    gcrcFormatted,
    sgcrcFormatted,
    gcrcBalance,
    sgcrcBalance,
    isLoadingBalances,
    isSubmitting,
    isWrongChain,
    isSwitchPending,
    isConnected,
    avatarError,
    switchToGnosis,
    execute,
  } = useGcrcConvert();

  const [direction, setDirection] = React.useState<ConvertDirection>('wrap');
  const [amount, setAmount] = React.useState('');

  React.useEffect(() => {
    if (!isOpen) {
      setAmount('');
      setDirection('wrap');
    }
  }, [isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sourceSymbol = direction === 'wrap' ? 'gCRC' : collateral.symbol;
  const targetSymbol = direction === 'wrap' ? collateral.symbol : 'gCRC';
  const sourceFormatted = direction === 'wrap' ? gcrcFormatted : sgcrcFormatted;
  const sourceBalance = direction === 'wrap' ? gcrcBalance : sgcrcBalance;
  const sourceDecimals =
    direction === 'wrap' ? 18 : collateral.decimals;

  const handleMax = () => {
    if (sourceBalance == null || sourceBalance <= 0n) return;
    setAmount(formatUnits(sourceBalance, sourceDecimals));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void execute(direction, amount);
  };

  const canSubmit =
    isConnected &&
    !isWrongChain &&
    !avatarError &&
    !isSubmitting &&
    !isLoadingBalances &&
    amount.trim() !== '';

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-labelledby="gcrc-convert-title"
        aria-modal="true"
        className="relative w-full max-w-md bg-surface border border-border-muted shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-muted">
          <h2
            id="gcrc-convert-title"
            className="text-sm font-black uppercase tracking-[0.2em] text-text-main"
          >
            Convert CRC
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-text-secondary hover:text-text-main transition-colors"
            aria-label="Close"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 flex flex-col gap-5">
          <p className="text-xs text-text-secondary leading-relaxed">
            Markets on this app use {collateral.symbol}. Wrap native gCRC to
            trade, or unwrap back to Circles ERC-1155 balances.
          </p>

          <div className="flex border border-border-muted">
            <button
              type="button"
              onClick={() => setDirection('wrap')}
              className={`flex-1 py-2.5 text-[11px] font-bold uppercase tracking-[0.16em] transition-colors ${
                direction === 'wrap'
                  ? 'bg-text-main text-surface'
                  : 'bg-surface text-text-secondary hover:text-text-main'
              }`}
            >
              Wrap gCRC → {collateral.symbol}
            </button>
            <button
              type="button"
              onClick={() => setDirection('unwrap')}
              className={`flex-1 py-2.5 text-[11px] font-bold uppercase tracking-[0.16em] transition-colors border-l border-border-muted ${
                direction === 'unwrap'
                  ? 'bg-text-main text-surface'
                  : 'bg-surface text-text-secondary hover:text-text-main'
              }`}
            >
              Unwrap {collateral.symbol} → gCRC
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[11px] uppercase tracking-[0.14em]">
            <div className="border border-border-muted p-3">
              <span className="text-text-secondary block mb-1">gCRC</span>
              <span className="font-bold text-text-main tabular-nums">
                {isLoadingBalances
                  ? '…'
                  : gcrcFormatted != null
                    ? Number(gcrcFormatted).toFixed(4)
                    : '—'}
              </span>
            </div>
            <div className="border border-border-muted p-3">
              <span className="text-text-secondary block mb-1">
                {collateral.symbol}
              </span>
              <span className="font-bold text-text-main tabular-nums">
                {isLoadingBalances
                  ? '…'
                  : sgcrcFormatted != null
                    ? Number(sgcrcFormatted).toFixed(4)
                    : '—'}
              </span>
            </div>
          </div>

          {!isConnected && (
            <p className="text-xs text-amber-700">
              Connect your wallet to convert between gCRC and{' '}
              {collateral.symbol}.
            </p>
          )}

          {isWrongChain && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-amber-700">
                Switch to Gnosis to wrap or unwrap.
              </p>
              <button
                type="button"
                onClick={switchToGnosis}
                disabled={isSwitchPending}
                className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary-aquamarine hover:underline disabled:opacity-50"
              >
                {isSwitchPending ? 'Switching…' : 'Switch to Gnosis'}
              </button>
            </div>
          )}

          {avatarError && (
            <p className="text-xs text-red-600">{avatarError}</p>
          )}

          <div>
            <label
              htmlFor="gcrc-amount"
              className="block text-[11px] font-bold uppercase tracking-[0.16em] text-text-secondary mb-2"
            >
              Amount ({sourceSymbol} → {targetSymbol})
            </label>
            <div className="flex gap-2">
              <input
                id="gcrc-amount"
                type="text"
                inputMode="decimal"
                placeholder="0.0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={
                  !isConnected || isWrongChain || !!avatarError || isSubmitting
                }
                className="flex-1 min-w-0 px-3 py-2.5 border border-border-muted bg-surface text-text-main text-sm font-medium tabular-nums focus:outline-none focus:border-text-main disabled:opacity-50"
              />
              <button
                type="button"
                onClick={handleMax}
                disabled={
                  !isConnected ||
                  isWrongChain ||
                  !!avatarError ||
                  sourceBalance == null ||
                  sourceBalance <= 0n
                }
                className="px-4 py-2.5 border border-border-muted text-[11px] font-bold uppercase tracking-[0.14em] text-text-secondary hover:text-text-main hover:border-text-main transition-colors disabled:opacity-50"
              >
                Max
              </button>
            </div>
            {sourceFormatted != null && (
              <p className="mt-1.5 text-[11px] text-text-secondary">
                Available: {Number(sourceFormatted).toFixed(4)} {sourceSymbol}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full py-3 bg-text-main text-surface text-[11px] font-bold uppercase tracking-[0.18em] hover:bg-surface hover:text-text-main border border-text-main transition-colors disabled:opacity-40 disabled:pointer-events-none"
          >
            {isSubmitting
              ? 'Confirm in wallet…'
              : direction === 'wrap'
                ? `Wrap to ${collateral.symbol}`
                : 'Unwrap to gCRC'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default GcrcConvertModal;

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'default';
}

type ConfirmFn = (options: ConfirmOptions | string) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export const useConfirm = (): ConfirmFn => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    return async (opts) => window.confirm(typeof opts === 'string' ? opts : opts.message);
  }
  return ctx;
};

interface ActiveDialog {
  options: ConfirmOptions;
  resolve: (value: boolean) => void;
}

export const ConfirmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dialog, setDialog] = useState<ActiveDialog | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  const confirm = useCallback<ConfirmFn>((input) => {
    const options: ConfirmOptions =
      typeof input === 'string' ? { message: input } : input;
    return new Promise<boolean>((resolve) => {
      setDialog({ options, resolve });
    });
  }, []);

  const handleClose = useCallback((result: boolean) => {
    setDialog((current) => {
      if (current) {
        current.resolve(result);
      }
      return null;
    });
  }, []);

  useEffect(() => {
    if (!dialog) return;
    cancelBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog, handleClose]);

  const variant = dialog?.options.variant ?? 'danger';

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {dialog &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="buro-confirm-title"
            aria-describedby="buro-confirm-message"
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 animate-fade"
          >
            <div
              className="absolute inset-0 bg-[#11171D]/55 backdrop-blur-sm"
              onClick={() => handleClose(false)}
            />
            <div className="relative w-full max-w-md bg-white rounded-2xl border border-stone-200/90 shadow-2xl overflow-hidden">
              <div className="p-6 sm:p-7 space-y-4">
                <div className="flex items-start gap-4">
                  <div
                    className={`size-11 rounded-xl flex items-center justify-center shrink-0 ${
                      variant === 'danger'
                        ? 'bg-rose-50 text-rose-600 border border-rose-200/70'
                        : variant === 'warning'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200/70'
                        : 'bg-stone-100 text-[#11171D] border border-stone-200'
                    }`}
                  >
                    <Icon
                      name={variant === 'danger' ? 'warning' : variant === 'warning' ? 'error' : 'help_outline'}
                      className="!text-xl"
                    />
                  </div>
                  <div className="space-y-1.5 min-w-0">
                    <h3
                      id="buro-confirm-title"
                      className="text-base font-black text-[#11171D] font-display leading-snug"
                    >
                      {dialog.options.title || 'Confirmar acción'}
                    </h3>
                    <p
                      id="buro-confirm-message"
                      className="text-sm text-stone-600 leading-relaxed"
                    >
                      {dialog.options.message}
                    </p>
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 bg-stone-50 border-t border-stone-200/80 flex items-center justify-end gap-3">
                <button
                  ref={cancelBtnRef}
                  type="button"
                  onClick={() => handleClose(false)}
                  className="min-h-[44px] px-4 rounded-xl bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  {dialog.options.cancelLabel || 'Cancelar'}
                </button>
                <button
                  type="button"
                  onClick={() => handleClose(true)}
                  className={`min-h-[44px] px-5 rounded-xl text-xs font-black uppercase tracking-wider transition-colors border-none cursor-pointer shadow-sm ${
                    variant === 'danger'
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-[#11171D] hover:bg-stone-800 text-[#FDE910]'
                  }`}
                >
                  {dialog.options.confirmLabel || (variant === 'danger' ? 'Eliminar' : 'Confirmar')}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </ConfirmContext.Provider>
  );
};

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current;
    trigger.current ??=
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    el?.showModal();
    return () => el?.close();
  }, []);
  function dismiss() {
    ref.current?.close();
    const target = trigger.current;
    if (target?.isConnected && target !== document.body) target.focus();
    else document.querySelector<HTMLElement>('main h1')?.focus();
    onClose();
  }
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === ref.current) dismiss();
      }}
    >
      <div className="dialog-inner">
        <div className="dialog-heading">
          <h2 id={id}>{title}</h2>
          <button className="icon-button" aria-label="Cerrar" onClick={dismiss}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

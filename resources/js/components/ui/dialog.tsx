import * as D from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useRef, type KeyboardEventHandler, type ReactNode } from 'react';
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  variant = 'default',
  onKeyDown,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  variant?: 'default' | 'lightbox' | 'media-picker';
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>;
  children: ReactNode;
}) {
  const lightbox = variant === 'lightbox';
  const returnFocus = useRef<HTMLElement | null>(null);
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay
          className={
            lightbox ? 'dialog-overlay lightbox-overlay' : 'dialog-overlay'
          }
        />
        <D.Content
          className={[
            'dialog-content',
            lightbox && 'lightbox-content',
            variant === 'media-picker' && 'media-picker-dialog',
          ]
            .filter(Boolean)
            .join(' ')}
          onKeyDown={onKeyDown}
          onOpenAutoFocus={() => {
            returnFocus.current =
              document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const target = returnFocus.current;
            (target?.isConnected
              ? target
              : document.querySelector<HTMLElement>('main')
            )?.focus();
          }}
        >
          <D.Title className={lightbox ? 'sr-only' : undefined}>
            {title}
          </D.Title>
          <D.Description className={lightbox ? 'sr-only' : 'muted'}>
            {description}
          </D.Description>
          <D.Close
            className="icon-button dialog-close"
            aria-label="Close dialog"
          >
            <X size={20} />
          </D.Close>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

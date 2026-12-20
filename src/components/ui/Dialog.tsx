import { X } from 'lucide-react';
import { Dialog as Primitive } from 'radix-ui';
import type { ReactNode } from 'react';
import { t } from '@/copy/id';
import { cx } from '@/lib/cx';

export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogClose = Primitive.Close;

/** A centered card on desktop and a bottom sheet on a phone. */
export function DialogContent({
  title,
  description,
  children,
  side = false,
  full = false,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  /** A sheet that slides in from the right on a laptop (still a bottom sheet on a phone). */
  side?: boolean;
  /** Fills the whole screen (the toys in Ruang Santai). */
  full?: boolean;
}) {
  // the sheet and the full screen keep clear of the iPhone home indicator
  const sheet =
    'inset-x-0 bottom-0 max-h-[90dvh] rounded-t-card pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6';
  const shape = full
    ? 'inset-0 rounded-none pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]'
    : side
      ? `${sheet} sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[min(30rem,100vw)] sm:rounded-l-card sm:rounded-tr-none`
      : `${sheet} sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(32rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-card`;
  return (
    <Primitive.Portal>
      <Primitive.Overlay className="fixed inset-0 z-40 bg-ink/50" />
      <Primitive.Content
        {...(description ? {} : { 'aria-describedby': undefined })}
        className={cx('sticker fixed z-50 overflow-y-auto bg-card p-6', shape)}
      >
        <Primitive.Title className="pr-12 font-heading text-2xl">{title}</Primitive.Title>
        {description && (
          <Primitive.Description className="mt-1 text-muted">{description}</Primitive.Description>
        )}
        <div className="mt-4">{children}</div>
        <Primitive.Close
          aria-label={t.common.close}
          className="absolute right-4 top-4 grid size-10 place-items-center rounded-full border-2 border-transparent hover:bg-grape/25"
        >
          <X className="size-5" aria-hidden />
        </Primitive.Close>
      </Primitive.Content>
    </Primitive.Portal>
  );
}

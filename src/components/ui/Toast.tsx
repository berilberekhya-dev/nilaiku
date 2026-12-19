import { dismiss, useToasts } from './toastStore';

export function ToastHost() {
  const toasts = useToasts((s) => s.toasts);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-28 z-[60] grid justify-items-center gap-2 px-4 md:bottom-6"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          className="sticker pointer-events-auto flex items-center gap-3 rounded-full bg-sunshine py-2 pl-5 pr-2 font-bold text-ink"
        >
          <span>{item.message}</span>
          {item.action && (
            <button
              type="button"
              onClick={() => {
                void item.action!.run();
                dismiss(item.id);
              }}
              className="rounded-full border-2 border-line bg-card px-4 py-1 font-heading text-sm text-fg"
            >
              {item.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

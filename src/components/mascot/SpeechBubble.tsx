import type { ReactNode } from 'react';

export function SpeechBubble({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="sticker relative max-w-60 rounded-2xl bg-card px-4 py-2 text-sm font-bold after:absolute after:-bottom-2 after:left-6 after:size-4 after:rotate-45 after:border-b-2 after:border-r-2 after:border-line after:bg-card after:content-['']"
    >
      {children}
    </div>
  );
}

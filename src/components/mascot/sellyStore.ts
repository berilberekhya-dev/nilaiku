import { create } from 'zustand';
import { sellyMood, type SellyEvent, type SellyMood } from '@/lib/playful';

const useEvent = create<{ event?: SellyEvent }>(() => ({}));
let timer: ReturnType<typeof setTimeout> | undefined;

/** Selly reacts to something for a few seconds, then goes back to her time-of-day mood. */
export function cheer(event: SellyEvent, ms = 4000) {
  clearTimeout(timer);
  useEvent.setState({ event });
  timer = setTimeout(() => useEvent.setState({ event: undefined }), ms);
}

export function useSellyMood(): SellyMood {
  const event = useEvent((s) => s.event);
  return sellyMood({ hour: new Date().getHours(), event });
}

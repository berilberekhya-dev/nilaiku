import { Selly } from './Selly';
import { useSellyMood } from './sellyStore';

/** Selly in whatever mood the app is in right now. */
export function LiveSelly({ size, className }: { size?: number; className?: string }) {
  return <Selly size={size} mood={useSellyMood()} className={className} />;
}

import type { NavigateFunction } from 'react-router';
import { cheer } from '@/components/mascot/sellyStore';
import { toast } from '@/components/ui/toastStore';
import { t } from '@/copy/id';

/** After a low score: Selly gives a hug and offers a break in Ruang Santai (never forces it). */
export function offerBreak(navigate: NavigateFunction) {
  cheer('low-score', 6000);
  toast(t.play.breakOffer, { label: t.play.breakGo, run: () => navigate('/santai') }, 8000);
}

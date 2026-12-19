import { registerSW } from 'virtual:pwa-register';
import { toast } from '@/components/ui/toastStore';
import { t } from '@/copy/id';

/** Offline support: the first visit caches the app, and a new version is offered, never forced. */
const update = registerSW({
  onOfflineReady: () => toast(t.pwa.offlineReady),
  onNeedRefresh: () =>
    toast(t.pwa.update, { label: t.pwa.reload, run: () => void update(true) }, 30_000),
});

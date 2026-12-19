import { Link, useRouteError } from 'react-router';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/buttonClass';
import { ErrorCard } from '@/components/ui/ErrorCard';
import { t } from '@/copy/id';

/** A page that is not in the cache while offline fails to load like this. */
const isMissingChunk = (e: unknown) =>
  e instanceof Error && /dynamically imported module|importing a module script/i.test(e.message);

/** What a page shows when something inside it breaks: a soft card with the way out. */
export function RouteError() {
  const error = useRouteError();
  const offline = isMissingChunk(error);
  if (!offline) console.error(error);
  return (
    <section className="mx-auto grid max-w-md gap-4 py-10">
      <ErrorCard
        title={offline ? t.errors.offlineTitle : t.errors.crashTitle}
        action={
          <div className="flex flex-wrap gap-3 pt-1">
            <Button onClick={() => location.reload()}>{t.errors.reload}</Button>
            <Link to="/" className={buttonClass('secondary')}>
              {t.notFound.home}
            </Link>
          </div>
        }
      >
        <p>{offline ? t.errors.offlineBody : t.errors.crashBody}</p>
      </ErrorCard>
    </section>
  );
}

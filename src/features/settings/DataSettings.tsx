import { useLiveQuery } from 'dexie-react-hooks';
import { format } from 'date-fns';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { ErrorCard } from '@/components/ui/ErrorCard';
import { toast, undoToast } from '@/components/ui/toastStore';
import { t } from '@/copy/id';
import {
  exportBackup,
  importBackup,
  parseBackup,
  summarize,
  type Backup,
  type BackupProblem,
  type ImportMode,
} from '@/db/backup';
import { restore } from '@/db/repo';
import { getSampleSemesterId, loadSample, removeSample } from '@/db/seed';
import { downloadText } from '@/lib/download';

/** Export and import of everything as one JSON file, plus the sample semester. */
export function DataSettings() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<BackupProblem | null>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [sure, setSure] = useState(false);
  const hasSample = useLiveQuery(
    async () => (await getSampleSemesterId()) !== undefined,
    [],
    false,
  );

  const onExport = async () => {
    const backup = await exportBackup();
    downloadText(
      `nilaiku-cadangan-${format(new Date(), 'yyyy-MM-dd')}.json`,
      JSON.stringify(backup, null, 2),
    );
    toast(t.data.exported);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const result = parseBackup(await file.text());
    if (fileInput.current) fileInput.current.value = ''; // the same file can be picked again
    if (result.ok) {
      setProblem(null);
      setPending(result.backup);
    } else {
      setProblem(result.reason);
    }
  };

  const close = () => {
    setPending(null);
    setSure(false);
  };

  const run = async (mode: ImportMode) => {
    if (!pending) return;
    await importBackup(pending, mode);
    close();
    toast(t.data.done);
  };

  const counts = pending && summarize(pending);
  return (
    <section aria-label={t.data.heading}>
      <Card className="grid gap-4">
        <h2 className="font-heading text-2xl">{t.data.heading}</h2>
        <p className="text-muted">{t.data.note}</p>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => void onExport()}>
            {t.data.export}
          </Button>
          <Button variant="secondary" onClick={() => fileInput.current?.click()}>
            {t.data.import}
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            aria-label={t.data.fileLabel}
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
        </div>
        {problem && (
          <ErrorCard title={t.data.problemTitle}>
            <p>{t.data.problems[problem]}</p>
            <p>{t.data.problemNext}</p>
          </ErrorCard>
        )}
        <div className="flex flex-wrap items-center gap-3 border-t-2 border-line/20 pt-4">
          <span className="font-heading">{t.data.sample}</span>
          {hasSample ? (
            <Button
              variant="ghost"
              onClick={async () => {
                const gone = await removeSample();
                if (gone) undoToast(t.data.sampleRemoved, () => restore(gone));
              }}
            >
              {t.data.removeSample}
            </Button>
          ) : (
            <Button
              variant="ghost"
              onClick={async () => {
                await loadSample();
                toast(t.data.sampleLoaded);
              }}
            >
              {t.data.loadSample}
            </Button>
          )}
        </div>
      </Card>

      <Dialog open={pending !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent
          title={t.data.importTitle}
          description={
            counts
              ? t.data.importFrom(format(new Date(counts.exportedAt), 'd MMM yyyy'))
              : undefined
          }
        >
          {counts && (
            <div className="grid gap-4">
              <p className="font-heading">
                {t.data.counts(counts.semesters, counts.courses, counts.items, counts.tasks)}
              </p>
              {sure ? (
                <div className="grid gap-3">
                  <p>{t.data.replaceSure}</p>
                  <div className="flex flex-wrap gap-3">
                    <Button variant="danger" onClick={() => void run('replace')}>
                      {t.data.replaceYes}
                    </Button>
                    <Button variant="ghost" onClick={() => setSure(false)}>
                      {t.common.back}
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid gap-1">
                    <Button onClick={() => void run('merge')}>{t.data.merge}</Button>
                    <p className="text-sm text-muted">{t.data.mergeNote}</p>
                  </div>
                  <div className="grid gap-1">
                    <Button variant="secondary" onClick={() => setSure(true)}>
                      {t.data.replace}
                    </Button>
                    <p className="text-sm text-muted">{t.data.replaceNote}</p>
                  </div>
                  <Button variant="ghost" onClick={close}>
                    {t.common.cancel}
                  </Button>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

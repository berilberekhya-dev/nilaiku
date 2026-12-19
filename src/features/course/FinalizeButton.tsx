import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/Dialog';
import { Field, inputClass } from '@/components/ui/Field';
import { t } from '@/copy/id';
import { updateCourse } from '@/db/repo';
import type { CourseTree } from '@/lib/grading';

/** "Selesai & kunci nilai": marks the course finished, optionally with the official letter. */
export function FinalizeButton({ course }: { course: CourseTree }) {
  const [open, setOpen] = useState(false);
  const [letter, setLetter] = useState('');
  const finish = async () => {
    await updateCourse(course.id, { status: 'selesai', finalLetterOverride: letter || undefined });
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">{t.summary.finalize}</Button>
      </DialogTrigger>
      <DialogContent title={t.summary.finalize} description={t.summary.finalizeBody}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void finish();
          }}
          className="grid gap-4"
        >
          <Field label={t.summary.officialLetter}>
            <select
              value={letter}
              onChange={(e) => setLetter(e.target.value)}
              className={inputClass}
            >
              <option value="">{t.summary.useComputed}</option>
              {course.scale.bands.map((b) => (
                <option key={b.letter} value={b.letter}>
                  {b.letter}
                </option>
              ))}
            </select>
          </Field>
          <Button type="submit">{t.common.save}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

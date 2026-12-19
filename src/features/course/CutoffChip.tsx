import { useState } from 'react';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/Dialog';
import { undoToast } from '@/components/ui/toastStore';
import { t } from '@/copy/id';
import { applyScaleToSemester, undoScales, updateCourse } from '@/db/repo';
import type { CourseTree } from '@/lib/grading';
import { ScaleEditor } from './ScaleEditor';

/** The "Batas nilai" chip: opens this course's own cut-off editor. */
export function CutoffChip({ course }: { course: CourseTree }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="rounded-full border-2 border-line bg-card px-4 py-1 font-heading text-sm hover:bg-grape/25"
        >
          {t.scale.chip}
        </button>
      </DialogTrigger>
      <DialogContent title={t.scale.title(course.name)} description={t.scale.hint}>
        <ScaleEditor
          scale={course.scale}
          onSave={(scale) => updateCourse(course.id, { scale })}
          onApplyAll={async (scale) => {
            const undo = await applyScaleToSemester(course.semesterId, scale);
            undoToast(t.scale.appliedAll, () => undoScales(undo));
          }}
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/Dialog';
import { Field, inputClass } from '@/components/ui/Field';
import { ColorPicker, EmojiPicker } from '@/components/ui/Pickers';
import { t } from '@/copy/id';
import { useSemesterTrees } from '@/db/hooks';
import { createCourse, updateCourse } from '@/db/repo';
import type { TemplateId } from '@/db/templates';
import type { Course } from '@/db/types';
import { COLOR_KEYS } from '@/lib/colors';
import { SCIENCE_EMOJIS } from '@/lib/emojis';

const schema = z.object({
  name: z.string().trim().min(1, t.errors.required),
  code: z.string().trim(),
  sks: z.string(),
  emoji: z.string(),
  color: z.enum(COLOR_KEYS),
  template: z.enum(['standar', 'tanpaPraktikum', 'kosong']),
  retakeOf: z.string(),
});
type Values = z.infer<typeof schema>;

const TEMPLATES: TemplateId[] = ['standar', 'tanpaPraktikum', 'kosong'];

function CourseForm({
  semesterId,
  course,
  onDone,
}: {
  semesterId: string;
  course?: Course;
  onDone: () => void;
}) {
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: course?.name ?? '',
      code: course?.code ?? '',
      sks: String(course?.sks ?? 3),
      emoji: course?.emoji ?? SCIENCE_EMOJIS[0],
      color: (course?.color as Values['color']) ?? 'mint',
      template: 'standar',
      retakeOf: course?.isRetakeOf ?? '',
    },
  });
  const semesters = useSemesterTrees();

  const emoji = useWatch({ control, name: 'emoji' });
  const color = useWatch({ control, name: 'color' });

  const submit = async (v: Values) => {
    const common = {
      name: v.name,
      code: v.code || undefined,
      sks: Number(v.sks),
      emoji: v.emoji,
      color: v.color,
    };
    if (course) {
      await updateCourse(course.id, { ...common, isRetakeOf: v.retakeOf || undefined });
      onDone();
    } else {
      const created = await createCourse({ ...common, semesterId, template: v.template });
      onDone();
      navigate(`/nilai/${semesterId}/${created.id}`);
    }
  };

  return (
    <form onSubmit={handleSubmit(submit)} className="grid gap-4">
      <Field label={t.courses.nameLabel} error={errors.name?.message}>
        <input autoFocus className={inputClass} {...register('name')} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`${t.courses.codeLabel} ${t.common.optional}`}>
          <input className={inputClass} {...register('code')} />
        </Field>
        <Field label={t.courses.sksLabel}>
          <select className={inputClass} {...register('sks')}>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <EmojiPicker value={emoji} onChange={(e) => setValue('emoji', e)} />
      <ColorPicker value={color} onChange={(c) => setValue('color', c)} />
      {course && (
        <Field label={t.courses.retakeLabel} hint={t.courses.retakeHint}>
          <select className={inputClass} {...register('retakeOf')}>
            <option value="">{t.courses.notRetake}</option>
            {(semesters ?? []).flatMap((s) =>
              s.courses
                // not itself, and not a course that is already marked as a retake of this one
                .filter((c) => c.id !== course.id && c.isRetakeOf !== course.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {s.name} · {c.name}
                  </option>
                )),
            )}
          </select>
        </Field>
      )}
      {!course && (
        <fieldset className="grid gap-1.5">
          <legend className="font-heading text-sm font-medium">{t.courses.templateLabel}</legend>
          <div className="grid gap-2">
            {TEMPLATES.map((id) => (
              <label key={id} className="relative">
                <input type="radio" value={id} className="peer sr-only" {...register('template')} />
                <span className="grid gap-0.5 rounded-2xl border-2 border-line bg-card p-3 peer-checked:bg-mint/40 peer-checked:shadow-[3px_3px_0_0_var(--color-line)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-line">
                  <span className="font-heading">{t.courses.templates[id].name}</span>
                  <span className="text-sm text-muted">{t.courses.templates[id].body}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <Button type="submit" disabled={isSubmitting}>
        {t.common.save}
      </Button>
    </form>
  );
}

/** Creates a mata kuliah in the semester, or edits `course` when given. */
export function CourseDialog({
  semesterId,
  course,
  children,
}: {
  semesterId: string;
  course?: Course;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent title={course ? t.courses.edit : t.courses.new}>
        <CourseForm semesterId={semesterId} course={course} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

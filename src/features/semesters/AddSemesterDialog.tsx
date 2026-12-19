import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/Dialog';
import { Field, inputClass } from '@/components/ui/Field';
import { t } from '@/copy/id';
import { createSemester } from '@/db/repo';

const schema = z.object({
  name: z.string().trim().min(1, t.errors.required),
  academicYear: z.string().trim(),
  term: z.enum(['', 'ganjil', 'genap', 'pendek']),
});
type Values = z.infer<typeof schema>;

function SemesterForm({ defaultName, onDone }: { defaultName: string; onDone: () => void }) {
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: defaultName, academicYear: '', term: '' },
  });

  const submit = async (v: Values) => {
    const semester = await createSemester({
      name: v.name,
      academicYear: v.academicYear || undefined,
      term: v.term || undefined,
    });
    onDone();
    navigate(`/nilai/${semester.id}`);
  };

  return (
    <form onSubmit={handleSubmit(submit)} className="grid gap-4">
      <Field label={t.semesters.nameLabel} error={errors.name?.message}>
        <input autoFocus className={inputClass} {...register('name')} />
      </Field>
      <Field label={`${t.semesters.yearLabel} ${t.common.optional}`}>
        <input
          placeholder={t.semesters.yearPlaceholder}
          className={inputClass}
          {...register('academicYear')}
        />
      </Field>
      <Field label={`${t.semesters.termLabel} ${t.common.optional}`}>
        <select className={inputClass} {...register('term')}>
          <option value="">{t.semesters.noTerm}</option>
          {(Object.keys(t.semesters.terms) as (keyof typeof t.semesters.terms)[]).map((k) => (
            <option key={k} value={k}>
              {t.semesters.terms[k]}
            </option>
          ))}
        </select>
      </Field>
      <Button type="submit" disabled={isSubmitting}>
        {t.common.save}
      </Button>
    </form>
  );
}

/** The trigger (a button) is passed as children; the form resets every time it opens. */
export function AddSemesterDialog({
  defaultName,
  children,
}: {
  defaultName: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent title={t.semesters.new}>
        <SemesterForm defaultName={defaultName} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

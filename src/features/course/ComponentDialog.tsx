import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/Dialog';
import { Field, inputClass } from '@/components/ui/Field';
import { NumberInput } from '@/components/ui/NumberInput';
import { undoToast } from '@/components/ui/toastStore';
import { t } from '@/copy/id';
import { createComponent, deleteComponent, restore, updateComponent } from '@/db/repo';
import type { Component } from '@/db/types';

const KINDS = Object.keys(t.grades.kinds) as Component['kind'][];

const schema = z.object({
  name: z.string().trim().min(1, t.errors.required),
  kind: z.enum(KINDS as [Component['kind'], ...Component['kind'][]]),
  weight: z.number(),
  itemWeighting: z.enum(['equal', 'custom']),
  dropLowest: z.number(),
});
type Values = z.infer<typeof schema>;

function ComponentForm({
  courseId,
  component,
  itemCount,
  onDone,
}: {
  courseId: string;
  component?: Component;
  itemCount: number;
  onDone: () => void;
}) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: component?.name ?? '',
      kind: component?.kind ?? 'lainnya',
      weight: component?.weight ?? 0,
      itemWeighting: component?.itemWeighting ?? 'equal',
      dropLowest: component?.dropLowest ?? 0,
    },
  });

  const submit = async (v: Values) => {
    if (component) {
      await updateComponent(component.id, v);
    } else {
      await createComponent(courseId, { name: v.name, kind: v.kind, weight: v.weight });
    }
    onDone();
  };
  const remove = async () => {
    const deleted = await deleteComponent(component!.id);
    undoToast(t.grades.componentDeleted, () => restore(deleted));
    onDone();
  };

  return (
    <form onSubmit={handleSubmit(submit)} className="grid gap-4">
      <Field label={t.grades.componentName} error={errors.name?.message}>
        <input autoFocus className={inputClass} {...register('name')} />
      </Field>
      <Field label={t.grades.componentKind}>
        <select className={inputClass} {...register('kind')}>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {t.grades.kinds[k]}
            </option>
          ))}
        </select>
      </Field>
      <Controller
        control={control}
        name="weight"
        render={({ field }) => (
          <label className="grid gap-1.5">
            <span className="font-heading text-sm font-medium">{t.grades.weightLabel}</span>
            <NumberInput
              aria-label={t.grades.weightLabel}
              value={field.value}
              onCommit={(v) => field.onChange(v ?? 0)}
              live
              min={0}
              max={100}
              allowEmpty={false}
            />
          </label>
        )}
      />
      {component && (
        <>
          <fieldset className="grid gap-1.5">
            <legend className="font-heading text-sm font-medium">{t.grades.itemWeighting}</legend>
            <div className="flex flex-wrap gap-3">
              {(['equal', 'custom'] as const).map((w) => (
                <label key={w} className="relative">
                  <input
                    type="radio"
                    value={w}
                    className="peer sr-only"
                    {...register('itemWeighting')}
                  />
                  <span className="inline-flex rounded-full border-2 border-line bg-card px-4 py-1.5 font-heading peer-checked:bg-sunshine peer-checked:text-ink peer-checked:shadow-[3px_3px_0_0_var(--color-line)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-line">
                    {w === 'equal' ? t.grades.weightingEqual : t.grades.weightingCustom}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {itemCount >= 2 && (
            <Controller
              control={control}
              name="dropLowest"
              render={({ field }) => (
                <label className="grid gap-1.5">
                  <span className="font-heading text-sm font-medium">{t.grades.dropLowest}</span>
                  <NumberInput
                    aria-label={t.grades.dropLowest}
                    value={field.value}
                    onCommit={(v) => field.onChange(Math.floor(v ?? 0))}
                    live
                    min={0}
                    max={itemCount - 1}
                    allowEmpty={false}
                  />
                  <span className="text-sm text-muted">{t.grades.dropLowestHint}</span>
                </label>
              )}
            />
          )}
        </>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {t.common.save}
        </Button>
        {component && (
          <Button variant="danger" onClick={remove}>
            {t.grades.deleteComponent}
          </Button>
        )}
      </div>
    </form>
  );
}

/** Adds a component to the course, or opens the settings of `component` when given. */
export function ComponentDialog({
  courseId,
  component,
  itemCount = 0,
  children,
}: {
  courseId: string;
  component?: Component;
  itemCount?: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent
        title={component ? t.grades.componentSettings(component.name) : t.grades.newComponent}
      >
        <ComponentForm
          courseId={courseId}
          component={component}
          itemCount={itemCount}
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

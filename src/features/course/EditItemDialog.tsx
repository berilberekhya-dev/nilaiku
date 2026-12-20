import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/Dialog';
import { Field, inputClass } from '@/components/ui/Field';
import { NumberInput } from '@/components/ui/NumberInput';
import { undoToast } from '@/components/ui/toastStore';
import { t } from '@/copy/id';
import { deleteItem, restore, updateItem } from '@/db/repo';
import type { Item } from '@/db/types';

function ItemForm({ item, onDone }: { item: Item; onDone: () => void }) {
  const [name, setName] = useState(item.name);
  const [maxScore, setMaxScore] = useState<number | null>(item.maxScore);
  const [dueDate, setDueDate] = useState(item.dueDate ?? '');
  const [nameError, setNameError] = useState(false);

  const save = async () => {
    if (!name.trim()) return setNameError(true);
    await updateItem(item.id, {
      name: name.trim(),
      maxScore: maxScore ?? item.maxScore,
      dueDate: dueDate || undefined,
    });
    onDone();
  };
  const remove = async () => {
    const deleted = await deleteItem(item.id);
    undoToast(t.grades.itemDeleted, () => restore(deleted));
    onDone();
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="grid gap-4"
    >
      <Field label={t.grades.itemNameLabel} error={nameError ? t.errors.required : undefined}>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
        />
      </Field>
      <label className="grid gap-1.5">
        <span className="font-heading text-sm font-medium">{t.grades.itemMaxLabel}</span>
        <NumberInput
          aria-label={t.grades.itemMaxLabel}
          value={maxScore}
          onCommit={setMaxScore}
          live
          min={1}
          allowEmpty={false}
        />
      </label>
      <Field label={`${t.grades.itemDueLabel} ${t.common.optional}`}>
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className={inputClass}
        />
      </Field>
      <div className="flex flex-wrap gap-3">
        <Button type="submit">{t.common.save}</Button>
        <Button variant="danger" onClick={remove}>
          {t.grades.deleteItem}
        </Button>
      </div>
    </form>
  );
}

export function EditItemDialog({ item, children }: { item: Item; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent title={t.grades.editItem(item.name)}>
        <ItemForm item={item} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

import { ChevronDown, Settings } from 'lucide-react';
import { Accordion } from 'radix-ui';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { t } from '@/copy/id';
import { addItem } from '@/db/repo';
import type { GradeScale } from '@/db/types';
import { tone } from '@/lib/colors';
import { KIND_COLOR } from '@/lib/kinds';
import { formatNumber } from '@/lib/numbers';
import type { ComponentStat, ComponentTree } from '@/lib/grading';
import { BulkAddDialog } from './BulkAddDialog';
import { ComponentDialog } from './ComponentDialog';
import { ItemRow, type ItemHint } from './ItemRow';

const EPS = 1e-6;

export function ComponentAccordionItem({
  component,
  stat,
  weights,
  hints,
  scale,
}: {
  component: ComponentTree;
  stat: ComponentStat;
  weights: Record<string, number>;
  hints: Record<string, ItemHint>;
  scale: GradeScale;
}) {
  const custom = component.itemWeighting === 'custom';
  const customTotal = component.items.reduce((sum, i) => sum + (i.customWeight ?? 0), 0);

  return (
    <Accordion.Item
      value={component.id}
      style={tone(KIND_COLOR[component.kind])}
      className="sticker rounded-card bg-card"
    >
      <Accordion.Header className="flex items-center gap-1 p-2 pl-4">
        <Accordion.Trigger className="group flex min-w-0 flex-1 items-center gap-3 rounded-full py-2 text-left">
          <span
            className="size-4 shrink-0 rounded-full border-2 border-line bg-(--c)"
            aria-hidden
          />
          <span className="truncate font-heading text-lg">{component.name}</span>
          <Chip>{formatNumber(component.weight)}%</Chip>
          {stat.avg !== null && (
            <span className="hidden text-sm text-muted sm:inline">
              {t.grades.average(formatNumber(stat.avg))}
            </span>
          )}
          <ChevronDown
            className="ml-auto size-5 shrink-0 transition-transform group-data-[state=open]:rotate-180"
            aria-hidden
          />
        </Accordion.Trigger>
        <ComponentDialog
          courseId={component.courseId}
          component={component}
          itemCount={component.items.length}
        >
          <button
            type="button"
            aria-label={t.grades.componentSettings(component.name)}
            className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-grape/25"
          >
            <Settings className="size-5" aria-hidden />
          </button>
        </ComponentDialog>
      </Accordion.Header>

      <Accordion.Content className="grid gap-3 px-4 pb-4">
        {component.items.length === 0 ? (
          <p className="text-muted">{t.grades.noItems}</p>
        ) : (
          <ul className="grid gap-2">
            {component.items.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                component={component}
                weight={weights[item.id] ?? 0}
                hint={hints[item.id]}
                scale={scale}
              />
            ))}
          </ul>
        )}
        {stat.dropPending && <p className="text-sm text-muted">{t.grades.dropLowestPending}</p>}
        {custom && component.items.length > 0 && Math.abs(customTotal - 100) > EPS && (
          <p role="status" className="rounded-2xl bg-sunshine/40 px-4 py-2 text-sm">
            {t.grades.customWeightsWarning}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => addItem(component.id)}>
            {t.grades.addItem}
          </Button>
          <BulkAddDialog componentId={component.id}>
            <Button size="sm" variant="secondary">
              {t.grades.quickFill}
            </Button>
          </BulkAddDialog>
        </div>
      </Accordion.Content>
    </Accordion.Item>
  );
}

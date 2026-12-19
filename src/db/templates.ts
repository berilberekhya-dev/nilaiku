import type { Component } from './types';

export type TemplateId = 'standar' | 'tanpaPraktikum' | 'kosong';

interface TemplateComponent {
  name: string;
  kind: Component['kind'];
  weight: number;
}

/** Starting components for a new mata kuliah. The weights add up to 100. */
export const COMPONENT_TEMPLATES: Record<TemplateId, TemplateComponent[]> = {
  standar: [
    { name: 'Kuis', kind: 'kuis', weight: 20 },
    { name: 'Tugas Harian', kind: 'tugas', weight: 15 },
    { name: 'UTS', kind: 'uts', weight: 25 },
    { name: 'UAS', kind: 'uas', weight: 25 },
    { name: 'Praktikum', kind: 'praktikum', weight: 15 },
  ],
  tanpaPraktikum: [
    { name: 'Kuis', kind: 'kuis', weight: 20 },
    { name: 'Tugas', kind: 'tugas', weight: 20 },
    { name: 'UTS', kind: 'uts', weight: 30 },
    { name: 'UAS', kind: 'uas', weight: 30 },
  ],
  kosong: [],
};

export type Parsed = { ok: true; value: number | null } | { ok: false };

/** Reads "85,5", "85.5" or "1.234,5". An empty field means no value (null). */
export function parseDecimal(text: string): Parsed {
  let t = text.trim();
  if (t === '') return { ok: true, value: null };
  if (t.includes(',')) {
    if (t.split(',').length > 2) return { ok: false };
    t = t.replaceAll('.', '').replace(',', '.'); // with a comma, dots are thousands separators
  }
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(t) ? { ok: true, value: Number(t) } : { ok: false };
}

const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

/** 85.5 -> "85,5" */
export const formatNumber = (n: number): string => nf.format(n);

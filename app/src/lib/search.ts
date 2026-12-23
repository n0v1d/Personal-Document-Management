import { category } from './categories.ts';
import type { Item } from './types.ts';

/** Every word in the query must appear somewhere in the item. */
export function search(items: Item[], query: string): Item[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  return items.filter(({ data, files }) => {
    const text = [
      data.title, data.fd ? 'Fixed deposit FD' : category(data.category).label, data.number, data.number?.replace(/[\s-]/g, ''),
      data.notes, data.ocrText, ...data.dates.map((d) => d.label), ...files.map((f) => f.name),
    ].join(' ').toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

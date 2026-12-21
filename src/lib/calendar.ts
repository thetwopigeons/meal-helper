import { formatAmount } from './ingredients';
import type { Recipe } from './types';

/** Meal times used for calendar events. */
export const MEAL_TIMES: Record<string, [string, number]> = {
  Breakfast: ['0800', 30],
  Lunch: ['1230', 45],
  Dinner: ['1800', 60],
};

function stamp(date: string, hhmm: string, addMin = 0): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(y, m - 1, d, Number(hhmm.slice(0, 2)), Number(hhmm.slice(2)) + addMin);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}${p(dt.getMonth() + 1)}${p(dt.getDate())}T${p(dt.getHours())}${p(dt.getMinutes())}00`;
}

function details(r: Recipe, servings: number): string {
  const f = servings / r.serves;
  const ings = r.ings.map((i) => `- ${[formatAmount(i.qty, i.unit, f), i.name].filter(Boolean).join(' ')}`).join('\n');
  const steps = r.steps.map((s, n) => `${n + 1}. ${s}`).join('\n');
  return `Serves ${servings}. ${r.time} min.\n\nIngredients\n${ings}\n\nMethod\n${steps}${r.source ? `\n\nFrom ${r.source}` : ''}`;
}

/** Link that opens Google Calendar with the meal filled in. */
export function googleLink(r: Recipe, date: string, meal: string, servings: number): string {
  const [t, len] = MEAL_TIMES[meal];
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${meal}: ${r.name}`,
    dates: `${stamp(date, t)}/${stamp(date, t, len)}`,
    details: details(r, servings),
    ctz: 'Europe/London',
  });
  return 'https://calendar.google.com/calendar/render?' + p.toString();
}

function esc(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

/** A calendar file with every meal in the week, for importing into Google Calendar. */
export function weekIcs(entries: { r: Recipe; date: string; meal: string; servings: number }[]): string {
  const now = stamp(new Date().toISOString().slice(0, 10), '0000');
  const ev = entries.map(({ r, date, meal, servings }) => {
    const [t, len] = MEAL_TIMES[meal];
    return [
      'BEGIN:VEVENT',
      `UID:meal-${date}-${meal}@meal-helper`,
      `DTSTAMP:${now}`,
      `DTSTART;TZID=Europe/London:${stamp(date, t)}`,
      `DTEND;TZID=Europe/London:${stamp(date, t, len)}`,
      `SUMMARY:${esc(`${meal}: ${r.name}`)}`,
      `DESCRIPTION:${esc(details(r, servings))}`,
      'END:VEVENT',
    ].join('\r\n');
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Meal helper//EN', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n');
}

export function download(name: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

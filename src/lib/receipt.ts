import { words } from './match';

export interface ReceiptItem {
  name: string;
  qty: number;
  section: string; // Fridge / Cupboard / Freezer
  useBy?: string; // ISO date, when Ocado gives a day
  overWeek?: boolean; // "use-by date over one week"
  perish: boolean;
  jar: boolean;
}

export interface Receipt {
  delivery?: string; // ISO date
  items: ReceiptItem[];
  skipped: string[]; // non-food items left out
}

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const NON_FOOD = ['toothpaste', 'toothbrush', 'shampoo', 'conditioner', 'nappy', 'nappies', 'wipe', 'kitchen roll', 'toilet', 'detergent',
  'washing', 'bin bag', 'foil', 'cling', 'soap', 'deodorant', 'sponge', 'dishwasher', 'battery', 'batteries', 'bleach', 'cleaner',
  'fabric', 'tissue', 'mouthwash', 'shower', 'razor', 'plaster', 'paracetamol', 'ibuprofen', 'calpol', 'lightbulb', 'light bulb'];

const FRUIT_VEG = new Set(['apple', 'pear', 'banana', 'grape', 'fig', 'date', 'blueberry', 'strawberry', 'raspberry', 'blackberry', 'berry',
  'peeler', 'orange', 'satsuma', 'clementine', 'lemon', 'lime', 'melon', 'mango', 'kiwi', 'plum', 'peach', 'nectarine', 'pineapple',
  'celery', 'pepper', 'cucumber', 'carrot', 'mushroom', 'corn', 'mangetout', 'lettuce', 'leaf', 'leave', 'spinach', 'tomato', 'onion',
  'potato', 'broccoli', 'cauliflower', 'courgette', 'aubergine', 'leek', 'cabbage', 'kale', 'bean', 'pea', 'avocado', 'coriander',
  'basil', 'parsley', 'mint', 'ginger', 'garlic', 'chilli', 'squash', 'beetroot', 'radish', 'rocket', 'sprout', 'parsnip', 'swede',
  'asparagus', 'pak', 'choi', 'salad', 'herb', 'cherry', 'watermelon', 'grapefruit', 'apricot', 'pomegranate']);

const NOT_FRESH = new Set(['soup', 'sauce', 'tortilla', 'crisp', 'chip', 'straw', 'bar', 'dip', 'houmous', 'juice', 'yogurt', 'cake',
  'smoothie', 'pie', 'quiche', 'dried', 'tin', 'chutney', 'jam', 'olive', 'salami', 'prosciutto', 'ham']);

const JAR_WORDS = new Set(['sauce', 'chutney', 'pesto', 'jam', 'mayonnaise', 'mayo', 'ketchup', 'mustard', 'relish', 'pickle', 'curd',
  'caramelised', 'puree', 'paste', 'salsa', 'dressing', 'marmalade', 'honey', 'spread']);

export function isFruitVeg(name: string): boolean {
  const w = words(name);
  if (w.some((x) => NOT_FRESH.has(x))) return false;
  return w.some((x) => FRUIT_VEG.has(x));
}

export function isJar(name: string): boolean {
  return words(name).some((x) => JAR_WORDS.has(x));
}

function isNonFood(name: string): boolean {
  const l = name.toLowerCase();
  return NON_FOOD.some((w) => l.includes(w));
}

function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Parse receipt text, one printed line per entry (from the PDF or pasted from the email). */
export function parseReceipt(lines: string[]): Receipt {
  const out: Receipt = { items: [], skipped: [] };
  let delivery: Date | undefined;
  let section = '';
  let useBy: string | undefined;
  let overWeek = false;
  let pending = '';
  let last: ReceiptItem | undefined;
  let lastWasQtyOnly = false;

  const add = (rawName: string, qty: number) => {
    const name = rawName.replace(/\*+$/, '').replace(/\s+/g, ' ').trim();
    if (!name) return;
    if (isNonFood(name)) { out.skipped.push(name); last = undefined; return; }
    const fv = isFruitVeg(name);
    const jar = section !== 'Fridge' && isJar(name);
    const perish = (section === 'Fridge' && !fv) || words(name).includes('egg');
    const item: ReceiptItem = { name, qty, section, perish, jar, useBy: perish ? useBy : undefined, overWeek: perish ? overWeek : undefined };
    out.items.push(item);
    last = item;
  };

  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line) continue;
    const dd = line.match(/Delivery date:\s*\w+\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/i);
    if (dd) { delivery = new Date(Number(dd[3]), Number(dd[2]) - 1, Number(dd[1])); out.delivery = iso(delivery); continue; }
    if (/^Offers savings$/i.test(line) && out.items.length) break; // offers list repeats items
    if (/^(Fridge|Cupboard|Freezer)$/i.test(line)) { section = line[0].toUpperCase() + line.slice(1).toLowerCase(); useBy = undefined; overWeek = false; pending = ''; continue; }
    const ub = line.match(/^Use by end of (\w+)/i);
    if (ub) {
      overWeek = false;
      const target = DAYS.indexOf(ub[1].toLowerCase());
      if (delivery && target >= 0) {
        let ahead = (target - delivery.getDay() + 7) % 7;
        if (ahead === 0) ahead = 7;
        const d = new Date(delivery); d.setDate(d.getDate() + ahead); useBy = iso(d);
      } else useBy = undefined;
      pending = '';
      continue;
    }
    if (/use-by.* date over one week/i.test(line)) { useBy = undefined; overWeek = true; pending = ''; continue; }
    if (!section) continue;

    const full = line.match(/^(.*?)\s+(\d+)\/(\d+)\s+£\s?[\d.]+$/);
    const qtyOnly = line.match(/^(\d+)\/(\d+)\s+£\s?[\d.]+$/);
    if (qtyOnly) { add(pending, Number(qtyOnly[1])); pending = ''; lastWasQtyOnly = true; continue; }
    if (full) {
      add((pending ? pending + ' ' : '') + full[1], Number(full[2]));
      pending = ''; lastWasQtyOnly = false;
      continue;
    }
    if (/^(Delivered|Ordered|Price to|pay £|\d+ \/ \d+|Page)/i.test(line)) continue;
    // A name that wraps onto a second line, either before or after its quantity.
    if (lastWasQtyOnly && last) { last.name = (last.name + ' ' + line.replace(/\*+$/, '')).trim(); lastWasQtyOnly = false; continue; }
    pending = pending ? pending + ' ' + line : line;
  }

  // Items Ocado lists as "over one week": estimate 10 days from delivery for chilled food.
  if (delivery) {
    for (const it of out.items) {
      if (it.perish && !it.useBy) {
        const d = new Date(delivery); d.setDate(d.getDate() + 10); it.useBy = iso(d);
      }
    }
  }
  return out;
}

/** Turn a PDF into printed lines, keeping the left-to-right order of each line. */
export async function pdfLines(file: ArrayBuffer): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(file) }).promise;
  const out: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const rows: { y: number; parts: [number, string][] }[] = [];
    for (const it of tc.items as { str: string; transform: number[] }[]) {
      if (!it.str || !it.str.trim()) continue;
      const y = it.transform[5];
      let row = rows.find((r) => Math.abs(r.y - y) <= 2);
      if (!row) { row = { y, parts: [] }; rows.push(row); }
      row.parts.push([it.transform[4], it.str]);
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) out.push(r.parts.sort((a, b) => a[0] - b[0]).map((x) => x[1]).join(' '));
  }
  return out;
}

/**
 * Takvim için saf (client-safe) tarih matematiği. googleapis import ETMEZ —
 * hem server (page) hem client (grid/mini-cal) buradan okur.
 *
 * Tüm hesaplar Europe/Istanbul'a göredir (yıl boyu sabit +03:00, DST yok).
 * "date" değeri her yerde "yyyy-mm-dd" string'idir (takvim günü).
 */

export const TIME_ZONE = 'Europe/Istanbul';
const TZ_OFFSET = '+03:00';

/** Gün görünümünde gösterilen saat penceresi. */
export const HOUR_START = 7;
export const HOUR_END = 23;
const WINDOW_HOURS = HOUR_END - HOUR_START;

export type CalendarView = 'day' | 'week' | 'month';

const pad = (n: number) => String(n).padStart(2, '0');

/** Bir "yyyy-mm-dd" için o günün UTC öğlenini verir (tarih kayması olmaz). */
function noonDate(ymd: string): Date {
  return new Date(`${ymd}T12:00:00Z`);
}

/** Bir Date'i Istanbul takvim gününe ("yyyy-mm-dd") çevirir. */
export function ymdOf(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(date);
}

/** Bugünün Istanbul takvim günü. */
export function todayYmd(): string {
  return ymdOf(new Date());
}

/** "yyyy-mm-dd" doğrulaması. */
export function isValidYmd(s: string | undefined): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(noonDate(s).getTime());
}

/** Bir "yyyy-mm-dd"yi formatlamak için kararlı bir Date (Istanbul öğleni) verir. */
export function ymdToDate(ymd: string): Date {
  return new Date(`${ymd}T12:00:00${TZ_OFFSET}`);
}

/** "yyyy-mm-dd"ye gün ekler/çıkarır. */
export function addDays(ymd: string, days: number): string {
  const base = noonDate(ymd);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

/** O haftanın Pazartesi'sinin "yyyy-mm-dd"si. */
export function weekStartMonday(ymd: string): string {
  const dow = noonDate(ymd).getUTCDay(); // 0=Pazar, 1=Pazartesi ...
  return addDays(ymd, dow === 0 ? -6 : 1 - dow);
}

/** Ayın ilk gününün "yyyy-mm-dd"si. */
function monthFirst(ymd: string): string {
  return `${ymd.slice(0, 7)}-01`;
}

/** Pazartesi–Pazar, o haftanın 7 günü ("yyyy-mm-dd"). */
export function weekDays(ymd: string): string[] {
  const mon = weekStartMonday(ymd);
  return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
}

/** Ay grid'i: ayın 1'ini içeren haftadan başlayan 42 gün (6 hafta). */
export function monthGrid(ymd: string): string[] {
  const start = weekStartMonday(monthFirst(ymd));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

/** Seçili görünüm + tarihe göre çekilecek ISO aralığı. */
export function getRange(
  view: CalendarView,
  ymd: string,
): { from: string; to: string } {
  if (view === 'day') {
    return { from: dayStart(ymd), to: dayEnd(ymd) };
  }
  if (view === 'week') {
    const days = weekDays(ymd);
    return { from: dayStart(days[0]), to: dayEnd(days[6]) };
  }
  const grid = monthGrid(ymd);
  return { from: dayStart(grid[0]), to: dayEnd(grid[grid.length - 1]) };
}

const dayStart = (ymd: string) => `${ymd}T00:00:00${TZ_OFFSET}`;
const dayEnd = (ymd: string) => `${ymd}T23:59:59${TZ_OFFSET}`;

/** İleri/geri navigasyon: görünüm birimine göre kaydır. */
export function shift(view: CalendarView, ymd: string, dir: 1 | -1): string {
  if (view === 'day') return addDays(ymd, dir);
  if (view === 'week') return addDays(ymd, dir * 7);
  return shiftMonth(ymd, dir);
}

function shiftMonth(ymd: string, dir: 1 | -1): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const base = new Date(Date.UTC(y, m - 1, 1, 12));
  base.setUTCMonth(base.getUTCMonth() + dir);
  const year = base.getUTCFullYear();
  const mon = base.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, mon + 1, 0)).getUTCDate();
  return `${year}-${pad(mon + 1)}-${pad(Math.min(d, lastDay))}`;
}

// --- Karşılaştırma yardımcıları -------------------------------------------

export function isToday(ymd: string): boolean {
  return ymd === todayYmd();
}

export function isSameMonth(ymd: string, refYmd: string): boolean {
  return ymd.slice(0, 7) === refYmd.slice(0, 7);
}

export function isPast(ymd: string): boolean {
  return ymd < todayYmd();
}

// --- Gün görünümü konumlandırma -------------------------------------------

/** Bir ISO datetime'ın Istanbul saat:dakikasını verir. */
function istanbulHM(date: Date): { h: number; m: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(date);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return { h, m };
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/** [HOUR_START, HOUR_END] penceresinde 0..1 dikey konum. */
export function positionInDay(iso: string): number {
  const { h, m } = istanbulHM(new Date(iso));
  return clamp01((h + m / 60 - HOUR_START) / WINDOW_HOURS);
}

/** Bir etkinliğin kolon içindeki top/height yüzdesi (pencereye kırpılmış). */
export function eventLayout(
  startIso: string,
  endIso: string | null,
): { topPct: number; heightPct: number } {
  const top = positionInDay(startIso);
  let bottom = endIso ? positionInDay(endIso) : top;
  if (bottom <= top) bottom = Math.min(1, top + 0.02); // minimum yükseklik
  return { topPct: top * 100, heightPct: (bottom - top) * 100 };
}

/** "Şu an" çizgisi için 0..1 konum; pencere dışındaysa null. */
export function nowPosition(): number | null {
  const { h, m } = istanbulHM(new Date());
  const hours = h + m / 60;
  if (hours < HOUR_START || hours > HOUR_END) return null;
  return (hours - HOUR_START) / WINDOW_HOURS;
}

// --- datetime-local input dönüşümleri -------------------------------------

/**
 * Bir ISO datetime'ı <input type="datetime-local"> değerine çevirir:
 * Istanbul yerel saatiyle "yyyy-mm-ddThh:mm".
 */
export function isoToLocalInput(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

/**
 * datetime-local değerini ("yyyy-mm-ddThh:mm", Istanbul yerel) sabit
 * offsetli ISO string'e çevirir.
 */
export function localInputToIso(value: string): string {
  return `${value}:00${TZ_OFFSET}`;
}

// --- URL yardımcıları ------------------------------------------------------

export function normalizeView(v: string | string[] | undefined): CalendarView {
  return v === 'day' || v === 'month' ? v : 'week';
}

export function normalizeDate(d: string | string[] | undefined): string {
  return typeof d === 'string' && isValidYmd(d) ? d : todayYmd();
}

export function buildCalendarUrl(view: CalendarView, date: string): string {
  return `/calendar?view=${view}&date=${date}`;
}

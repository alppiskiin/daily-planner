/**
 * Google Calendar etkinlik renkleri (colorId → hex). Client-safe.
 *
 * Google'ın standart 11 etkinlik rengi. colorId yoksa varsayılan mavi.
 * Renkleri tek API çağrısı yapmadan doğrudan kullanıyoruz.
 */

export const DEFAULT_COLOR = '#039be5'; // Peacock / mavi

const EVENT_COLORS: Record<string, string> = {
  '1': '#7986cb', // Lavender
  '2': '#33b679', // Sage
  '3': '#8e24aa', // Grape
  '4': '#e67c73', // Flamingo
  '5': '#f6bf26', // Banana
  '6': '#f4511e', // Tangerine
  '7': '#039be5', // Peacock
  '8': '#616161', // Graphite
  '9': '#3f51b5', // Blueberry
  '10': '#0b8043', // Basil
  '11': '#d50000', // Tomato
};

/** colorId'den hex renk; bilinmiyorsa varsayılan. */
export function eventColor(colorId?: string | null): string {
  if (colorId && EVENT_COLORS[colorId]) return EVENT_COLORS[colorId];
  return DEFAULT_COLOR;
}

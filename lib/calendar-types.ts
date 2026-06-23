/**
 * Takvim etkinlik tipleri (client-safe). Hem server lib (lib/calendar.ts)
 * hem client component'ler buradan okur — googleapis import edilmez.
 */

export interface EventAttendee {
  email: string;
  displayName?: string;
  responseStatus?: string;
}

/** Takvim sayfası için zengin etkinlik şekli (modal + renk için ek alanlar). */
export interface CalendarEventDetail {
  id: string;
  summary: string;
  start: string | null;
  end: string | null;
  allDay: boolean;
  location: string | null;
  description: string | null;
  colorId: string | null;
  attendees: EventAttendee[];
}

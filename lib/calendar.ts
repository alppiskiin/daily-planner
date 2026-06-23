/**
 * Google Calendar için paylaşılan yardımcılar.
 *
 * Token'ı dışarıdan alıyoruz (NextAuth session'ından gelir); bu dosya
 * yalnızca sunucu tarafında çalışmalı çünkü access token taşır.
 */

import { google, type calendar_v3 } from 'googleapis';
import type { CalendarEventDetail } from './calendar-types';

export type { CalendarEventDetail, EventAttendee } from './calendar-types';

/** Kullanıcının saat dilimi. Istanbul yıl boyu sabit +03:00 (DST yok). */
export const TIME_ZONE = 'Europe/Istanbul';
const TZ_OFFSET = '+03:00';

/** Verilen access token ile yetkilendirilmiş Calendar v3 client döner. */
export function getCalendarClient(accessToken: string): calendar_v3.Calendar {
  const auth = new google.auth.OAuth2();
  auth.setCredentials({ access_token: accessToken });
  return google.calendar({ version: 'v3', auth });
}

/**
 * primary takvimde [timeMin, timeMax] aralığındaki event'leri başlangıç
 * zamanına göre sıralı döner. timeMin/timeMax ISO 8601 string olmalı.
 */
export async function listEvents(
  accessToken: string,
  timeMin: string,
  timeMax: string,
): Promise<calendar_v3.Schema$Event[]> {
  const calendar = getCalendarClient(accessToken);
  const res = await calendar.events.list({
    calendarId: 'primary',
    timeMin,
    timeMax,
    singleEvents: true, // tekrar eden event'leri tek tek aç
    orderBy: 'startTime',
    maxResults: 100,
  });
  return res.data.items ?? [];
}

// --- Yazma işlemleri ------------------------------------------------------

export interface CreateEventInput {
  title: string;
  start: string; // ISO 8601
  end: string; // ISO 8601
  description?: string;
  location?: string;
}

/** primary takvimde yeni bir zamanlı etkinlik oluşturur. */
export async function createEvent(
  accessToken: string,
  input: CreateEventInput,
): Promise<calendar_v3.Schema$Event> {
  const calendar = getCalendarClient(accessToken);
  const res = await calendar.events.insert({
    calendarId: 'primary',
    requestBody: {
      summary: input.title,
      description: input.description,
      location: input.location,
      start: { dateTime: input.start, timeZone: TIME_ZONE },
      end: { dateTime: input.end, timeZone: TIME_ZONE },
    },
  });
  return res.data;
}

export interface UpdateEventInput {
  eventId: string;
  title?: string;
  start?: string;
  end?: string;
  description?: string;
  location?: string;
}

/**
 * Mevcut bir etkinliği günceller. Yalnızca verilen alanlar değişir
 * (events.patch — kısmi güncelleme).
 */
export async function updateEvent(
  accessToken: string,
  input: UpdateEventInput,
): Promise<calendar_v3.Schema$Event> {
  const calendar = getCalendarClient(accessToken);
  const requestBody: calendar_v3.Schema$Event = {};
  if (input.title !== undefined) requestBody.summary = input.title;
  if (input.description !== undefined) requestBody.description = input.description;
  if (input.location !== undefined) requestBody.location = input.location;
  if (input.start !== undefined) {
    requestBody.start = { dateTime: input.start, timeZone: TIME_ZONE };
  }
  if (input.end !== undefined) {
    requestBody.end = { dateTime: input.end, timeZone: TIME_ZONE };
  }

  const res = await calendar.events.patch({
    calendarId: 'primary',
    eventId: input.eventId,
    requestBody,
  });
  return res.data;
}

/** Tek bir etkinliği id ile getirir (onay kartında detay göstermek için). */
export async function getEvent(
  accessToken: string,
  eventId: string,
): Promise<calendar_v3.Schema$Event> {
  const calendar = getCalendarClient(accessToken);
  const res = await calendar.events.get({ calendarId: 'primary', eventId });
  return res.data;
}

/** Bir etkinliği siler. */
export async function deleteEvent(
  accessToken: string,
  eventId: string,
): Promise<void> {
  const calendar = getCalendarClient(accessToken);
  await calendar.events.delete({ calendarId: 'primary', eventId });
}

// --- Detaylı takvim (range) -----------------------------------------------

function toCalendarEventDetail(
  e: calendar_v3.Schema$Event,
): CalendarEventDetail {
  return {
    id: e.id ?? '',
    summary: e.summary ?? '(Başlıksız)',
    start: e.start?.dateTime ?? e.start?.date ?? null,
    end: e.end?.dateTime ?? e.end?.date ?? null,
    allDay: !e.start?.dateTime,
    location: e.location ?? null,
    description: e.description ?? null,
    colorId: e.colorId ?? null,
    attendees: (e.attendees ?? [])
      .filter((a) => a.email)
      .map((a) => ({
        email: a.email as string,
        displayName: a.displayName ?? undefined,
        responseStatus: a.responseStatus ?? undefined,
      })),
  };
}

/**
 * [from, to] aralığındaki etkinlikleri takvim sayfası için zengin şekilde
 * döner. from/to ISO 8601 string olmalı.
 */
export async function listRange(
  accessToken: string,
  from: string,
  to: string,
): Promise<CalendarEventDetail[]> {
  const calendar = getCalendarClient(accessToken);
  const res = await calendar.events.list({
    calendarId: 'primary',
    timeMin: from,
    timeMax: to,
    singleEvents: true,
    orderBy: 'startTime',
    maxResults: 250,
  });
  return (res.data.items ?? []).map(toCalendarEventDetail);
}

// --- Dashboard ------------------------------------------------------------

/** İstemciye/sayfaya dönen sade etkinlik şekli. */
export interface SimpleEvent {
  id: string;
  summary: string;
  start: string | null; // ISO dateTime ya da date
  end: string | null;
  allDay: boolean;
  location: string | null;
}

export interface DashboardData {
  todayEvents: SimpleEvent[];
  todayCount: number;
  weekCount: number;
  /** Şu andan gece yarısına kadar kalan boş saat (1 ondalık). */
  freeHoursToday: number;
  /** Şimdiden sonraki ilk etkinlik (varsa). */
  nextEvent: SimpleEvent | null;
}

/** Istanbul saatine göre "YYYY-MM-DD" döner. */
function istanbulYmd(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(date);
}

/** "YYYY-MM-DD" string'ine gün ekler/çıkarır, yine "YYYY-MM-DD" döner. */
function addDays(ymd: string, days: number): string {
  const base = new Date(`${ymd}T12:00:00Z`); // gün ortası → tarih kayması olmaz
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

function toSimpleEvent(e: calendar_v3.Schema$Event): SimpleEvent {
  return {
    id: e.id ?? '',
    summary: e.summary ?? '(Başlıksız)',
    start: e.start?.dateTime ?? e.start?.date ?? null,
    end: e.end?.dateTime ?? e.end?.date ?? null,
    allDay: !e.start?.dateTime,
    location: e.location ?? null,
  };
}

/**
 * Bugünün ve içinde bulunulan haftanın (Pazartesi–Pazar) verilerini tek
 * seferde hazırlar. Tüm hesaplar Europe/Istanbul'a göredir.
 */
export async function getDashboardData(
  accessToken: string,
): Promise<DashboardData> {
  const now = new Date();
  const todayYmd = istanbulYmd(now);

  // Bugünün aralığı (Istanbul).
  const todayMin = `${todayYmd}T00:00:00${TZ_OFFSET}`;
  const todayMax = `${todayYmd}T23:59:59${TZ_OFFSET}`;

  // Haftanın aralığı (Pazartesi 00:00 → Pazar 23:59:59, Istanbul).
  const base = new Date(`${todayYmd}T12:00:00Z`);
  const dow = base.getUTCDay(); // 0=Pazar, 1=Pazartesi ...
  const mondayYmd = addDays(todayYmd, dow === 0 ? -6 : 1 - dow);
  const sundayYmd = addDays(mondayYmd, 6);
  const weekMin = `${mondayYmd}T00:00:00${TZ_OFFSET}`;
  const weekMax = `${sundayYmd}T23:59:59${TZ_OFFSET}`;

  const [todayRaw, weekRaw] = await Promise.all([
    listEvents(accessToken, todayMin, todayMax),
    listEvents(accessToken, weekMin, weekMax),
  ]);

  const todayEvents = todayRaw.map(toSimpleEvent);

  // freeHoursToday: şimdiden gece yarısına kadar kalan, eksi meşgul süre.
  const midnight = new Date(`${addDays(todayYmd, 1)}T00:00:00${TZ_OFFSET}`);
  const remainingMs = Math.max(0, midnight.getTime() - now.getTime());

  let busyMs = 0;
  for (const e of todayRaw) {
    if (!e.start?.dateTime || !e.end?.dateTime) continue; // tüm-gün sayılmaz
    const s = new Date(e.start.dateTime).getTime();
    const en = new Date(e.end.dateTime).getTime();
    // [now, midnight] penceresine kırp.
    const overlap =
      Math.min(en, midnight.getTime()) - Math.max(s, now.getTime());
    if (overlap > 0) busyMs += overlap;
  }
  const freeHoursToday =
    Math.round(Math.max(0, remainingMs - busyMs) / 360000) / 10;

  // nextEvent: şimdiden sonraki ilk etkinlik.
  const nextRaw = todayRaw.find((e) => {
    const startStr = e.start?.dateTime ?? e.start?.date;
    return startStr ? new Date(startStr).getTime() > now.getTime() : false;
  });

  return {
    todayEvents,
    todayCount: todayEvents.length,
    weekCount: weekRaw.length,
    freeHoursToday,
    nextEvent: nextRaw ? toSimpleEvent(nextRaw) : null,
  };
}

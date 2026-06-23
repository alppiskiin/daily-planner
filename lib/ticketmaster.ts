export interface TicketmasterEvent {
  name: string;
  date: string | null;
  time: string | null;
  venue: string | null;
  city: string | null;
  url: string;
  priceRange?: string;
}

export async function searchEvents(
  query: string,
  city = 'Istanbul',
  dateFrom?: string,
  dateTo?: string,
): Promise<TicketmasterEvent[]> {
  const apiKey = process.env.TICKETMASTER_API_KEY;
  if (!apiKey) throw new Error('TICKETMASTER_API_KEY tanımlı değil');

  const params = new URLSearchParams({
    apikey: apiKey,
    keyword: query,
    city,
    countryCode: 'TR',
    size: '5',
  });
  if (dateFrom) params.set('startDateTime', `${dateFrom}T00:00:00Z`);
  if (dateTo) params.set('endDateTime', `${dateTo}T23:59:59Z`);

  const res = await fetch(
    `https://app.ticketmaster.com/discovery/v2/events.json?${params}`,
    { next: { revalidate: 0 } },
  );
  if (!res.ok) throw new Error(`Ticketmaster API hatası: ${res.status}`);

  const data = (await res.json()) as {
    _embedded?: {
      events?: Array<{
        name?: string;
        url?: string;
        dates?: { start?: { localDate?: string; localTime?: string } };
        _embedded?: {
          venues?: Array<{ name?: string; city?: { name?: string } }>;
        };
        priceRanges?: Array<{ min?: number; max?: number; currency?: string }>;
      }>;
    };
  };

  if (!data._embedded?.events) {
    console.log('[Ticketmaster] query=%s city=%s dateFrom=%s dateTo=%s → 0 sonuç', query, city, dateFrom, dateTo);
    return [];
  }

  console.log('[Ticketmaster] query=%s city=%s dateFrom=%s dateTo=%s → %d sonuç', query, city, dateFrom, dateTo, data._embedded.events.length);
  return data._embedded.events.map((e) => {
    const venue = e._embedded?.venues?.[0];
    const pr = e.priceRanges?.[0];
    return {
      name: e.name ?? '(İsimsiz)',
      date: e.dates?.start?.localDate ?? null,
      time: e.dates?.start?.localTime?.slice(0, 5) ?? null,
      venue: venue?.name ?? null,
      city: venue?.city?.name ?? null,
      url: e.url ?? '',
      priceRange:
        pr != null
          ? `${pr.min} - ${pr.max} ${pr.currency}`
          : undefined,
    };
  });
}

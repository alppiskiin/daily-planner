// Şu an Open-Meteo kullanılıyor (API key gerektirmiyor).
// OpenWeatherMap key aktive olursa getWeatherForecastOWM'a geçilebilir.

export interface WeatherForecast {
  date: string;
  condition: string;
  tempMin: number;
  tempMax: number;
  willRain: boolean;
}

// ─── Open-Meteo ──────────────────────────────────────────────────────────────

type OpenMeteoResponse = {
  daily?: {
    time?: string[];
    weathercode?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_probability_max?: number[];
  };
};

function wmoToTurkish(code: number): string {
  if (code === 0) return 'açık';
  if (code <= 3) return 'parçalı bulutlu';
  if (code <= 48) return 'sisli';
  if (code <= 67) return 'yağmurlu';
  if (code <= 86) return 'karlı';
  return 'gök gürültülü fırtına';
}

async function getWeatherForecastOpenMeteo(date?: string): Promise<WeatherForecast> {
  const target = date ?? todayIstanbul();

  if (dayDiff(target, todayIstanbul()) > 6) {
    throw new Error('Tahmin yalnızca 7 güne kadar mevcut');
  }

  const params = new URLSearchParams({
    latitude: '41.0082',
    longitude: '28.9784',
    daily: 'weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'Europe/Istanbul',
  });

  const res = await fetch(
    `https://api.open-meteo.com/v1/forecast?${params}`,
    { next: { revalidate: 0 } },
  );
  if (!res.ok) throw new Error(`Open-Meteo API hatası: ${res.status}`);

  const data = (await res.json()) as OpenMeteoResponse;
  const times = data.daily?.time ?? [];
  const idx = times.indexOf(target);

  if (idx === -1) {
    throw new Error('Belirtilen tarih için tahmin bulunamadı');
  }

  const code = data.daily?.weathercode?.[idx] ?? 0;
  const tempMax = Math.round(data.daily?.temperature_2m_max?.[idx] ?? 0);
  const tempMin = Math.round(data.daily?.temperature_2m_min?.[idx] ?? 0);
  const precipPct = data.daily?.precipitation_probability_max?.[idx] ?? 0;

  return {
    date: target,
    condition: wmoToTurkish(code),
    tempMin,
    tempMax,
    willRain: precipPct > 30,
  };
}

// ─── OpenWeatherMap (yedek) ──────────────────────────────────────────────────

type OWMSlot = {
  dt_txt?: string;
  main?: { temp_min?: number; temp_max?: number };
  weather?: Array<{ description?: string }>;
  pop?: number;
  rain?: { '3h'?: number };
};

type OWMResponse = {
  cod?: string | number;
  list?: OWMSlot[];
};

async function getWeatherForecastOWM(
  city = 'Istanbul',
  date?: string,
): Promise<WeatherForecast> {
  const apiKey = process.env.OPENWEATHER_API_KEY;
  if (!apiKey) throw new Error('OPENWEATHER_API_KEY tanımlı değil');

  const target = date ?? todayIstanbul();

  if (dayDiff(target, todayIstanbul()) > 4) {
    throw new Error('Tahmin yalnızca 5 güne kadar mevcut');
  }

  const params = new URLSearchParams({
    q: city,
    appid: apiKey,
    units: 'metric',
    lang: 'tr',
    cnt: '40',
  });

  const res = await fetch(
    `https://api.openweathermap.org/data/2.5/forecast?${params}`,
    { next: { revalidate: 0 } },
  );
  if (!res.ok) throw new Error(`OWM API hatası: ${res.status}`);

  const data = (await res.json()) as OWMResponse;
  const slots = (data.list ?? []).filter((s) => s.dt_txt?.startsWith(target));

  if (slots.length === 0) {
    throw new Error('Belirtilen tarih için tahmin bulunamadı');
  }

  const tempMin = Math.round(Math.min(...slots.map((s) => s.main?.temp_min ?? 99)));
  const tempMax = Math.round(Math.max(...slots.map((s) => s.main?.temp_max ?? -99)));
  const midSlot = slots[4] ?? slots[0];
  const condition = midSlot.weather?.[0]?.description ?? 'bilinmiyor';
  const willRain = slots.some(
    (s) => (s.pop ?? 0) > 0.3 || (s.rain?.['3h'] ?? 0) > 0,
  );

  return { date: target, condition, tempMin, tempMax, willRain };
}

// ─── Ortak yardımcılar ───────────────────────────────────────────────────────

function todayIstanbul(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(
    new Date(),
  );
}

function dayDiff(a: string, b: string): number {
  return (Date.parse(a) - Date.parse(b)) / 86_400_000;
}

// ─── Dışa açılan API ─────────────────────────────────────────────────────────

export async function getWeatherForecast(
  city?: string,
  date?: string,
): Promise<WeatherForecast> {
  return getWeatherForecastOpenMeteo(date);
  // OpenWeatherMap'e geçmek için:
  // return getWeatherForecastOWM(city, date);
}


import { auth } from '@/auth';
import { GoogleGenAI } from '@google/genai';
import { DEFAULT_MODEL, DEFAULT_LOCATION } from '@/lib/vertex';
import { getDashboardData, TIME_ZONE } from '@/lib/calendar';
import { getWeatherForecast } from '@/lib/weather';

const dateFmt = new Intl.DateTimeFormat('tr-TR', {
  timeZone: TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const timeFmt = new Intl.DateTimeFormat('tr-TR', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
});

export async function GET() {
  const session = await auth();
  if (!session?.accessToken) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const project = process.env.GOOGLE_CLOUD_PROJECT;
  if (!project) {
    return Response.json({ suggestions: [] });
  }

  try {
    const [data, weather] = await Promise.all([
      getDashboardData(session.accessToken),
      getWeatherForecast().catch(() => null),
    ]);

    const today = dateFmt.format(new Date());
    const eventLines =
      data.todayEvents.length > 0
        ? data.todayEvents
            .map((e) => {
              const time =
                !e.allDay && e.start
                  ? ` (${timeFmt.format(new Date(e.start))})`
                  : '';
              return `- ${e.summary}${time}`;
            })
            .join('\n')
        : 'Bugün etkinlik yok.';

    const weatherLine = weather
      ? `Bugünün hava durumu: ${weather.condition}, ${weather.tempMin}–${weather.tempMax}°C` +
        (weather.willRain ? ', yağış bekleniyor' : '') + '.'
      : '';

    const prompt =
      `Bugün ${today}. Bugünkü etkinlikler:\n${eventLines}\n` +
      `Bu hafta toplam ${data.weekCount} etkinlik var. ` +
      `Bugün yaklaşık ${data.freeHoursToday} saat boş zaman var.` +
      (weatherLine ? `\n${weatherLine}` : '');

    const systemInstruction =
      `Kullanıcının bugünkü ve bu haftaki etkinliklerine bakarak en fazla 2 kısa, pratik öneri ver. ` +
      `Her öneri tek satır olsun, en fazla 15 kelime. ` +
      `Yalnızca öneri metinlerini yaz — her satırda bir tane. Başına numara veya madde işareti koyma. ` +
      `Örnek: '14:00-16:00 arası boşsun, odak bloğu koyabilirsin.' ` +
      `Gerçekten faydalı bir şey yoksa 'Takvimin bugün dengeli görünüyor' gibi nötr bir mesaj ver.`;

    const ai = new GoogleGenAI({
      vertexai: true,
      project,
      location: process.env.GOOGLE_CLOUD_LOCATION || DEFAULT_LOCATION,
    });

    const response = await ai.models.generateContent({
      model: DEFAULT_MODEL,
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: { systemInstruction },
    });

    const text = response.text?.trim() ?? '';
    const suggestions = text
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 2);

    return Response.json({ suggestions });
  } catch (err) {
    console.error('Öneri üretme hatası:', err);
    return Response.json({ suggestions: [] });
  }
}

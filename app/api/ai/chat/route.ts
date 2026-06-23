import { auth } from '@/auth';
import {
  GoogleGenAI,
  type Content,
  type FunctionCall,
  type Part,
} from '@google/genai';
import {
  DEFAULT_MODEL,
  DEFAULT_LOCATION,
  CALENDAR_TOOL,
  WRITE_FUNCTIONS,
} from '@/lib/vertex';
import { listEvents, getEvent, TIME_ZONE } from '@/lib/calendar';
import { searchEvents } from '@/lib/ticketmaster';
import { getWeatherForecast } from '@/lib/weather';
import type {
  ChatRequestBody,
  ChatResponseBody,
  PendingAction,
} from '@/lib/ai-types';

/** Sonsuz döngüyü önlemek için bir istekte izin verilen azami tool çağrısı. */
const MAX_FUNCTION_CALLS = 5;

/** Okuma fonksiyonlarını çalıştırır; sonucu Gemini'ye dönecek JSON olarak verir. */
async function executeRead(
  accessToken: string,
  fc: FunctionCall,
): Promise<Record<string, unknown>> {
  if (fc.name === 'list_events') {
    const args = (fc.args ?? {}) as { timeMin?: string; timeMax?: string };
    if (!args.timeMin || !args.timeMax) {
      return { error: 'timeMin ve timeMax gerekli.' };
    }
    const events = await listEvents(accessToken, args.timeMin, args.timeMax);
    return {
      events: events.map((e) => ({
        id: e.id,
        summary: e.summary ?? '(Başlıksız)',
        start: e.start?.dateTime ?? e.start?.date ?? null,
        end: e.end?.dateTime ?? e.end?.date ?? null,
        location: e.location ?? null,
      })),
    };
  } else if (fc.name === 'search_events') {
    const args = (fc.args ?? {}) as {
      query?: string;
      city?: string;
      dateFrom?: string;
      dateTo?: string;
    };
    if (!args.query) return { error: 'query alanı gerekli.' };
    const events = await searchEvents(args.query, args.city, args.dateFrom, args.dateTo);
    return { events };
  } else if (fc.name === 'get_weather') {
    const args = (fc.args ?? {}) as { city?: string; date?: string };
    const weather = await getWeatherForecast(args.city, args.date);
    return { weather };
  }
  return { error: `Bilinmeyen okuma fonksiyonu: ${fc.name}` };
}

/** Bir yazma fonksiyon çağrısını onay bekleyen PendingAction'a çevirir. */
function toPendingAction(fc: FunctionCall): PendingAction | null {
  const args = (fc.args ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (v === undefined ? undefined : String(v));

  switch (fc.name) {
    case 'create_event':
      return {
        type: 'create_event',
        args: {
          title: String(args.title ?? ''),
          start: String(args.start ?? ''),
          end: String(args.end ?? ''),
          description: str(args.description),
          location: str(args.location),
        },
      };
    case 'update_event':
      return {
        type: 'update_event',
        args: {
          eventId: String(args.eventId ?? ''),
          title: str(args.title),
          start: str(args.start),
          end: str(args.end),
          description: str(args.description),
          location: str(args.location),
        },
      };
    case 'delete_event':
      return {
        type: 'delete_event',
        args: { eventId: String(args.eventId ?? '') },
      };
    default:
      return null;
  }
}

/**
 * Onay kartında gösterilecek detayları doldurur. Mutasyon: action.display'i
 * yerinde set eder. update/delete için mevcut etkinliği getirir.
 */
async function enrichDisplay(
  accessToken: string,
  action: PendingAction,
): Promise<void> {
  if (action.type === 'create_event') {
    action.display = {
      title: action.args.title,
      start: action.args.start,
      end: action.args.end,
      location: action.args.location,
    };
    return;
  }

  // update / delete: mevcut etkinliği getirip detayları çıkar.
  try {
    const ev = await getEvent(accessToken, action.args.eventId);
    const current = {
      title: ev.summary ?? undefined,
      start: ev.start?.dateTime ?? ev.start?.date ?? undefined,
      end: ev.end?.dateTime ?? ev.end?.date ?? undefined,
      location: ev.location ?? undefined,
    };
    if (action.type === 'update_event') {
      // Değişen alanları üzerine yaz.
      action.display = {
        title: action.args.title ?? current.title,
        start: action.args.start ?? current.start,
        end: action.args.end ?? current.end,
        location: action.args.location ?? current.location,
      };
    } else {
      action.display = current;
    }
  } catch (err) {
    console.error('Etkinlik detayı alınamadı:', err);
    // Detay alınamazsa kart yine de gösterilir (display boş kalır).
  }
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.accessToken) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const accessToken = session.accessToken;

  let body: ChatRequestBody;
  try {
    body = (await req.json()) as ChatRequestBody;
  } catch {
    return Response.json({ error: 'Geçersiz istek gövdesi.' }, { status: 400 });
  }
  const message = body.message?.trim();
  if (!message) {
    return Response.json({ error: 'Mesaj boş olamaz.' }, { status: 400 });
  }

  const project = process.env.GOOGLE_CLOUD_PROJECT;
  if (!project) {
    console.error('GOOGLE_CLOUD_PROJECT tanımlı değil.');
    return Response.json(
      { message: 'Sunucu yapılandırması eksik.', pendingActions: [] },
      { status: 500 },
    );
  }
  const location = process.env.GOOGLE_CLOUD_LOCATION || DEFAULT_LOCATION;
  const ai = new GoogleGenAI({ vertexai: true, project, location });

  // Geçmiş + yeni mesaj → Gemini contents.
  const contents: Content[] = (body.history ?? [])
    .filter((h) => h.content?.trim())
    .map((h) => ({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.content }],
    }));
  contents.push({ role: 'user', parts: [{ text: message }] });

  const today = new Intl.DateTimeFormat('tr-TR', {
    timeZone: TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  const systemInstruction =
    `Sen bir takvim asistanısın. Bugünün tarihi: ${today}. ` +
    `Kullanıcının saat dilimi Europe/Istanbul. Göreceli zaman ifadelerini ` +
    `('yarın', 'gelecek perşembe') mutlak ISO 8601 tarihlerine çevir. Kısa ve net konuş. ` +
    `Kullanıcı konser, tiyatro, spor veya festival gibi dış etkinlik sorduğunda ` +
    `search_events fonksiyonunu kullan. Sonuçları en fazla 3-4 madde listele. ` +
    `Birden fazla öğe listelerken HER ZAMAN markdown liste formatı kullan — her öğe - ile başlasın ve kendi satırında olsun. ` +
    `Her madde tek satır, format: "- **Etkinlik Adı** — GG Ay Gün SS:DD, Mekan". ` +
    `Asla maddeleri tek paragrafta veya art arda cümle olarak birleştirme. ` +
    `Doğru format örneği:\n` +
    `- **Pandami Music** — 27 Haziran Cmt 21:30, Kadıköy Sahne\n` +
    `- **The Sisters 90s Pop Gecesi** — 27 Haziran Cmt 23:59, Blind İstanbul\n` +
    `Kullanıcı bir etkinliği takvime eklemek isterse create_event ile ekle (normal onay akışı geçerli). ` +
    `Kullanıcı hava durumu sorduğunda veya dış mekan etkinliği ` +
    `(piknik, yürüyüş, açık hava konseri) planlarken get_weather aracını kullan. ` +
    `willRain true ise kullanıcıyı uyar ve kapalı alan alternatifi öner.`;

  try {
    let callCount = 0;

    while (callCount < MAX_FUNCTION_CALLS) {
      const response = await ai.models.generateContent({
        model: DEFAULT_MODEL,
        contents,
        config: { systemInstruction, tools: [CALENDAR_TOOL] },
      });

      const functionCalls = response.functionCalls ?? [];

      // Fonksiyon çağrısı yoksa: düz metin cevap, bitir.
      if (functionCalls.length === 0) {
        const text = response.text?.trim() || 'Anladım.';
        return Response.json({
          message: text,
          pendingActions: [],
        } satisfies ChatResponseBody);
      }

      // Modelin bu turdaki içeriğini (functionCall parçaları) geçmişe ekle.
      const modelParts: Part[] =
        response.candidates?.[0]?.content?.parts ??
        functionCalls.map((fc) => ({ functionCall: fc }));
      contents.push({ role: 'model', parts: modelParts });

      // Yazma çağrıları varsa: çalıştırma, onay için pendingActions dön.
      const writeCalls = functionCalls.filter(
        (fc) => fc.name && WRITE_FUNCTIONS.has(fc.name),
      );
      if (writeCalls.length > 0) {
        const pendingActions = writeCalls
          .map(toPendingAction)
          .filter((a): a is PendingAction => a !== null);
        // Onay kartı için insan-okunur detay ekle (update/delete'te mevcut
        // etkinliği getir; create'te args zaten yeterli).
        await Promise.all(
          pendingActions.map((a) => enrichDisplay(accessToken, a)),
        );
        const text =
          response.text?.trim() || 'Şunu yapmak üzereyim, onaylıyor musun?';
        return Response.json({
          message: text,
          pendingActions,
        } satisfies ChatResponseBody);
      }

      // Yalnızca okuma çağrıları: hepsini çalıştır, sonuçları geri yolla.
      const responseParts: Part[] = [];
      for (const fc of functionCalls) {
        callCount++;
        let result: Record<string, unknown>;
        try {
          result = await executeRead(accessToken, fc);
        } catch (err) {
          console.error('Takvim okuma hatası:', err);
          result = { error: 'Takvim okunamadı.' };
        }
        responseParts.push({
          functionResponse: { name: fc.name, response: result },
        });
      }
      contents.push({ role: 'user', parts: responseParts });
    }

    // Çağrı limiti aşıldı.
    return Response.json({
      message: 'İsteğini tam anlayamadım, tekrar yazar mısın?',
      pendingActions: [],
    } satisfies ChatResponseBody);
  } catch (err) {
    console.error('AI chat hatası:', err);
    return Response.json(
      {
        message: 'Asistanda bir hata oluştu, tekrar dener misin?',
        pendingActions: [],
      } satisfies ChatResponseBody,
      { status: 502 },
    );
  }
}

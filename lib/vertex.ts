/**
 * Vertex AI / Gemini için paylaşılan sabitler ve yardımcılar.
 *
 * Model ismini tek yerde tutuyoruz; ileride değiştirmek için
 * sadece DEFAULT_MODEL'i güncellemek yeterli.
 */

import { Type, type FunctionDeclaration, type Tool } from '@google/genai';

/** Tüm Gemini çağrıları için varsayılan model. */
export const DEFAULT_MODEL = 'gemini-3.5-flash';

/**
 * Varsayılan Vertex AI konumu.
 *
 * 'global' kullanıyoruz çünkü gemini-3.5-flash regional endpoint'lerde
 * (ör. us-central1) yok; sadece global/multi-region endpoint'lerinde mevcut.
 */
export const DEFAULT_LOCATION = 'global';

/**
 * Takvim asistanının Gemini'ye sunduğu fonksiyon şemaları.
 *
 * Tek yerde tutuyoruz; hem chat endpoint'i hem ileride başka yerler
 * (ör. öneri üretimi) kullanabilsin. Tüm zaman alanları ISO 8601 string.
 */
export const CALENDAR_TOOLS: FunctionDeclaration[] = [
  {
    name: 'list_events',
    description:
      'Verilen [timeMin, timeMax] aralığındaki takvim etkinliklerini listeler. ' +
      'Kullanıcı "bu hafta ne var", "yarın boş muyum" gibi sorular sorduğunda kullan.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        timeMin: {
          type: Type.STRING,
          description: 'Aralık başlangıcı, ISO 8601 (ör. 2026-06-24T00:00:00+03:00).',
        },
        timeMax: {
          type: Type.STRING,
          description: 'Aralık bitişi, ISO 8601.',
        },
      },
      required: ['timeMin', 'timeMax'],
    },
  },
  {
    name: 'create_event',
    description:
      'Takvime yeni bir etkinlik ekler. Kullanıcı bir randevu/etkinlik oluşturmak istediğinde kullan.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Etkinlik başlığı.' },
        start: {
          type: Type.STRING,
          description: 'Başlangıç, ISO 8601 (Europe/Istanbul).',
        },
        end: {
          type: Type.STRING,
          description: 'Bitiş, ISO 8601. Belirtilmezse başlangıçtan 1 saat sonrasını kullan.',
        },
        description: { type: Type.STRING, description: 'Opsiyonel açıklama.' },
        location: { type: Type.STRING, description: 'Opsiyonel konum.' },
      },
      required: ['title', 'start', 'end'],
    },
  },
  {
    name: 'update_event',
    description:
      'Mevcut bir etkinliği günceller. eventId zorunludur; yalnızca değiştirilecek alanları ver. ' +
      'eventId bilinmiyorsa önce list_events ile bul.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        eventId: { type: Type.STRING, description: 'Güncellenecek etkinliğin kimliği.' },
        title: { type: Type.STRING, description: 'Yeni başlık.' },
        start: { type: Type.STRING, description: 'Yeni başlangıç, ISO 8601.' },
        end: { type: Type.STRING, description: 'Yeni bitiş, ISO 8601.' },
        description: { type: Type.STRING, description: 'Yeni açıklama.' },
        location: { type: Type.STRING, description: 'Yeni konum.' },
      },
      required: ['eventId'],
    },
  },
  {
    name: 'delete_event',
    description:
      'Bir etkinliği siler. eventId zorunludur; bilinmiyorsa önce list_events ile bul.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        eventId: { type: Type.STRING, description: 'Silinecek etkinliğin kimliği.' },
      },
      required: ['eventId'],
    },
  },
  {
    name: 'search_events',
    description:
      'Ticketmaster üzerinden dış etkinlikleri (konser, tiyatro, spor, festival) arar. ' +
      "Kullanıcı dış etkinlik sorduğunda kullan; Google Calendar'a bakmaz.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Arama terimi (ör. "Duman", "tiyatro", "basketbol").',
        },
        city: {
          type: Type.STRING,
          description: 'Şehir adı (varsayılan: Istanbul).',
        },
        dateFrom: {
          type: Type.STRING,
          description: 'Başlangıç tarihi YYYY-MM-DD.',
        },
        dateTo: {
          type: Type.STRING,
          description: 'Bitiş tarihi YYYY-MM-DD.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_weather',
    description:
      'Belirli bir şehir ve tarih için OpenWeatherMap hava durumu tahminini getirir. ' +
      'Kullanıcı hava durumu sorarsa veya dış mekan etkinliği (piknik, konser, yürüyüş) ' +
      'planlarken kullan. Yalnızca 5 gün ilerisi için tahmin mevcuttur.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        city: {
          type: Type.STRING,
          description: 'Şehir adı (varsayılan: Istanbul).',
        },
        date: {
          type: Type.STRING,
          description: 'Tarih YYYY-MM-DD (belirtilmezse bugün). En fazla 5 gün sonrası.',
        },
      },
      required: [],
    },
  },
];

/** generateContent config.tools içine verilecek tek Tool nesnesi. */
export const CALENDAR_TOOL: Tool = { functionDeclarations: CALENDAR_TOOLS };

/**
 * Takvimi DEĞİŞTİREN fonksiyonlar. Bunlar onay akışına girer (direkt
 * çalıştırılmaz); okuma fonksiyonları (list_events) direkt çalışır.
 */
export const WRITE_FUNCTIONS = new Set([
  'create_event',
  'update_event',
  'delete_event',
]);

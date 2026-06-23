# Akıllı Günlük Planlayıcı

Google Calendar'a bağlı, Vertex AI (Gemini) destekli, doğal dille kullanılabilen akıllı günlük planlayıcı.

---

## Özellikler

- **Google ile Giriş** — NextAuth.js ile OAuth2 kimlik doğrulama
- **AI Sohbet ile Takvim Yönetimi** — Gemini function calling aracılığıyla takvim oluşturma, güncelleme ve silme; yazma işlemleri kullanıcı onayı gerektirir
- **Gün / Hafta / Ay Takvim Görünümleri** — Google Calendar etkinlikleriyle senkronize tam takvim arayüzü
- **Dış Etkinlik Arama** — Ticketmaster Discovery API ile konser, spor ve etkinlik önerileri
- **Hava Durumu Farkındalığı** — Open-Meteo API ile anlık hava bilgisi; AI cevapları hava durumunu göz önüne alır
- **Gerçek Zamanlı Akıllı Öneriler** — Takvim doluluk durumuna ve hava koşullarına göre dinamik günlük öneriler

---

## Kullanılan Teknolojiler

| Katman | Teknoloji |
|---|---|
| Framework | Next.js (App Router) |
| Dil | TypeScript |
| Stil | TailwindCSS |
| Kimlik Doğrulama | NextAuth.js |
| Google Calendar | googleapis |
| Yapay Zeka | @google/genai (Vertex AI / Gemini) |
| Etkinlik Arama | Ticketmaster Discovery API |
| Hava Durumu | Open-Meteo API |

---

## Mimari Özeti

Uygulama, Gemini'yi Vertex AI üzerinden function calling ile kullanır. AI sohbet kutusuna yazılan doğal dil mesajları, Gemini tarafından yorumlanır ve gerektiğinde `listEvents`, `createEvent`, `updateEvent`, `deleteEvent`, `getWeather`, `searchEvents` gibi araçlar çağrılır. Takvime **yazma** işlemleri (oluşturma, güncelleme, silme) kullanıcı onay akışından geçer; kullanıcı onaylamadan hiçbir değişiklik yapılmaz.

---

## Kurulum

```bash
npm install
```

Proje kökünde `.env.local` dosyası oluşturun ve aşağıdaki değişkenleri tanımlayın:

```
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
NEXTAUTH_SECRET=
NEXTAUTH_URL=
GOOGLE_CLOUD_PROJECT=
GOOGLE_APPLICATION_CREDENTIALS=
TICKETMASTER_API_KEY=
```

> **Not:** Vertex AI kimlik doğrulaması için Google Cloud servis hesabı JSON dosyasını proje köküne `service-account.json` olarak ekleyin ve `GOOGLE_APPLICATION_CREDENTIALS` değişkenine bu dosyanın yolunu yazın.

Geliştirme sunucusunu başlatmak için:

```bash
npm run dev
```

Tarayıcıda [http://localhost:3000](http://localhost:3000) adresini açın.

---

## Klasör Yapısı

```
daily-planner/
├── app/
│   ├── api/
│   │   ├── ai/          # Gemini function calling API rotası
│   │   ├── auth/        # NextAuth.js oturum rotaları
│   │   └── calendar/    # Google Calendar CRUD rotaları
│   ├── calendar/        # Takvim sayfası
│   ├── components/
│   │   ├── AiChat.tsx       # AI sohbet paneli
│   │   ├── SmartSuggestions.tsx
│   │   ├── TopNav.tsx
│   │   └── calendar/    # Gün/Hafta/Ay görünüm bileşenleri
│   ├── layout.tsx
│   └── page.tsx
├── lib/
│   ├── vertex.ts        # Gemini / Vertex AI istemcisi ve araç tanımları
│   ├── calendar.ts      # Google Calendar yardımcıları
│   ├── weather.ts       # Open-Meteo API istemcisi
│   ├── ticketmaster.ts  # Ticketmaster API istemcisi
│   └── ai-types.ts      # AI mesaj ve araç tipleri
├── auth.ts              # NextAuth.js yapılandırması
└── service-account.json # GCP servis hesabı (git'e eklenmez)
```

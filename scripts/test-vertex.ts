import { config } from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { DEFAULT_MODEL, DEFAULT_LOCATION } from '../lib/vertex';

// .env.local'i yükle (dotenv varsayılan olarak sadece .env okur)
config({ path: '.env.local' });

async function main() {
  const project = process.env.GOOGLE_CLOUD_PROJECT;
  const credentials = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  const location = process.env.GOOGLE_CLOUD_LOCATION || DEFAULT_LOCATION;

  if (!project) {
    throw new Error('GOOGLE_CLOUD_PROJECT tanımlı değil (.env.local kontrol et).');
  }
  if (!credentials) {
    throw new Error('GOOGLE_APPLICATION_CREDENTIALS tanımlı değil (.env.local kontrol et).');
  }

  console.log(`Project:     ${project}`);
  console.log(`Location:    ${location}`);
  console.log(`Credentials: ${credentials}`);
  console.log('---');

  // Vertex AI backend'ini kullan (Gemini API değil).
  // Service account, GOOGLE_APPLICATION_CREDENTIALS üzerinden ADC ile
  // google-auth-library tarafından otomatik okunur.
  const ai = new GoogleGenAI({
    vertexai: true,
    project,
    location,
  });

  const prompt = 'Merhaba, kısaca kendini tanıt.';
  const response = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents: prompt,
  });

  const text =
    response.text ??
    response.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .join('') ??
    '(boş cevap)';

  console.log(`${DEFAULT_MODEL} cevabı:\n`);
  console.log(text);
}

main().catch((err: unknown) => {
  // Exception type'ını ve mesajını birlikte göster.
  if (err instanceof Error) {
    console.error(`Hata [${err.name ?? err.constructor.name}]: ${err.message}`);
    if (err.stack) {
      console.error('\nStack:\n' + err.stack);
    }
  } else {
    console.error(`Hata [${typeof err}]:`, err);
  }
  process.exit(1);
});

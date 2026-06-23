import { auth } from '@/auth';
import { createEvent, updateEvent, deleteEvent } from '@/lib/calendar';
import type {
  ConfirmRequestBody,
  ConfirmResponseBody,
  PendingAction,
} from '@/lib/ai-types';

/** Onaylanan yazma işlemini gerçekten Calendar'a uygular. */
async function applyAction(
  accessToken: string,
  action: PendingAction,
): Promise<void> {
  switch (action.type) {
    case 'create_event':
      await createEvent(accessToken, action.args);
      return;
    case 'update_event':
      await updateEvent(accessToken, action.args);
      return;
    case 'delete_event':
      await deleteEvent(accessToken, action.args.eventId);
      return;
  }
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.accessToken) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: ConfirmRequestBody;
  try {
    body = (await req.json()) as ConfirmRequestBody;
  } catch {
    return Response.json({ error: 'Geçersiz istek gövdesi.' }, { status: 400 });
  }
  if (!body.action?.type) {
    return Response.json({ error: 'İşlem belirtilmedi.' }, { status: 400 });
  }

  try {
    await applyAction(session.accessToken, body.action);
    return Response.json({ ok: true, message: 'Uygulandı.' } satisfies ConfirmResponseBody);
  } catch (err) {
    console.error('Onay/yazma hatası:', err);
    return Response.json(
      {
        ok: false,
        message: 'Takvimine yazarken bir hata oldu, tekrar deneyelim mi?',
      } satisfies ConfirmResponseBody,
      { status: 502 },
    );
  }
}

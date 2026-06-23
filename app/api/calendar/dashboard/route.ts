import { auth } from '@/auth';
import { getDashboardData } from '@/lib/calendar';

export async function GET() {
  const session = await auth();
  if (!session?.accessToken) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const data = await getDashboardData(session.accessToken);
    return Response.json(data);
  } catch (err) {
    console.error('Dashboard verisi alınamadı:', err);
    return Response.json(
      { error: 'Dashboard verisi alınamadı' },
      { status: 502 },
    );
  }
}

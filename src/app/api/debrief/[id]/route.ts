import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { createServerClient } from '@/lib/supabase/server';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = createServerClient();

  const { data: debrief } = await db
    .from('debriefs')
    .select('*')
    .eq('id', params.id)
    .eq('user_id', session.user.id)
    .single();

  if (!debrief) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const { data: items } = await db
    .from('action_items')
    .select('*')
    .eq('debrief_id', params.id)
    .order('created_at');

  return NextResponse.json({ debrief, items: items ?? [] });
}

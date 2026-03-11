import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { createServerClient } from '@/lib/supabase/server';

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string; itemId: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const db = createServerClient();

  const updates: Record<string, unknown> = {};
  if (body.status) updates.status = body.status;
  if (body.userEdit !== undefined) {
    updates.user_edit = body.userEdit;
    updates.status = 'edited';
  }

  const { data, error } = await db
    .from('action_items')
    .update(updates)
    .eq('id', params.itemId)
    .eq('debrief_id', params.id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ item: data });
}

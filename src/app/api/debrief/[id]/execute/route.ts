import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { executeApprovedItems } from '@/lib/debrief/execute';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const itemIds: string[] | undefined = body.itemIds;

  const results = await executeApprovedItems(session.user.id, params.id, itemIds);

  return NextResponse.json({ results });
}

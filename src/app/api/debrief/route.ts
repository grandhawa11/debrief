import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { createServerClient } from '@/lib/supabase/server';
import { gatherContext } from '@/lib/debrief/gather';
import { analyzeContext } from '@/lib/debrief/analyze';
import { TimeRange, DebriefScope } from '@/lib/debrief/types';

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const timeRange: TimeRange = {
    start: new Date(body.startDate),
    end: new Date(body.endDate),
  };
  const scope: DebriefScope = {
    jiraProjects: body.jiraProjects ?? [],
    slackChannels: body.slackChannels ?? [],
  };

  const db = createServerClient();

  const { data: debrief, error: createError } = await db
    .from('debriefs')
    .insert({
      user_id: session.user.id,
      status: 'gathering',
      time_range_start: timeRange.start.toISOString(),
      time_range_end: timeRange.end.toISOString(),
      scope,
    })
    .select('id')
    .single();

  if (createError || !debrief) {
    return NextResponse.json({ error: 'Failed to create debrief' }, { status: 500 });
  }

  runDebrief(session.user.id, debrief.id, timeRange, scope).catch(console.error);

  return NextResponse.json({ id: debrief.id, status: 'gathering' });
}

async function runDebrief(userId: string, debriefId: string, timeRange: TimeRange, scope: DebriefScope) {
  const db = createServerClient();

  try {
    const context = await gatherContext(userId, timeRange, scope);

    await db.from('debriefs').update({
      status: 'analyzing',
      raw_context: JSON.stringify(context).substring(0, 100000),
      updated_at: new Date().toISOString(),
    }).eq('id', debriefId);

    const items = await analyzeContext(context);

    const itemRows = items.map(item => ({
      debrief_id: debriefId,
      bucket: item.bucket,
      type: item.type,
      title: item.title,
      description: item.description,
      source_meeting: item.sourceMeeting,
      source_url: item.sourceUrl,
      target: item.target,
      suggested_content: item.suggestedContent,
      status: 'pending',
    }));

    if (itemRows.length > 0) {
      await db.from('action_items').insert(itemRows);
    }

    await db.from('debriefs').update({
      status: 'review',
      claude_response: JSON.stringify(items),
      updated_at: new Date().toISOString(),
    }).eq('id', debriefId);

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Debrief failed:', error);
    await db.from('debriefs').update({
      status: 'failed',
      error: message,
      updated_at: new Date().toISOString(),
    }).eq('id', debriefId);
  }
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = createServerClient();
  const { data } = await db
    .from('debriefs')
    .select('id, status, time_range_start, time_range_end, scope, created_at, error')
    .eq('user_id', session.user.id)
    .order('created_at', { ascending: false })
    .limit(20);

  return NextResponse.json({ debriefs: data ?? [] });
}

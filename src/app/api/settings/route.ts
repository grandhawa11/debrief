import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { createServerClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const db = createServerClient();

  await db.from('user_settings').upsert({
    user_id: session.user.id,
    default_jira_projects: body.defaultJiraProjects ?? [],
    default_slack_channels: body.defaultSlackChannels ?? [],
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });

  return NextResponse.json({ success: true });
}

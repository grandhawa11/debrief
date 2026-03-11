import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { encrypt } from '@/lib/crypto';
import { createServerClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { apiKey } = await request.json();
  if (!apiKey) {
    return NextResponse.json({ error: 'API key required' }, { status: 400 });
  }

  const { encrypted, iv } = encrypt(apiKey);
  const db = createServerClient();

  await db.from('user_settings').upsert({
    user_id: session.user.id,
    granola_api_key_enc: encrypted,
    granola_key_iv: iv,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });

  const { encrypted: tokenEnc, iv: tokenIv } = encrypt(apiKey);
  await db.from('service_connections').upsert({
    user_id: session.user.id,
    provider: 'granola',
    access_token_enc: tokenEnc,
    token_iv: tokenIv,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,provider' });

  return NextResponse.json({ success: true });
}

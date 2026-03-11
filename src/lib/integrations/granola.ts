import { createServerClient } from '@/lib/supabase/server';
import { decrypt } from '@/lib/crypto';

async function getGranolaApiKey(userId: string): Promise<string | null> {
  const db = createServerClient();
  const { data } = await db
    .from('user_settings')
    .select('granola_api_key_enc, granola_key_iv')
    .eq('user_id', userId)
    .single();

  if (!data?.granola_api_key_enc || !data?.granola_key_iv) return null;
  return decrypt(Buffer.from(data.granola_api_key_enc), Buffer.from(data.granola_key_iv));
}

async function granolaFetch(userId: string, path: string) {
  const apiKey = await getGranolaApiKey(userId);
  if (!apiKey) throw new Error('Granola not connected');

  const res = await fetch(`https://api.granola.ai/v1${path}`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
  });
  if (!res.ok) throw new Error(`Granola API error: ${res.status} ${await res.text()}`);
  return res.json();
}

export async function listMeetings(userId: string, after: string, before: string) {
  return granolaFetch(userId, `/notes?created_after=${after}&created_before=${before}&page_size=30`);
}

export async function getMeetingWithTranscript(userId: string, noteId: string) {
  return granolaFetch(userId, `/notes/${noteId}?include_transcript=true`);
}

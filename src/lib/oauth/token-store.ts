import { createServerClient } from '@/lib/supabase/server';
import { encrypt, decrypt } from '@/lib/crypto';
import { OAuthProvider, getOAuthConfig } from './config';

export interface StoredTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
  metadata?: Record<string, unknown>;
}

export async function storeTokens(
  userId: string,
  provider: OAuthProvider | 'granola',
  tokens: StoredTokens
): Promise<void> {
  const db = createServerClient();
  const { encrypted: accessEnc, iv: accessIv } = encrypt(tokens.accessToken);

  let refreshEnc: Buffer | null = null;
  if (tokens.refreshToken) {
    const result = encrypt(tokens.refreshToken);
    refreshEnc = result.encrypted;
  }

  const { error } = await db.from('service_connections').upsert({
    user_id: userId,
    provider,
    access_token_enc: accessEnc,
    refresh_token_enc: refreshEnc,
    token_iv: accessIv,
    expires_at: tokens.expiresAt?.toISOString(),
    provider_metadata: tokens.metadata ?? {},
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,provider' });

  if (error) throw new Error(`Failed to store tokens for ${provider}: ${error.message}`);
}

export async function getTokens(userId: string, provider: OAuthProvider | 'granola'): Promise<StoredTokens | null> {
  const db = createServerClient();
  const { data, error } = await db
    .from('service_connections')
    .select('*')
    .eq('user_id', userId)
    .eq('provider', provider)
    .single();

  if (error || !data) return null;

  const accessToken = decrypt(Buffer.from(data.access_token_enc), Buffer.from(data.token_iv));
  let refreshToken: string | undefined;
  if (data.refresh_token_enc) {
    refreshToken = decrypt(Buffer.from(data.refresh_token_enc), Buffer.from(data.token_iv));
  }

  return {
    accessToken,
    refreshToken,
    expiresAt: data.expires_at ? new Date(data.expires_at) : undefined,
    metadata: data.provider_metadata,
  };
}

export async function getValidAccessToken(userId: string, provider: OAuthProvider): Promise<string | null> {
  const tokens = await getTokens(userId, provider);
  if (!tokens) return null;

  if (tokens.expiresAt && tokens.expiresAt.getTime() - Date.now() > 5 * 60 * 1000) {
    return tokens.accessToken;
  }

  if (!tokens.refreshToken) return null;

  const config = getOAuthConfig(provider);
  const body: Record<string, string> = {
    grant_type: 'refresh_token',
    refresh_token: tokens.refreshToken,
    client_id: config.clientId,
    client_secret: config.clientSecret,
  };

  const res = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': provider === 'slack' ? 'application/x-www-form-urlencoded' : 'application/json' },
    body: provider === 'slack' ? new URLSearchParams(body) : JSON.stringify(body),
  });

  if (!res.ok) return null;

  const data = await res.json();

  await storeTokens(userId, provider, {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? tokens.refreshToken,
    expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : undefined,
    metadata: tokens.metadata,
  });

  return data.access_token;
}

export async function deleteConnection(userId: string, provider: OAuthProvider | 'granola'): Promise<void> {
  const db = createServerClient();
  await db.from('service_connections').delete().eq('user_id', userId).eq('provider', provider);
}

export async function listConnections(userId: string): Promise<{ provider: string; connected_at: string }[]> {
  const db = createServerClient();
  const { data } = await db
    .from('service_connections')
    .select('provider, created_at')
    .eq('user_id', userId);
  return (data ?? []).map(d => ({ provider: d.provider, connected_at: d.created_at }));
}

import { NextRequest, NextResponse } from 'next/server';
import { getOAuthConfig, OAuthProvider } from '@/lib/oauth/config';
import { randomBytes } from 'crypto';

export async function GET(
  request: NextRequest,
  { params }: { params: { provider: string } }
) {
  const provider = params.provider as OAuthProvider;
  const config = getOAuthConfig(provider);
  const state = randomBytes(16).toString('hex');
  const redirectUri = `${process.env.NEXTAUTH_URL}/api/oauth/${provider}/callback`;

  const response = NextResponse.redirect(buildAuthUrl(provider, config, state, redirectUri));
  response.cookies.set(`oauth_state_${provider}`, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge: 600,
    path: '/',
  });
  return response;
}

function buildAuthUrl(
  provider: OAuthProvider,
  config: ReturnType<typeof getOAuthConfig>,
  state: string,
  redirectUri: string
): string {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri,
    state,
    response_type: 'code',
  });

  if (provider === 'atlassian') {
    params.set('scope', config.scopes.join(' '));
    params.set('audience', 'api.atlassian.com');
    params.set('prompt', 'consent');
  } else if (provider === 'slack') {
    params.set('scope', config.scopes.join(','));
  } else if (provider === 'google') {
    params.set('scope', config.scopes.join(' '));
    params.set('access_type', 'offline');
    params.set('prompt', 'consent');
  }

  return `${config.authUrl}?${params.toString()}`;
}

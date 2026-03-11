import { NextRequest, NextResponse } from 'next/server';
import { getOAuthConfig, OAuthProvider } from '@/lib/oauth/config';
import { storeTokens } from '@/lib/oauth/token-store';
import { auth } from '@/auth';

export async function GET(
  request: NextRequest,
  { params }: { params: { provider: string } }
) {
  const provider = params.provider as OAuthProvider;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/connect?error=not_authenticated`);
  }

  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const storedState = request.cookies.get(`oauth_state_${provider}`)?.value;

  if (!code || !state || state !== storedState) {
    return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/connect?error=invalid_state`);
  }

  const config = getOAuthConfig(provider);
  const redirectUri = `${process.env.NEXTAUTH_URL}/api/oauth/${provider}/callback`;

  try {
    const tokenBody: Record<string, string> = {
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: config.clientId,
      client_secret: config.clientSecret,
    };

    const tokenRes = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': provider === 'slack' ? 'application/x-www-form-urlencoded' : 'application/json',
      },
      body: provider === 'slack' ? new URLSearchParams(tokenBody) : JSON.stringify(tokenBody),
    });

    const tokenData = await tokenRes.json();

    if (!tokenRes.ok || tokenData.error) {
      console.error(`OAuth token exchange failed for ${provider}:`, tokenData);
      return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/connect?error=token_exchange_failed`);
    }

    let accessToken: string;
    let refreshToken: string | undefined;
    let metadata: Record<string, unknown> = {};

    if (provider === 'slack') {
      accessToken = tokenData.access_token;
      metadata = { team_id: tokenData.team?.id, team_name: tokenData.team?.name, bot_user_id: tokenData.bot_user_id };
    } else {
      accessToken = tokenData.access_token;
      refreshToken = tokenData.refresh_token;
    }

    if (provider === 'atlassian') {
      const resourcesRes = await fetch('https://api.atlassian.com/oauth/token/accessible-resources', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const resources = await resourcesRes.json();
      if (resources.length > 0) {
        metadata = { cloudId: resources[0].id, siteName: resources[0].name, siteUrl: resources[0].url };
      }
    }

    await storeTokens(session.user.id, provider, {
      accessToken,
      refreshToken,
      expiresAt: tokenData.expires_in ? new Date(Date.now() + tokenData.expires_in * 1000) : undefined,
      metadata,
    });

    const response = NextResponse.redirect(`${process.env.NEXTAUTH_URL}/connect?success=${provider}`);
    response.cookies.delete(`oauth_state_${provider}`);
    return response;
  } catch (error) {
    console.error(`OAuth callback error for ${provider}:`, error);
    return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/connect?error=callback_failed`);
  }
}

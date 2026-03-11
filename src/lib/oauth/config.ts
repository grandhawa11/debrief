export type OAuthProvider = 'atlassian' | 'slack' | 'google';

export interface OAuthConfig {
  authUrl: string;
  tokenUrl: string;
  scopes: string[];
  clientId: string;
  clientSecret: string;
}

export function getOAuthConfig(provider: OAuthProvider): OAuthConfig {
  switch (provider) {
    case 'atlassian':
      return {
        authUrl: 'https://auth.atlassian.com/authorize',
        tokenUrl: 'https://auth.atlassian.com/oauth/token',
        scopes: [
          'read:jira-work', 'write:jira-work',
          'read:confluence-content.all', 'write:confluence-content',
          'offline_access',
        ],
        clientId: process.env.ATLASSIAN_CLIENT_ID!,
        clientSecret: process.env.ATLASSIAN_CLIENT_SECRET!,
      };
    case 'slack':
      return {
        authUrl: 'https://slack.com/oauth/v2/authorize',
        tokenUrl: 'https://slack.com/api/oauth.v2.access',
        scopes: ['chat:write', 'channels:read', 'search:read', 'im:write', 'users:read'],
        clientId: process.env.SLACK_CLIENT_ID!,
        clientSecret: process.env.SLACK_CLIENT_SECRET!,
      };
    case 'google':
      return {
        authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
        tokenUrl: 'https://oauth2.googleapis.com/token',
        scopes: [
          'https://www.googleapis.com/auth/documents.readonly',
          'https://www.googleapis.com/auth/presentations.readonly',
          'https://www.googleapis.com/auth/drive.readonly',
        ],
        clientId: process.env.GOOGLE_INTEGRATION_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_INTEGRATION_CLIENT_SECRET!,
      };
  }
}

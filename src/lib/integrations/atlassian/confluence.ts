import { getValidAccessToken, getTokens } from '@/lib/oauth/token-store';

async function confluenceFetch(userId: string, path: string, options: RequestInit = {}) {
  const token = await getValidAccessToken(userId, 'atlassian');
  if (!token) throw new Error('Atlassian not connected');

  const tokens = await getTokens(userId, 'atlassian');
  const cloudId = (tokens?.metadata as Record<string, unknown>)?.cloudId;
  if (!cloudId) throw new Error('No Atlassian cloud ID found');

  const res = await fetch(`https://api.atlassian.com/ex/confluence/${cloudId}/wiki/api/v2${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  if (!res.ok) throw new Error(`Confluence API error: ${res.status} ${await res.text()}`);
  return res.json();
}

export async function searchContent(userId: string, query: string) {
  return confluenceFetch(userId, `/search?cql=${encodeURIComponent(query)}&limit=10`);
}

export async function addFooterComment(userId: string, pageId: string, body: string) {
  return confluenceFetch(userId, `/pages/${pageId}/footer-comments`, {
    method: 'POST',
    body: JSON.stringify({
      body: { storage: { value: body, representation: 'storage' } },
    }),
  });
}

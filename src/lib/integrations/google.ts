import { getValidAccessToken } from '@/lib/oauth/token-store';

async function googleFetch(userId: string, url: string) {
  const token = await getValidAccessToken(userId, 'google');
  if (!token) throw new Error('Google not connected');

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Google API error: ${res.status} ${await res.text()}`);
  return res.json();
}

export async function searchDocs(userId: string, query: string) {
  const q = encodeURIComponent(`${query} and mimeType='application/vnd.google-apps.document'`);
  return googleFetch(userId, `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc&pageSize=10`);
}

export async function getDocContent(userId: string, docId: string) {
  return googleFetch(userId, `https://docs.googleapis.com/v1/documents/${docId}`);
}

export async function searchSlides(userId: string, query: string) {
  const q = encodeURIComponent(`${query} and mimeType='application/vnd.google-apps.presentation'`);
  return googleFetch(userId, `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc&pageSize=10`);
}

export async function getSlideComments(userId: string, fileId: string) {
  return googleFetch(userId, `https://www.googleapis.com/drive/v3/files/${fileId}/comments?fields=comments(id,content,author,createdTime,resolved)&includeDeleted=false`);
}

import { getValidAccessToken, getTokens } from '@/lib/oauth/token-store';

async function jiraFetch(userId: string, path: string, options: RequestInit = {}) {
  const token = await getValidAccessToken(userId, 'atlassian');
  if (!token) throw new Error('Atlassian not connected');

  const tokens = await getTokens(userId, 'atlassian');
  const cloudId = (tokens?.metadata as Record<string, unknown>)?.cloudId;
  if (!cloudId) throw new Error('No Atlassian cloud ID found');

  const res = await fetch(`https://api.atlassian.com/ex/jira/${cloudId}/rest/api/3${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  if (!res.ok) throw new Error(`Jira API error: ${res.status} ${await res.text()}`);
  return res.json();
}

export async function searchIssues(userId: string, jql: string, fields: string[] = ['summary', 'status', 'assignee', 'priority', 'issuetype']) {
  return jiraFetch(userId, `/search?jql=${encodeURIComponent(jql)}&fields=${fields.join(',')}&maxResults=50`);
}

export async function getIssue(userId: string, issueKey: string) {
  return jiraFetch(userId, `/issue/${issueKey}`);
}

export async function addComment(userId: string, issueKey: string, body: string) {
  return jiraFetch(userId, `/issue/${issueKey}/comment`, {
    method: 'POST',
    body: JSON.stringify({
      body: {
        type: 'doc',
        version: 1,
        content: [{ type: 'paragraph', content: [{ type: 'text', text: body }] }],
      },
    }),
  });
}

export async function getTransitions(userId: string, issueKey: string) {
  return jiraFetch(userId, `/issue/${issueKey}/transitions`);
}

export async function transitionIssue(userId: string, issueKey: string, transitionId: string) {
  return jiraFetch(userId, `/issue/${issueKey}/transitions`, {
    method: 'POST',
    body: JSON.stringify({ transition: { id: transitionId } }),
  });
}

export async function editIssue(userId: string, issueKey: string, fields: Record<string, unknown>) {
  return jiraFetch(userId, `/issue/${issueKey}`, {
    method: 'PUT',
    body: JSON.stringify({ fields }),
  });
}

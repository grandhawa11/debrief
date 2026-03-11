import { getTokens } from '@/lib/oauth/token-store';

async function slackApi(userId: string, method: string, params: Record<string, string> = {}) {
  const tokens = await getTokens(userId, 'slack');
  if (!tokens) throw new Error('Slack not connected');

  const res = await fetch(`https://slack.com/api/${method}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokens.accessToken}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(params),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`Slack API error: ${data.error}`);
  return data;
}

export async function searchMessages(userId: string, query: string, count = 100) {
  return slackApi(userId, 'search.messages', { query, count: String(count), sort: 'timestamp', sort_dir: 'desc' });
}

export async function sendMessage(userId: string, channel: string, text: string) {
  return slackApi(userId, 'chat.postMessage', { channel, text });
}

export async function sendDmToSelf(userId: string, text: string) {
  const tokens = await getTokens(userId, 'slack');
  const botUserId = (tokens?.metadata as Record<string, unknown>)?.bot_user_id as string;
  if (!botUserId) throw new Error('Bot user ID not found');

  const dm = await slackApi(userId, 'conversations.open', { users: botUserId });
  return slackApi(userId, 'chat.postMessage', { channel: dm.channel.id, text });
}

export async function getThread(userId: string, channel: string, ts: string) {
  return slackApi(userId, 'conversations.replies', { channel, ts });
}

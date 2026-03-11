import { TimeRange, DebriefScope, GatheredContext, GatheredMeeting, GatheredJiraIssue, GatheredSlackMessage } from './types';
import { listConnections } from '@/lib/oauth/token-store';
import * as granola from '@/lib/integrations/granola';
import * as jira from '@/lib/integrations/atlassian/jira';
import * as slack from '@/lib/integrations/slack';

export async function gatherContext(
  userId: string,
  timeRange: TimeRange,
  scope: DebriefScope
): Promise<GatheredContext> {
  const connections = await listConnections(userId);
  const connectedProviders = new Set(connections.map(c => c.provider));

  const results = await Promise.allSettled([
    connectedProviders.has('granola') ? gatherGranola(userId, timeRange) : Promise.resolve([]),
    connectedProviders.has('atlassian') ? gatherJira(userId, timeRange, scope) : Promise.resolve([]),
    connectedProviders.has('slack') ? gatherSlack(userId, timeRange, scope) : Promise.resolve([]),
  ]);

  return {
    meetings: results[0].status === 'fulfilled' ? results[0].value as GatheredMeeting[] : [],
    jiraIssues: results[1].status === 'fulfilled' ? results[1].value as GatheredJiraIssue[] : [],
    slackMessages: results[2].status === 'fulfilled' ? results[2].value as GatheredSlackMessage[] : [],
  };
}

async function gatherGranola(userId: string, timeRange: TimeRange): Promise<GatheredMeeting[]> {
  const meetings = await granola.listMeetings(
    userId,
    timeRange.start.toISOString(),
    timeRange.end.toISOString()
  );

  const detailed = await Promise.allSettled(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (meetings.notes ?? meetings.data ?? []).map((m: any) =>
      granola.getMeetingWithTranscript(userId, m.id)
    )
  );

  return detailed
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .filter((r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled')
    .map(r => ({
      id: r.value.id,
      title: r.value.title ?? 'Untitled Meeting',
      date: r.value.created_at ?? r.value.start_time ?? '',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      attendees: (r.value.participants ?? []).map((p: any) => p.name ?? p.email ?? 'Unknown'),
      transcript: r.value.transcript ?? '',
      summary: r.value.summary ?? '',
      privateNotes: r.value.private_notes ?? '',
      sourceUrl: r.value.url ?? `https://app.granola.ai/notes/${r.value.id}`,
    }));
}

async function gatherJira(userId: string, timeRange: TimeRange, scope: DebriefScope): Promise<GatheredJiraIssue[]> {
  const startDate = timeRange.start.toISOString().split('T')[0];
  const projectClause = scope.jiraProjects.length > 0
    ? `project in (${scope.jiraProjects.join(',')}) AND`
    : '';

  const jql = `${projectClause} (assignee = currentUser() OR reporter = currentUser()) AND updated >= "${startDate}" ORDER BY updated DESC`;
  const result = await jira.searchIssues(userId, jql);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (result.issues ?? []).map((issue: any) => ({
    key: issue.key,
    summary: issue.fields?.summary ?? '',
    status: issue.fields?.status?.name ?? '',
    assignee: issue.fields?.assignee?.displayName,
    priority: issue.fields?.priority?.name,
    type: issue.fields?.issuetype?.name,
    updated: issue.fields?.updated ?? '',
  }));
}

async function gatherSlack(userId: string, timeRange: TimeRange, scope: DebriefScope): Promise<GatheredSlackMessage[]> {
  const dateStr = timeRange.start.toISOString().split('T')[0];
  const afterTs = `after:${dateStr}`;

  const searches = [
    slack.searchMessages(userId, `from:me ${afterTs}`),
    slack.searchMessages(userId, `to:me ${afterTs}`),
    slack.searchMessages(userId, `mentions:me ${afterTs}`),
    slack.searchMessages(userId, `is:dm ${afterTs}`),
    ...scope.slackChannels.map(ch => slack.searchMessages(userId, `in:#${ch} ${afterTs}`)),
  ];

  const results = await Promise.allSettled(searches);
  const allMessages: GatheredSlackMessage[] = [];
  const seen = new Set<string>();

  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    for (const match of result.value?.messages?.matches ?? []) {
      const key = `${match.channel?.id}-${match.ts}`;
      if (seen.has(key)) continue;
      seen.add(key);
      allMessages.push({
        text: match.text ?? '',
        channel: match.channel?.name ?? '',
        user: match.username ?? match.user ?? '',
        timestamp: match.ts ?? '',
        permalink: match.permalink,
        threadTs: match.thread_ts,
      });
    }
  }

  return allMessages;
}

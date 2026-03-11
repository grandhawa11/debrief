import { getClaudeClient } from '@/lib/claude';
import { GatheredContext, ActionItem } from './types';

const DEBRIEF_SYSTEM_PROMPT = `You are a post-meeting debrief assistant. You analyze meeting transcripts, Slack messages, and Jira tickets to extract actionable items.

You MUST respond with a JSON array of action items. Each item has this structure:
{
  "bucket": "jira_update" | "low_risk_action" | "todo",
  "type": "jira_comment" | "jira_transition" | "jira_assign" | "confluence_comment" | "slack_dm" | "reminder",
  "title": "Short description",
  "description": "Detailed explanation",
  "sourceMeeting": "Meeting title where this was discussed",
  "target": {
    "issueKey": "PROJ-123" (if applicable),
    "transitionName": "In Progress" (if applicable),
    "channel": "#channel-name" (if applicable)
  },
  "suggestedContent": "The actual text to post as a comment or message"
}

Rules:
- BUCKET 1 (jira_update): Draft comments for Jira tickets that were discussed. Include meeting source for traceability.
- BUCKET 2 (low_risk_action): Status transitions, assignment changes, priority updates. Only if clearly stated.
- BUCKET 3 (todo): Personal action items, soft commitments, items without a ticket match.
- Match ticket references by key (e.g. SB-1234) OR by fuzzy description matching against the Jira index provided.
- Be opinionated: surface 3-5 high-signal items, not 15 low-signal ones.
- Skip purely informational/social content.
- Every Jira comment should include the meeting source for traceability.
- Format suggested Jira comments as: "**Meeting Update** — [Meeting Title] ([Date])\\n[Content]\\n_Source: [Granola link]_"`;

export async function analyzeContext(context: GatheredContext): Promise<ActionItem[]> {
  const client = getClaudeClient();
  const contextText = buildContextText(context);

  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4096,
    system: DEBRIEF_SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: `Here is today's data. Analyze it and return a JSON array of action items.\n\n${contextText}`,
      },
    ],
  });

  const text = response.content
    .filter(block => block.type === 'text')
    .map(block => 'text' in block ? block.text : '')
    .join('');

  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error('Claude did not return valid JSON');

  const items: ActionItem[] = JSON.parse(jsonMatch[0]);
  return items.map(item => ({ ...item, status: 'pending' as const }));
}

function buildContextText(context: GatheredContext): string {
  const parts: string[] = [];

  if (context.meetings.length > 0) {
    parts.push('## MEETINGS\n');
    for (const m of context.meetings) {
      parts.push(`### ${m.title} — ${m.date}`);
      parts.push(`Attendees: ${m.attendees.join(', ')}`);
      if (m.summary) parts.push(`Summary: ${m.summary}`);
      if (m.transcript) {
        const truncated = m.transcript.length > 8000
          ? m.transcript.substring(0, 8000) + '\n[...truncated]'
          : m.transcript;
        parts.push(`Transcript:\n${truncated}`);
      }
      if (m.privateNotes) parts.push(`Private Notes: ${m.privateNotes}`);
      parts.push(`Source: ${m.sourceUrl}\n`);
    }
  }

  if (context.jiraIssues.length > 0) {
    parts.push('## JIRA TICKET INDEX (for matching)\n');
    for (const issue of context.jiraIssues) {
      parts.push(`- [${issue.key}] "${issue.summary}" (${issue.status}, ${issue.priority ?? 'N/A'}) — assigned: ${issue.assignee ?? 'unassigned'}`);
    }
    parts.push('');
  }

  if (context.slackMessages.length > 0) {
    parts.push('## SLACK MESSAGES\n');
    for (const msg of context.slackMessages.slice(0, 50)) {
      parts.push(`- #${msg.channel} | ${msg.user}: ${msg.text.substring(0, 300)}`);
    }
    parts.push('');
  }

  return parts.join('\n');
}

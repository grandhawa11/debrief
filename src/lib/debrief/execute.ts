import { ActionItem } from './types';
import * as jira from '@/lib/integrations/atlassian/jira';
import * as slack from '@/lib/integrations/slack';
import * as confluence from '@/lib/integrations/atlassian/confluence';
import { createServerClient } from '@/lib/supabase/server';

export interface ExecutionResult {
  itemId: string;
  success: boolean;
  error?: string;
  response?: unknown;
}

export async function executeItem(userId: string, item: ActionItem): Promise<ExecutionResult> {
  try {
    let response: unknown;

    switch (item.type) {
      case 'jira_comment':
        if (!item.target.issueKey) throw new Error('No issue key');
        response = await jira.addComment(userId, item.target.issueKey, item.suggestedContent);
        break;

      case 'jira_transition':
        if (!item.target.issueKey || !item.target.transitionId) throw new Error('Missing issue key or transition');
        response = await jira.transitionIssue(userId, item.target.issueKey, item.target.transitionId);
        break;

      case 'jira_assign':
        if (!item.target.issueKey || !item.target.assigneeId) throw new Error('Missing issue key or assignee');
        response = await jira.editIssue(userId, item.target.issueKey, { assignee: { accountId: item.target.assigneeId } });
        break;

      case 'confluence_comment':
        if (!item.target.pageId) throw new Error('No page ID');
        response = await confluence.addFooterComment(userId, item.target.pageId, item.suggestedContent);
        break;

      case 'slack_dm':
        response = await slack.sendDmToSelf(userId, item.suggestedContent);
        break;

      case 'reminder':
        response = { message: 'Reminder acknowledged' };
        break;

      default:
        throw new Error(`Unknown action type: ${item.type}`);
    }

    if (item.id) {
      const db = createServerClient();
      await db.from('action_items').update({
        status: 'executed',
        execution_result: response,
        executed_at: new Date().toISOString(),
      }).eq('id', item.id);
    }

    return { itemId: item.id ?? '', success: true, response };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (item.id) {
      const db = createServerClient();
      await db.from('action_items').update({
        status: 'failed',
        execution_result: { error: message },
      }).eq('id', item.id);
    }

    return { itemId: item.id ?? '', success: false, error: message };
  }
}

export async function executeApprovedItems(userId: string, debriefId: string, itemIds?: string[]): Promise<ExecutionResult[]> {
  const db = createServerClient();

  let query = db.from('action_items')
    .select('*')
    .eq('debrief_id', debriefId)
    .in('status', ['approved', 'edited']);

  if (itemIds && itemIds.length > 0) {
    query = query.in('id', itemIds);
  }

  const { data: items } = await query;
  if (!items || items.length === 0) return [];

  const results: ExecutionResult[] = [];
  for (const dbItem of items) {
    const item: ActionItem = {
      id: dbItem.id,
      bucket: dbItem.bucket,
      type: dbItem.type,
      title: dbItem.title,
      description: dbItem.description,
      sourceMeeting: dbItem.source_meeting,
      sourceUrl: dbItem.source_url,
      target: dbItem.target,
      suggestedContent: dbItem.user_edit ?? dbItem.suggested_content,
      status: dbItem.status,
    };
    results.push(await executeItem(userId, item));
  }

  await db.from('debriefs').update({ status: 'done', updated_at: new Date().toISOString() }).eq('id', debriefId);

  return results;
}

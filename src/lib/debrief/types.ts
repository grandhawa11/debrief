export interface TimeRange {
  start: Date;
  end: Date;
}

export interface DebriefScope {
  jiraProjects: string[];
  slackChannels: string[];
}

export interface GatheredMeeting {
  id: string;
  title: string;
  date: string;
  attendees: string[];
  transcript: string;
  summary?: string;
  privateNotes?: string;
  sourceUrl?: string;
}

export interface GatheredJiraIssue {
  key: string;
  summary: string;
  status: string;
  assignee?: string;
  priority?: string;
  type?: string;
  updated: string;
}

export interface GatheredSlackMessage {
  text: string;
  channel: string;
  user: string;
  timestamp: string;
  permalink?: string;
  threadTs?: string;
}

export interface GatheredContext {
  meetings: GatheredMeeting[];
  jiraIssues: GatheredJiraIssue[];
  slackMessages: GatheredSlackMessage[];
}

export interface ActionItem {
  id?: string;
  bucket: 'jira_update' | 'low_risk_action' | 'todo';
  type: 'jira_comment' | 'jira_transition' | 'jira_assign' | 'confluence_comment' | 'slack_dm' | 'reminder';
  title: string;
  description: string;
  sourceMeeting?: string;
  sourceUrl?: string;
  target: {
    issueKey?: string;
    transitionId?: string;
    transitionName?: string;
    channel?: string;
    pageId?: string;
    assigneeId?: string;
  };
  suggestedContent: string;
  status: 'pending' | 'approved' | 'rejected' | 'edited' | 'executed' | 'failed';
}

export interface DebriefRun {
  id: string;
  userId: string;
  status: 'gathering' | 'analyzing' | 'review' | 'executing' | 'done' | 'failed';
  timeRange: TimeRange;
  scope: DebriefScope;
  items: ActionItem[];
  error?: string;
  createdAt: Date;
}

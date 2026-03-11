'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';

interface ActionItemData {
  id: string;
  bucket: string;
  type: string;
  title: string;
  description: string;
  source_meeting: string;
  source_url: string;
  target: Record<string, string>;
  suggested_content: string;
  status: string;
  user_edit: string | null;
  execution_result: unknown;
}

interface DebriefData {
  id: string;
  status: string;
  time_range_start: string;
  error?: string;
}

export default function DebriefDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const [debrief, setDebrief] = useState<DebriefData | null>(null);
  const [items, setItems] = useState<ActionItemData[]>([]);
  const [executing, setExecuting] = useState(false);

  const fetchData = useCallback(() => {
    fetch(`/api/debrief/${id}`)
      .then(r => r.json())
      .then(d => {
        setDebrief(d.debrief);
        setItems(d.items ?? []);
      });
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!debrief || !['gathering', 'analyzing', 'executing'].includes(debrief.status)) return;
    const interval = setInterval(fetchData, 2000);
    return () => clearInterval(interval);
  }, [fetchData, debrief]);

  async function updateItem(itemId: string, updates: Record<string, unknown>) {
    await fetch(`/api/debrief/${id}/items/${itemId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    fetchData();
  }

  async function executeAll() {
    setExecuting(true);
    const approvedIds = items.filter(i => ['approved', 'edited'].includes(i.status)).map(i => i.id);
    await fetch(`/api/debrief/${id}/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemIds: approvedIds }),
    });
    fetchData();
    setExecuting(false);
  }

  if (!debrief) return <p className="text-gray-500">Loading...</p>;

  if (['gathering', 'analyzing'].includes(debrief.status)) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mb-4" />
        <p className="text-gray-600 font-medium">
          {debrief.status === 'gathering' ? 'Gathering data from your services...' : 'Analyzing with Claude...'}
        </p>
      </div>
    );
  }

  if (debrief.status === 'failed') {
    return (
      <div className="rounded-md bg-red-50 p-4">
        <p className="text-sm text-red-700">Debrief failed: {debrief.error}</p>
      </div>
    );
  }

  const buckets = {
    jira_update: items.filter(i => i.bucket === 'jira_update'),
    low_risk_action: items.filter(i => i.bucket === 'low_risk_action'),
    todo: items.filter(i => i.bucket === 'todo'),
  };

  const approvedCount = items.filter(i => ['approved', 'edited'].includes(i.status)).length;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            Debrief — {new Date(debrief.time_range_start).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </h1>
          <p className="text-sm text-gray-500">{items.length} action items found</p>
        </div>
        {debrief.status === 'review' && approvedCount > 0 && (
          <button
            onClick={executeAll}
            disabled={executing}
            className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
          >
            {executing ? 'Executing...' : `Execute ${approvedCount} approved`}
          </button>
        )}
      </div>

      {buckets.jira_update.length > 0 && <Section title="Jira Updates" items={buckets.jira_update} onUpdate={updateItem} />}
      {buckets.low_risk_action.length > 0 && <Section title="Low-Risk Actions" items={buckets.low_risk_action} onUpdate={updateItem} />}
      {buckets.todo.length > 0 && <Section title="To-Dos" items={buckets.todo} onUpdate={updateItem} />}
    </div>
  );
}

function Section({ title, items, onUpdate }: { title: string; items: ActionItemData[]; onUpdate: (id: string, u: Record<string, unknown>) => void }) {
  return (
    <div className="mb-8">
      <h2 className="text-lg font-medium text-gray-900 mb-3">{title}</h2>
      <div className="space-y-3">
        {items.map(item => <ItemCard key={item.id} item={item} onUpdate={onUpdate} />)}
      </div>
    </div>
  );
}

function ItemCard({ item, onUpdate }: { item: ActionItemData; onUpdate: (id: string, u: Record<string, unknown>) => void }) {
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(item.user_edit ?? item.suggested_content);

  const borderColor: Record<string, string> = {
    pending: 'border-gray-200', approved: 'border-green-300 bg-green-50', rejected: 'border-red-200 bg-red-50 opacity-60',
    edited: 'border-blue-300 bg-blue-50', executed: 'border-green-400 bg-green-50', failed: 'border-red-400 bg-red-50',
  };

  return (
    <div className={`rounded-lg border p-4 ${borderColor[item.status] ?? 'border-gray-200'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            {item.target.issueKey && (
              <span className="inline-flex rounded bg-gray-100 px-1.5 py-0.5 text-xs font-mono font-medium text-gray-700">{item.target.issueKey}</span>
            )}
            <span className="text-sm font-medium text-gray-900">{item.title}</span>
          </div>
          <p className="text-sm text-gray-600 mb-2">{item.description}</p>
          {item.source_meeting && <p className="text-xs text-gray-400">Source: {item.source_meeting}</p>}
          {editing ? (
            <div className="mt-3">
              <textarea value={editText} onChange={e => setEditText(e.target.value)} rows={4} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
              <div className="flex gap-2 mt-2">
                <button onClick={() => { onUpdate(item.id, { userEdit: editText }); setEditing(false); }} className="rounded-md bg-gray-900 px-3 py-1 text-xs font-medium text-white">Save</button>
                <button onClick={() => setEditing(false)} className="text-xs text-gray-500">Cancel</button>
              </div>
            </div>
          ) : item.suggested_content && (
            <pre className="mt-2 rounded bg-gray-50 p-2 text-xs text-gray-700 whitespace-pre-wrap">{item.user_edit ?? item.suggested_content}</pre>
          )}
        </div>
        {!['executed', 'failed'].includes(item.status) && (
          <div className="flex flex-col gap-1">
            <button onClick={() => onUpdate(item.id, { status: 'approved' })} className="rounded px-2 py-1 text-xs font-medium bg-green-100 text-green-700 hover:bg-green-200">Approve</button>
            <button onClick={() => setEditing(true)} className="rounded px-2 py-1 text-xs font-medium bg-gray-100 text-gray-700 hover:bg-gray-200">Edit</button>
            <button onClick={() => onUpdate(item.id, { status: 'rejected' })} className="rounded px-2 py-1 text-xs font-medium bg-red-100 text-red-700 hover:bg-red-200">Reject</button>
          </div>
        )}
        {item.status === 'executed' && <span className="text-xs text-green-600 font-medium">Done</span>}
        {item.status === 'failed' && <span className="text-xs text-red-600 font-medium">Failed</span>}
      </div>
    </div>
  );
}

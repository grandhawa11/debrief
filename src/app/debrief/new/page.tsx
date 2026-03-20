'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function NewDebriefPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const today = new Date().toISOString().split('T')[0];
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [jiraProjects, setJiraProjects] = useState('SB');
  const [slackChannels, setSlackChannels] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const res = await fetch('/api/debrief', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate + 'T23:59:59').toISOString(),
        jiraProjects: jiraProjects.split(',').map(s => s.trim()).filter(Boolean),
        slackChannels: slackChannels.split(',').map(s => s.trim()).filter(Boolean),
      }),
    });

    const data = await res.json();
    if (data.id) {
      router.push(`/debrief/${data.id}`);
    }
  }

  return (
    <div className="max-w-lg">
      <h1 className="text-2xl font-semibold text-gray-900 mb-6">New Debrief</h1>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Start date</label>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">End date</label>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Jira projects</label>
          <input type="text" value={jiraProjects} onChange={e => setJiraProjects(e.target.value)} placeholder="SB, PLAT (comma separated)" className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Slack channels (optional)</label>
          <input type="text" value={slackChannels} onChange={e => setSlackChannels(e.target.value)} placeholder="scheduling, schedule-builder-agent" className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
        </div>
        <button type="submit" disabled={loading} className="w-full rounded-md bg-gray-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50">
          {loading ? 'Starting...' : 'Run Debrief'}
        </button>
      </form>
    </div>
  );
}

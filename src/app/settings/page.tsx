'use client';

import { useState } from 'react';

export default function SettingsPage() {
  const [jiraProjects, setJiraProjects] = useState('SB');
  const [slackChannels, setSlackChannels] = useState('');
  const [saved, setSaved] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        defaultJiraProjects: jiraProjects.split(',').map(s => s.trim()).filter(Boolean),
        defaultSlackChannels: slackChannels.split(',').map(s => s.trim()).filter(Boolean),
      }),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="max-w-lg">
      <h1 className="text-2xl font-semibold text-gray-900 mb-6">Settings</h1>
      <form onSubmit={handleSave} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Default Jira projects</label>
          <input type="text" value={jiraProjects} onChange={e => setJiraProjects(e.target.value)} placeholder="SB, PLAT" className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Default Slack channels</label>
          <input type="text" value={slackChannels} onChange={e => setSlackChannels(e.target.value)} placeholder="scheduling, schedule-builder-agent" className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
        </div>
        <button type="submit" className="rounded-md bg-gray-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-gray-800">
          {saved ? 'Saved!' : 'Save Defaults'}
        </button>
      </form>
    </div>
  );
}

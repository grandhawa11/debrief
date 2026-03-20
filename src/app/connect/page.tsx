'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

const SERVICES = [
  { id: 'atlassian', name: 'Atlassian', description: 'Jira + Confluence', hasOAuth: true },
  { id: 'slack', name: 'Slack', description: 'Messages + DMs', hasOAuth: true },
  { id: 'google', name: 'Google', description: 'Docs + Slides + Drive', hasOAuth: true },
  { id: 'granola', name: 'Granola', description: 'Meeting transcripts', hasOAuth: false },
];

export default function ConnectPage() {
  return (
    <Suspense fallback={<p className="text-gray-500">Loading...</p>}>
      <ConnectPageInner />
    </Suspense>
  );
}

function ConnectPageInner() {
  const [connections, setConnections] = useState<{ provider: string }[]>([]);
  const [granolaKey, setGranolaKey] = useState('');
  const [saving, setSaving] = useState(false);
  const searchParams = useSearchParams();
  const success = searchParams.get('success');

  useEffect(() => {
    fetch('/api/connections')
      .then(r => r.json())
      .then(d => setConnections(d.connections ?? []));
  }, []);

  const connected = new Set(connections.map(c => c.provider));

  async function saveGranolaKey() {
    setSaving(true);
    await fetch('/api/connections/granola', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey: granolaKey }),
    });
    setConnections([...connections, { provider: 'granola' }]);
    setGranolaKey('');
    setSaving(false);
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-gray-900 mb-6">Connections</h1>
      {success && (
        <div className="mb-4 rounded-md bg-green-50 p-3 text-sm text-green-700">
          Successfully connected {success}!
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {SERVICES.map(service => (
          <div key={service.id} className="rounded-lg border bg-white p-5">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-medium text-gray-900">{service.name}</h3>
              {connected.has(service.id) ? (
                <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800">Connected</span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">Not connected</span>
              )}
            </div>
            <p className="text-sm text-gray-500 mb-4">{service.description}</p>
            {service.hasOAuth ? (
              <a
                href={`/api/oauth/${service.id}/authorize`}
                className={`inline-flex rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  connected.has(service.id)
                    ? 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                    : 'bg-gray-900 text-white hover:bg-gray-800'
                }`}
              >
                {connected.has(service.id) ? 'Reconnect' : 'Connect'}
              </a>
            ) : (
              <div className="flex gap-2">
                <input
                  type="password"
                  placeholder="Workspace API key"
                  value={granolaKey}
                  onChange={e => setGranolaKey(e.target.value)}
                  className="flex-1 rounded-md border border-gray-300 px-3 py-1.5 text-sm"
                />
                <button
                  onClick={saveGranolaKey}
                  disabled={!granolaKey || saving}
                  className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

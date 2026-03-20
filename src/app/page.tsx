'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface DebriefSummary {
  id: string;
  status: string;
  time_range_start: string;
  time_range_end: string;
  scope: { jiraProjects?: string[] };
  created_at: string;
}

export default function Dashboard() {
  const [debriefs, setDebriefs] = useState<DebriefSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/debrief')
      .then(r => r.json())
      .then(d => setDebriefs(d.debriefs ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>
        <Link
          href="/debrief/new"
          className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
        >
          New Debrief
        </Link>
      </div>

      {loading ? (
        <p className="text-gray-500">Loading...</p>
      ) : debriefs.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 p-12 text-center">
          <p className="text-gray-500 mb-4">No debriefs yet</p>
          <Link href="/debrief/new" className="text-sm font-medium text-gray-900 underline">
            Run your first debrief
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {debriefs.map(d => (
            <Link
              key={d.id}
              href={`/debrief/${d.id}`}
              className="flex items-center justify-between rounded-lg border bg-white p-4 hover:bg-gray-50 transition-colors"
            >
              <div>
                <p className="font-medium text-gray-900">
                  {new Date(d.time_range_start).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
                <p className="text-sm text-gray-500">
                  {d.scope?.jiraProjects?.join(', ') || 'All projects'}
                </p>
              </div>
              <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                { gathering: 'bg-yellow-100 text-yellow-800', analyzing: 'bg-blue-100 text-blue-800', review: 'bg-purple-100 text-purple-800', done: 'bg-green-100 text-green-800', failed: 'bg-red-100 text-red-800' }[d.status] ?? 'bg-gray-100 text-gray-800'
              }`}>
                {d.status}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

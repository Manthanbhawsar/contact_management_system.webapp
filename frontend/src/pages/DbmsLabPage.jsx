import { useEffect, useState } from 'react';
import { Gauge, Play, Eye, AlertCircle } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import Layout from '../components/Layout';
import { getFriendlyErrorMessage } from '../utils/formatError';

const VIEW_TABS = [
  { key: 'v_contact_details', label: 'v_contact_details' },
  { key: 'v_category_stats', label: 'v_category_stats' },
  { key: 'v_monthly_additions', label: 'v_monthly_additions' },
  { key: 'v_duplicate_emails', label: 'v_duplicate_emails' },
];

export default function DbmsLabPage() {
  const [letter, setLetter] = useState('S');
  const [explainData, setExplainData] = useState(null);
  const [explainLoading, setExplainLoading] = useState(false);

  const [viewsData, setViewsData] = useState(null);
  const [activeView, setActiveView] = useState('v_contact_details');
  const [error, setError] = useState('');

  const runExplain = async (targetLetter = letter) => {
    setExplainLoading(true);
    setError('');
    try {
      const res = await axiosClient.get('/dashboard/explain', {
        params: { letter: targetLetter },
      });
      setExplainData(res.data);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not run EXPLAIN query.'));
    } finally {
      setExplainLoading(false);
    }
  };

  useEffect(() => {
    runExplain('S');
    axiosClient
      .get('/dashboard/views')
      .then((res) => setViewsData(res.data))
      .catch((err) =>
        setError(getFriendlyErrorMessage(err, 'Could not load SQL views.'))
      );
  }, []);

  const currentRows = viewsData?.[activeView] || [];
  const columns = currentRows.length > 0 ? Object.keys(currentRows[0]) : [];

  return (
    <Layout
      title="DBMS Lab & Views"
      subtitle="Live MySQL EXPLAIN (Before vs After Index) and SQL Views inspector"
    >
      <div className="space-y-4">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm"
          >
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Section 1: EXPLAIN Before vs After Index */}
        <section className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Gauge className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Index Proof with MySQL EXPLAIN
                </h2>
                <p className="text-xs text-slate-500">
                  Compares <span className="font-mono">IGNORE INDEX</span> (full scan) vs{' '}
                  <span className="font-mono">idx_contact_user_name (user_id, name)</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="explain-letter" className="text-xs font-semibold text-slate-600">
                Prefix Letter:
              </label>
              <input
                id="explain-letter"
                type="text"
                maxLength={1}
                value={letter}
                onChange={(e) => setLetter(e.target.value.toUpperCase())}
                className="w-11 px-2 py-1 text-center font-mono text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={() => runExplain(letter)}
                disabled={explainLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{explainLoading ? 'Running...' : 'Run EXPLAIN'}</span>
              </button>
            </div>
          </div>

          {explainData && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              <ExplainCard
                title="Before Index (IGNORE INDEX)"
                badge="Full Table Scan"
                badgeTone="rose"
                rows={explainData.withoutIndex}
              />
              <ExplainCard
                title="After Index (idx_contact_user_name)"
                badge={`Using Index · ${explainData.matchedCount} matches`}
                badgeTone="emerald"
                rows={explainData.withIndex}
              />
            </div>
          )}
        </section>

        {/* Section 2: SQL Views Explorer */}
        <section className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Eye className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  SQL Views Explorer
                </h2>
                <p className="text-xs text-slate-500">
                  Live queries against the 4 database views scoped to your account
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="SQL views">
              {VIEW_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={activeView === tab.key}
                  onClick={() => setActiveView(tab.key)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    activeView === tab.key
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-auto max-h-80 border border-slate-200 rounded-lg thin-scrollbar">
            {currentRows.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                No rows returned by <span className="font-mono">{activeView}</span> for your
                account.
              </div>
            ) : (
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-600 sticky top-0">
                  <tr>
                    {columns.map((col) => (
                      <th key={col} className="px-3 py-2 text-left font-mono font-semibold">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      {columns.map((col) => (
                        <td key={col} className="px-3 py-2 text-slate-700 whitespace-nowrap">
                          {row[col] === null ? (
                            <span className="text-slate-400 italic">NULL</span>
                          ) : (
                            String(row[col])
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </Layout>
  );
}

function ExplainCard({ title, badge, badgeTone, rows }) {
  const row = rows?.[0] || {};
  const toneClass =
    badgeTone === 'emerald'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : 'bg-rose-50 text-rose-700 border-rose-200';

  return (
    <div className="border border-slate-200 rounded-xl p-3.5 space-y-2.5 bg-slate-50/50">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${toneClass}`}>
          {badge}
        </span>
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
        <ExplainStat label="type" value={row.type} />
        <ExplainStat label="key" value={row.key || 'NULL'} highlight={Boolean(row.key)} />
        <ExplainStat label="rows examined" value={row.rows} />
        <ExplainStat label="filtered %" value={row.filtered} />
        <ExplainStat label="possible_keys" value={row.possible_keys || 'NULL'} span />
        <ExplainStat label="Extra" value={row.Extra || '—'} span />
      </dl>
    </div>
  );
}

function ExplainStat({ label, value, highlight, span }) {
  return (
    <div
      className={`bg-white border border-slate-200 rounded-lg p-2 ${
        span ? 'col-span-2 sm:col-span-3' : ''
      }`}
    >
      <dt className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
        {label}
      </dt>
      <dd
        className={`mt-0.5 font-mono text-xs truncate ${
          highlight ? 'text-emerald-700 font-bold' : 'text-slate-800'
        }`}
        title={String(value)}
      >
        {String(value ?? 'NULL')}
      </dd>
    </div>
  );
}

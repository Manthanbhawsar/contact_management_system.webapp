import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, CalendarPlus, MailX, Tags, Award, ArrowRight } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import Layout from '../components/Layout';
import { getFriendlyErrorMessage } from '../utils/formatError';

function formatMonthLabel(monthYear) {
  const [year, month] = String(monthYear).split('-');
  if (!year || !month) return monthYear;
  const date = new Date(Number(year), Number(month) - 1, 1);
  if (Number.isNaN(date.getTime())) return monthYear;
  return date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
}

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    axiosClient
      .get('/dashboard')
      .then((res) => setData(res.data))
      .catch((err) =>
        setError(getFriendlyErrorMessage(err, 'Could not load dashboard metrics.'))
      )
      .finally(() => setLoading(false));
  }, []);

  const maxCategoryCount = Math.max(
    1,
    ...(data?.byCategory || []).map((c) => c.total_contacts)
  );
  const maxMonthCount = Math.max(
    1,
    ...(data?.byMonth || []).map((m) => m.contacts_added)
  );

  return (
    <Layout
      title="Dashboard"
      subtitle="Overview of your contacts, categories, and recent growth"
      actions={
        <Link
          to="/contacts"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <span>View Contacts</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      }
    >
      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading your dashboard...
        </div>
      ) : error ? (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-xl text-sm"
        >
          {error}
        </div>
      ) : (
        <div className="space-y-4">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <KpiCard
              label="Total Contacts"
              value={data.summary.total_contacts}
              icon={Users}
            />
            <KpiCard
              label="Added Last 7 Days"
              value={data.summary.added_last_7_days}
              icon={CalendarPlus}
            />
            <KpiCard
              label="Missing Email"
              value={data.summary.without_email}
              icon={MailX}
            />
            <KpiCard
              label="Categories Used"
              value={data.summary.categories_used}
              icon={Tags}
            />
          </div>

          {/* Top Category Banner */}
          {data.topCategory && (
            <div className="bg-indigo-600 text-white rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Award className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-indigo-100 font-semibold">
                    Most Used Category
                  </div>
                  <div className="text-lg font-bold">
                    {data.topCategory.category_name} — {data.topCategory.top_category_count}{' '}
                    contacts
                  </div>
                </div>
              </div>
              <Link
                to="/dbms-lab"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/15 hover:bg-white/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Open DBMS Lab & Views
              </Link>
            </div>
          )}

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
              <div className="mb-3.5">
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Contacts by Category
                </h2>
                <p className="text-xs text-slate-500">
                  Distribution across your assigned categories
                </p>
              </div>

              {data.byCategory.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No contacts yet.</p>
              ) : (
                <div className="space-y-3">
                  {data.byCategory.map((item) => {
                    const pct = Math.round((item.total_contacts / maxCategoryCount) * 100);
                    return (
                      <div key={item.category_name} className="space-y-1">
                        <div className="flex justify-between text-xs font-medium">
                          <span className="text-slate-700">{item.category_name}</span>
                          <span className="font-bold text-slate-900">{item.total_contacts}</span>
                        </div>
                        <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
              <div className="mb-3.5">
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Contacts Added Over Time
                </h2>
                <p className="text-xs text-slate-500">Monthly contact additions</p>
              </div>

              {data.byMonth.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  No monthly activity yet.
                </p>
              ) : (
                <div className="pt-2">
                  <div className="h-48 flex items-end gap-2 sm:gap-3 border-b border-slate-200 pb-2 px-1">
                    {data.byMonth.map((m) => {
                      const heightPct = Math.max(
                        12,
                        Math.round((m.contacts_added / maxMonthCount) * 100)
                      );
                      return (
                        <div
                          key={m.month_year}
                          className="flex-1 flex flex-col items-center justify-end h-full group"
                        >
                          <span className="text-xs font-bold text-indigo-700 mb-1">
                            {m.contacts_added}
                          </span>
                          <div
                            className="w-full max-w-[40px] bg-indigo-600 group-hover:bg-indigo-700 rounded-t-md transition-all duration-300"
                            style={{ height: `${heightPct}%` }}
                            title={`${m.month_year}: ${m.contacts_added} contacts`}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex gap-2 sm:gap-3 pt-2 px-1">
                    {data.byMonth.map((m) => (
                      <div
                        key={m.month_year}
                        className="flex-1 text-center text-[11px] font-medium text-slate-500"
                      >
                        {formatMonthLabel(m.month_year)}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

function KpiCard({ label, value, icon: Icon }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm flex items-center justify-between">
      <div>
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="text-2xl font-bold text-slate-900 mt-0.5">{value}</p>
      </div>
      <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
    </div>
  );
}

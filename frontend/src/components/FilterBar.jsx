import { useState } from 'react';
import { Search, SlidersHorizontal, RotateCcw, X, ChevronDown, ChevronUp } from 'lucide-react';

const QUICK_DOMAINS = ['gmail.com', 'yahoo.com', 'outlook.com', 'lnct.ac.in'];

const DATE_RANGE_LABELS = {
  today: 'Today',
  week: 'Last 7 days',
  month: 'Last 30 days',
  custom: 'Custom dates',
};

const MISSING_LABELS = {
  email: 'Missing email',
  address: 'Missing address',
  notes: 'Missing notes',
};

export default function FilterBar({
  filters,
  categories,
  onChange,
  onReset,
}) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const update = (patch) => onChange({ ...filters, ...patch, page: 1 });

  const advancedActiveCount = [
    filters.mode === 'fulltext',
    Boolean(filters.emailDomain.trim()),
    Boolean(filters.missing),
    Boolean(filters.dateRange),
    filters.dateField === 'updated',
  ].filter(Boolean).length;

  const activeChips = [];
  if (filters.keyword.trim()) {
    activeChips.push({
      key: 'keyword',
      label: `Search: "${filters.keyword.trim()}"`,
      clear: () => update({ keyword: '' }),
    });
  }
  if (filters.categoryId) {
    const cat = categories.find((c) => String(c.category_id) === String(filters.categoryId));
    activeChips.push({
      key: 'categoryId',
      label: `Category: ${cat?.category_name || filters.categoryId}`,
      clear: () => update({ categoryId: '' }),
    });
  }
  if (filters.letter) {
    activeChips.push({
      key: 'letter',
      label: `Starts with: ${filters.letter}`,
      clear: () => update({ letter: '' }),
    });
  }
  if (filters.mode === 'fulltext') {
    activeChips.push({
      key: 'mode',
      label: 'Full-Text Match',
      clear: () => update({ mode: 'like' }),
    });
  }
  if (filters.emailDomain.trim()) {
    activeChips.push({
      key: 'emailDomain',
      label: `Domain: @${filters.emailDomain.trim().replace(/^@/, '')}`,
      clear: () => update({ emailDomain: '' }),
    });
  }
  if (filters.missing) {
    activeChips.push({
      key: 'missing',
      label: MISSING_LABELS[filters.missing] || filters.missing,
      clear: () => update({ missing: '' }),
    });
  }
  if (filters.dateRange) {
    const fieldLabel = filters.dateField === 'updated' ? 'Updated' : 'Added';
    const rangeLabel =
      filters.dateRange === 'custom'
        ? `${filters.from || '...'} to ${filters.to || '...'}`
        : DATE_RANGE_LABELS[filters.dateRange];
    activeChips.push({
      key: 'dateRange',
      label: `${fieldLabel}: ${rangeLabel}`,
      clear: () => update({ dateRange: '', from: '', to: '', dateField: 'created' }),
    });
  }

  const hasAnyFilter = activeChips.length > 0 || filters.sort !== 'name_asc';

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-2.5 sm:p-3 space-y-2.5 shadow-sm">
      {/* Compact Primary Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <label htmlFor="contact-search" className="sr-only">
            Search contacts
          </label>
          <Search
            className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="contact-search"
            type="search"
            value={filters.keyword}
            onChange={(e) => update({ keyword: e.target.value })}
            placeholder={
              filters.mode === 'fulltext'
                ? 'Smart keyword search across name, address & notes...'
                : 'Search by name, phone, email, or address...'
            }
            className="w-full pl-9 pr-8 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
          {filters.keyword && (
            <button
              type="button"
              onClick={() => update({ keyword: '' })}
              aria-label="Clear search text"
              title="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <div className="sm:w-44">
            <label htmlFor="filter-category" className="sr-only">
              Filter by category
            </label>
            <select
              id="filter-category"
              value={filters.categoryId}
              onChange={(e) => update({ categoryId: e.target.value })}
              className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.category_id} value={cat.category_id}>
                  {cat.category_name} ({cat.contact_count})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:w-40">
            <label htmlFor="filter-sort" className="sr-only">
              Sort contacts
            </label>
            <select
              id="filter-sort"
              value={filters.sort}
              onChange={(e) => update({ sort: e.target.value })}
              className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="name_asc">Sort: Name (A–Z)</option>
              <option value="name_desc">Sort: Name (Z–A)</option>
              <option value="newest">Sort: Newest Added</option>
              <option value="oldest">Sort: Oldest Added</option>
              <option value="updated">Sort: Recently Updated</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            aria-expanded={showAdvanced}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              showAdvanced || advancedActiveCount > 0
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>More Filters</span>
            {advancedActiveCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-indigo-600 text-white">
                {advancedActiveCount}
              </span>
            )}
            {showAdvanced ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          {hasAnyFilter && (
            <button
              type="button"
              onClick={onReset}
              title="Reset all filters and sorting"
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs sm:text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Secondary Filters */}
      {showAdvanced && (
        <div className="pt-2.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
          <div>
            <label
              htmlFor="filter-mode"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Search Matching
            </label>
            <select
              id="filter-mode"
              value={filters.mode}
              onChange={(e) => update({ mode: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="like">Standard Match (Partial)</option>
              <option value="fulltext">Smart Keyword (Full-Text)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-domain"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Email Domain
            </label>
            <input
              id="filter-domain"
              type="text"
              value={filters.emailDomain}
              onChange={(e) => update({ emailDomain: e.target.value })}
              placeholder="e.g. gmail.com"
              list="domain-suggestions"
              className="w-full px-2.5 py-1.5 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <datalist id="domain-suggestions">
              {QUICK_DOMAINS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </div>

          <div>
            <label
              htmlFor="filter-missing"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Missing Details
            </label>
            <select
              id="filter-missing"
              value={filters.missing}
              onChange={(e) => update({ missing: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Contacts</option>
              <option value="email">Missing Email</option>
              <option value="address">Missing Address</option>
              <option value="notes">Missing Notes</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-date-field"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Filter Date By
            </label>
            <select
              id="filter-date-field"
              value={filters.dateField}
              onChange={(e) => update({ dateField: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="created">Date Added</option>
              <option value="updated">Date Updated</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-date-range"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Time Period
            </label>
            <select
              id="filter-date-range"
              value={filters.dateRange}
              onChange={(e) =>
                update({
                  dateRange: e.target.value,
                  from: e.target.value === 'custom' ? filters.from : '',
                  to: e.target.value === 'custom' ? filters.to : '',
                })
              }
              className="w-full px-2.5 py-1.5 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Time</option>
              <option value="today">Today</option>
              <option value="week">Last 7 Days</option>
              <option value="month">Last 30 Days</option>
              <option value="custom">Custom Date Range</option>
            </select>
          </div>

          {filters.dateRange === 'custom' && (
            <div className="sm:col-span-2 lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <div>
                <label
                  htmlFor="filter-from-date"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  From Date
                </label>
                <input
                  id="filter-from-date"
                  type="date"
                  value={filters.from}
                  onChange={(e) => update({ from: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="filter-to-date"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  To Date
                </label>
                <input
                  id="filter-to-date"
                  type="date"
                  value={filters.to}
                  onChange={(e) => update({ to: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Active Filter Chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
          <span className="text-[11px] font-semibold text-slate-500 mr-1">Active:</span>
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.clear}
              title={`Remove filter: ${chip.label}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <span>{chip.label}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

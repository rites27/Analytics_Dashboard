import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  TrendingUp,
  Users,
  Lightbulb,
  X,
  Activity,
  FileSpreadsheet,
} from 'lucide-react'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/sales-analytics', label: 'Sales Analytics', icon: TrendingUp },
  { to: '/customer-analytics', label: 'Customer Analytics', icon: Users },
  { to: '/insights', label: 'Insights', icon: Lightbulb },
]

export default function Sidebar({ isOpen, onClose, activeDataset }) {
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col bg-slate-950 text-slate-300 transition-transform duration-200 ease-out print:hidden lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500 text-white shadow-sm ring-1 ring-indigo-400/30">
              <Activity className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="block text-sm font-semibold tracking-tight text-white">
                InsightHub
              </span>
              <span className="block text-[11px] font-medium tracking-wide text-indigo-400">
                Analytics Suite
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Main navigation">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Analytics
          </p>
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-500/15 text-white ring-1 ring-indigo-500/30'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-indigo-400' : 'text-slate-500'
                    }`}
                  />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Active dataset badge */}
        {activeDataset?.summary && (
          <div className="mx-3 mb-3 rounded-lg border border-slate-800 bg-slate-900/80 p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span className="truncate">{activeDataset.summary.filename}</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
              {activeDataset.summary.active_orders.toLocaleString()} active orders
            </p>
          </div>
        )}

        {/* Footer */}
        <div className="border-t border-slate-800/80 px-5 py-3.5">
          <p className="text-xs font-medium text-slate-400">
            InsightHub
          </p>
          <p className="text-[11px] text-slate-500">Analytics Suite · v0.1.0</p>
        </div>
      </aside>
    </>
  )
}

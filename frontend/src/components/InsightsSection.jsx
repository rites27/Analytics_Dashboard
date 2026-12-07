import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'

const TYPE_STYLES = {
  positive: {
    container: 'border-emerald-200 bg-emerald-50/50',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
    badge: 'bg-emerald-100 text-emerald-700',
  },
  warning: {
    container: 'border-amber-200 bg-amber-50/50',
    icon: AlertTriangle,
    iconColor: 'text-amber-600',
    badge: 'bg-amber-100 text-amber-800',
  },
  info: {
    container: 'border-slate-200 bg-white',
    icon: Info,
    iconColor: 'text-indigo-600',
    badge: 'bg-slate-100 text-slate-700',
  },
}

export default function InsightsSection({ insights = [] }) {
  if (insights.length === 0) return null

  return (
    <section aria-label="Business insights" className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">
          Business Insights
        </h3>
        <p className="text-xs text-slate-500">
          Rule-based insights computed directly from your active dataset
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {insights.map((item) => {
          const style = TYPE_STYLES[item.type] || TYPE_STYLES.info
          const Icon = style.icon
          return (
            <div
              key={item.id}
              className={`rounded-xl border p-5 shadow-xs ${style.container}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Icon className={`h-4 w-4 shrink-0 ${style.iconColor}`} />
                  <h4 className="text-sm font-semibold text-slate-900">
                    {item.title}
                  </h4>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${style.badge}`}
                >
                  {item.type}
                </span>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                {item.description}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}

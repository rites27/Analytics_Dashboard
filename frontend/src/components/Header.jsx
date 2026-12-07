import { Menu, RefreshCw } from 'lucide-react'

export default function Header({
  title,
  onOpenSidebar,
  health,
  healthLoading,
  healthError,
  onRefreshHealth,
}) {
  const isConnected = health?.status === 'ok' && !healthError

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs print:hidden sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
          {title}
        </h1>
      </div>

    </header>
  )
}

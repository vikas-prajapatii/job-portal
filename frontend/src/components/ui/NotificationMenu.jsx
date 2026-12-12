import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useSelector } from "react-redux"
import { Bell, CheckCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

function getStorageKey(userId) {
  return `noirhire-read-notifications-${userId || "anon"}`
}

function loadReadKeys(userId) {
  try {
    const raw = localStorage.getItem(getStorageKey(userId))
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function formatRelativeTime(iso) {
  if (!iso) return ""
  const ts = new Date(iso).getTime()
  if (Number.isNaN(ts)) return ""
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000))
  if (mins < 1) return "Just now"
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 30) return `${days}d ago`
  return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

export default function NotificationMenu({
  notifications = [],
  badgeClassName = "bg-brand hover:bg-brand text-white",
  viewAllHref,
  viewAllLabel = "View all",
  emptyText = "You're all caught up. No new notifications.",
}) {
  const navigate = useNavigate()
  const { user } = useSelector((s) => s.auth)
  const [readKeys, setReadKeys] = useState(() => loadReadKeys(user?.id))

  const readSet = useMemo(() => new Set(readKeys), [readKeys])

  const persistRead = (nextKeys) => {
    setReadKeys(nextKeys)
    try {
      localStorage.setItem(getStorageKey(user?.id), JSON.stringify(nextKeys.slice(-100)))
    } catch {
      // Ignore storage access errors
    }
  }

  const unreadCount = notifications.filter((n) => !readSet.has(n.key)).length

  const markRead = (key) => {
    if (!key || readSet.has(key)) return
    persistRead([...readKeys, key])
  }

  const markAllRead = () => {
    const merged = Array.from(new Set([...readKeys, ...notifications.map((n) => n.key)]))
    persistRead(merged)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Notifications"
          className="relative h-9 w-9 text-slate-600 hover:text-slate-900"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <Badge
              className={`absolute -right-0.5 -top-0.5 h-4.5 min-w-4.5 px-1 rounded-full p-0 text-[10px] flex items-center justify-center border-2 border-white ${badgeClassName}`}
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[calc(100vw-1.5rem)] sm:w-80">
        <DropdownMenuLabel className="flex items-center justify-between py-2.5">
          <span className="font-semibold">Notifications</span>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark read
              </button>
            )}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {notifications.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <Bell className="h-7 w-7 mx-auto mb-2 text-slate-300" />
            <p className="text-xs text-slate-500">{emptyText}</p>
          </div>
        ) : (
          <div className="max-h-72 overflow-y-auto divide-y divide-border/50">
            {notifications.map((n) => {
              const Icon = n.icon
              const isUnread = !readSet.has(n.key)
              return (
                <div
                  key={n.key}
                  onClick={() => {
                    markRead(n.key)
                    if (n.href) navigate(n.href)
                  }}
                  className={`flex items-start gap-3 px-3 py-3 hover:bg-slate-50 cursor-pointer transition-colors ${
                    isUnread ? "bg-blue-50/40" : ""
                  }`}
                >
                  {Icon && (
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        n.iconBg || "bg-blue-50"
                      }`}
                    >
                      <Icon className={`h-3.5 w-3.5 ${n.iconColor || "text-brand"}`} />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 leading-tight truncate">
                        {n.title}
                      </p>
                      {isUnread && <span className="h-2 w-2 rounded-full bg-brand shrink-0" />}
                    </div>
                    {n.desc && <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{n.desc}</p>}
                    {n.time && <p className="text-[11px] text-slate-400 mt-1">{n.time}</p>}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {viewAllHref && notifications.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <div className="p-2">
              <Button
                variant="ghost"
                className="w-full text-xs h-8 text-slate-500 hover:text-slate-900"
                onClick={() => navigate(viewAllHref)}
              >
                {viewAllLabel}
              </Button>
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

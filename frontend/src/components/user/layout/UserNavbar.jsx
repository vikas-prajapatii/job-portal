import { useMemo, useState } from "react"
import { Link, useNavigate, useLocation } from "react-router-dom"
import { useDispatch, useSelector } from "react-redux"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import ThemeToggle from "@/components/ui/ThemeToggle"
import NotificationMenu, { formatRelativeTime } from "@/components/ui/NotificationMenu"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Search, User, Briefcase, FileText, Sparkles, Settings,
  LogOut, ScrollText, Bookmark, Target, Menu, X, CheckCircle2,
} from "lucide-react"
import { logout } from "@/store/user/userAuth"

const STATUS_NOTIF_LABEL = {
  REVIEWING: { title: "Application under review", color: "text-blue-600", bg: "bg-blue-50" },
  SHORTLISTED: { title: "Application shortlisted", color: "text-emerald-600", bg: "bg-emerald-50" },
  INTERVIEW_SCHEDULED: { title: "Interview scheduled", color: "text-violet-600", bg: "bg-violet-50" },
  HIRED: { title: "Offer / Hired update", color: "text-emerald-600", bg: "bg-emerald-50" },
  REJECTED: { title: "Application status updated", color: "text-slate-600", bg: "bg-slate-100" },
}

export default function UserNavbar() {
  const navigate = useNavigate()
  const location = useLocation()
  const dispatch = useDispatch()
  const { user } = useSelector((state) => state.auth)
  const { savedJobs } = useSelector((state) => state.savedJob)
  const { myApplications } = useSelector((state) => state.application)
  const { jobs } = useSelector((state) => state.job)

  const notifications = useMemo(() => {
    const jobTitleById = new Map((jobs || []).map((j) => [j.id, j.title]))
    return (myApplications || [])
      .filter((app) => app.status && app.status !== "WITHDRAWN")
      .flatMap((app) => {
        const jobLabel = jobTitleById.get(app.jobId) || `Application #${app.id}`
        const meta = STATUS_NOTIF_LABEL[app.status]
        if (meta) {
          return [{
            key: `cand-status-${app.id}-${app.status}`,
            title: meta.title,
            desc: jobLabel,
            time: formatRelativeTime(app.updatedAt || app.appliedAt),
            href: "/applications",
            icon: CheckCircle2,
            iconColor: meta.color,
            iconBg: meta.bg,
          }]
        }
        if (app.aiShortlistStatus === "AUTO_SHORTLISTED" || app.aiShortlistStatus === "REVIEW_RECOMMENDED") {
          return [{
            key: `cand-ai-${app.id}-${app.aiShortlistStatus}`,
            title: "AI screening completed",
            desc: `${jobLabel}${app.aiScore != null ? ` (Score: ${app.aiScore}/100)` : ""}`,
            time: formatRelativeTime(app.updatedAt || app.appliedAt),
            href: "/applications",
            icon: Sparkles,
            iconColor: "text-brand",
            iconBg: "bg-blue-50",
          }]
        }
        return []
      })
      .slice(0, 10)
  }, [myApplications, jobs])

  const [searchQuery, setSearchQuery] = useState("")
  const [searchLocation, setSearchLocation] = useState("")
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)

  const handleSearch = (e) => {
    e.preventDefault()
    setMobileSearchOpen(false)
    navigate(`/jobs?q=${encodeURIComponent(searchQuery)}&location=${encodeURIComponent(searchLocation)}`)
  }

  const handleLogout = () => {
    setMobileMenuOpen(false)
    dispatch(logout())
    navigate("/login")
  }

  const isActive = (path) =>
    location.pathname === path || (path !== "/" && location.pathname.startsWith(`${path}/`))

  const quickNavLinks = [
    { to: "/jobs", label: "Jobs", icon: Briefcase },
    { to: "/ai-tools", label: "AI Tools", icon: Sparkles },
    { to: "/ai-match", label: "AI Match", icon: Target },
    { to: "/resumes", label: "Resumes", icon: ScrollText },
    { to: "/applications", label: "Applied", icon: FileText },
    { to: "/saved-jobs", label: "Saved", icon: Bookmark, count: savedJobs.length },
  ]

  return (
    <nav className="sticky top-0 z-50 border-b border-border bg-white/95 backdrop-blur supports-backdrop-filter:bg-white/80">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-2">
          {/* Left: Mobile Menu Button + Logo */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden h-9 w-9 shrink-0"
              aria-label="Toggle navigation menu"
              onClick={() => {
                setMobileMenuOpen((v) => !v)
                setMobileSearchOpen(false)
              }}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>

            <Link to="/jobs" className="flex items-center gap-2 shrink-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand">
                <Briefcase className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              </div>
              <span className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                NOIRHIRE
              </span>
            </Link>
          </div>

          {/* Desktop Search Bar */}
          <form onSubmit={handleSearch} className="hidden md:flex items-center gap-2 flex-1 max-w-xl lg:max-w-2xl mx-4 lg:mx-8">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Job title or keyword"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="relative w-40 lg:w-48">
              <Input
                placeholder="Location"
                value={searchLocation}
                onChange={(e) => setSearchLocation(e.target.value)}
              />
            </div>
            <Button className="bg-brand hover:bg-brand/90 text-white" type="submit">Search</Button>
          </form>

          {/* Right Navigation & Actions */}
          <div className="flex items-center gap-1 sm:gap-3 lg:gap-5 shrink-0">
            <Link
              to="/jobs"
              className={`hidden lg:block text-sm font-medium transition-colors ${
                isActive("/jobs") ? "text-brand font-semibold" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Jobs
            </Link>

            <Link
              to="/ai-tools"
              className={`hidden lg:flex items-center gap-1 text-sm font-medium transition-colors ${
                isActive("/ai-tools") ? "text-brand font-semibold" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Sparkles className="h-4 w-4" />
              AI Tools
            </Link>

            <Link
              to="/ai-match"
              className={`hidden lg:flex items-center gap-1 text-sm font-medium transition-colors ${
                isActive("/ai-match") ? "text-brand font-semibold" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Target className="h-4 w-4" />
              AI Match
            </Link>

            {/* Mobile Search Toggle */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="md:hidden h-9 w-9"
              aria-label="Toggle job search"
              onClick={() => {
                setMobileSearchOpen((v) => !v)
                setMobileMenuOpen(false)
              }}
            >
              <Search className="h-4.5 w-4.5" />
            </Button>

            {/* One-Click Dark / Light Theme Toggle */}
            <ThemeToggle className="h-9 w-9 rounded-full" />

            {/* Real Event Notifications */}
            <NotificationMenu
              notifications={notifications}
              viewAllHref="/applications"
              viewAllLabel="View my applications"
              emptyText="No application updates yet."
            />

            {/* User Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full h-9 w-9">
                  <div className="h-8 w-8 rounded-full bg-brand flex items-center justify-center">
                    <User className="h-4 w-4 text-white" />
                  </div>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium truncate">{user?.fullName || user?.name || "User"}</p>
                    <p className="text-xs text-slate-500 truncate">{user?.email || "user@example.com"}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate("/profile")}>
                  <User className="mr-2 h-4 w-4" />
                  Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/applications")}>
                  <FileText className="mr-2 h-4 w-4" />
                  My Applications
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/saved-jobs")}>
                  <Bookmark className="mr-2 h-4 w-4" />
                  Saved Jobs
                  {savedJobs.length > 0 && (
                    <span className="ml-auto inline-flex items-center justify-center h-4 min-w-4 px-1 rounded-full bg-brand text-white text-[10px] font-bold">
                      {savedJobs.length}
                    </span>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/resumes")}>
                  <ScrollText className="mr-2 h-4 w-4" />
                  My Resumes
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/settings")}>
                  <Settings className="mr-2 h-4 w-4" />
                  Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-red-600">
                  <LogOut className="mr-2 h-4 w-4" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Mobile / Tablet Quick-Access Navigation Bar (always visible below lg) */}
        <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-2.5 pt-1 border-t border-border/60">
          {quickNavLinks.map(({ to, label, icon: Icon, count }) => {
            const active = isActive(to)
            return (
              <Link
                key={to}
                to={to}
                onClick={() => setMobileMenuOpen(false)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors shrink-0 ${
                  active
                    ? "bg-brand text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
                {count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      active ? "bg-white/20 text-white" : "bg-brand text-white"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </Link>
            )
          })}
        </div>

        {/* Collapsible Mobile Search */}
        {mobileSearchOpen && (
          <form onSubmit={handleSearch} className="md:hidden pb-3 pt-2 border-t border-border/60 space-y-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Job title or keyword"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Location"
                value={searchLocation}
                onChange={(e) => setSearchLocation(e.target.value)}
                className="flex-1"
              />
              <Button type="submit" className="bg-brand text-white">Search</Button>
            </div>
          </form>
        )}

        {/* Full Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-border py-3 space-y-1">
            {[
              { to: "/jobs", label: "Browse Jobs", icon: Briefcase },
              { to: "/ai-tools", label: "AI Tools", icon: Sparkles },
              { to: "/ai-match", label: "AI Match", icon: Target },
              { to: "/resumes", label: "My Resumes", icon: ScrollText },
              { to: "/applications", label: "My Applications", icon: FileText },
              { to: "/saved-jobs", label: "Saved Jobs", icon: Bookmark, badge: savedJobs.length },
              { to: "/profile", label: "Profile", icon: User },
              { to: "/settings", label: "Settings", icon: Settings },
            ].map(({ to, label, icon: Icon, badge }) => {
              const active = isActive(to)
              return (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-brand text-white"
                      : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    {label}
                  </span>
                  {badge > 0 && (
                    <Badge className="bg-brand text-white text-xs">{badge}</Badge>
                  )}
                </Link>
              )
            })}
            <div className="pt-2 mt-2 border-t border-border flex items-center justify-between px-1">
              <ThemeToggle showLabel variant="outline" />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                <LogOut className="h-4 w-4 mr-1.5" />
                Logout
              </Button>
            </div>
          </div>
        )}
      </div>
    </nav>
  )
}

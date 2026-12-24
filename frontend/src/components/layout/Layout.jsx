import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Calendar as CalendarIcon, BookOpen, CheckSquare, RefreshCw, User, Sun, Moon, LogOut, HelpCircle, Timer } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import OnboardingModal, { useOnboarding } from '../ui/OnboardingModal';
import NotificationPanel from '../ui/NotificationPanel';

const navItems = [
  { name: 'Dashboard',      path: '/dashboard',       icon: LayoutDashboard },
  { name: 'Calendar',       path: '/calendar',        icon: CalendarIcon },
  { name: 'Courses',        path: '/courses',         icon: BookOpen },
  { name: 'Tasks',          path: '/tasks',           icon: CheckSquare },
  { name: 'Study Sessions', path: '/study-sessions',  icon: Timer },
  { name: 'Sync GCR',       path: '/sync-gcr',        icon: RefreshCw },
];

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isDark, setIsDark } = useTheme();
  const { user, logout } = useAuth();
  const { open: tourOpen, dismiss: dismissTour, reopen: reopenTour } = useOnboarding();

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      {/* Sidebar */}
      <aside className="w-64 flex-col border-r bg-card shadow-sm hidden md:flex">
        <div className="h-16 flex items-center px-6 border-b">
          <div className="flex items-center text-xl font-bold tracking-tight text-foreground">
            <BookOpen className="mr-2 h-6 w-6 text-primary drop-shadow-md" />
            <span className="drop-shadow-md">Raagra Tracker</span>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-md transition-colors ${isActive
                  ? 'bg-primary text-primary-foreground font-medium'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>
        {/* User + Logout at bottom of sidebar */}
        <div className="border-t px-4 py-3 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">{user?.name}</p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="h-8 w-8 flex items-center justify-center rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
            title="Log out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="h-16 flex items-center justify-between px-6 border-b bg-card shadow-sm z-10">
          <div className="flex items-center gap-2 md:hidden text-foreground">
            <BookOpen className="h-5 w-5 text-primary drop-shadow-md" />
            <h1 className="text-lg font-bold tracking-tight drop-shadow-md">Raagra Tracker</h1>
          </div>
          <div className="hidden md:block" />
          <div className="flex items-center gap-3">
            {/* Theme toggle — pill on desktop */}
            <button
              onClick={() => setIsDark(!isDark)}
              className={`hidden md:inline-flex relative h-8 w-14 items-center rounded-full transition-colors ${isDark ? 'bg-primary' : 'bg-muted'}`}
              aria-label="Toggle theme"
            >
              <span className={`absolute flex h-6 w-6 items-center justify-center rounded-full bg-background shadow-md transition-transform duration-300 ${isDark ? 'translate-x-7' : 'translate-x-1'}`}>
                {isDark ? <Moon className="w-3.5 h-3.5 text-primary" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
              </span>
            </button>
            {/* Mobile icon */}
            <button onClick={() => setIsDark(!isDark)} className="md:hidden h-9 w-9 flex items-center justify-center rounded-full bg-secondary hover:bg-secondary/80 transition-colors">
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {/* Notification bell */}
            <NotificationPanel />
            {/* Tour / Help button */}
            <button
              id="layout-tour-btn"
              onClick={reopenTour}
              className="h-9 w-9 flex items-center justify-center rounded-full bg-secondary hover:bg-primary/20 hover:text-primary transition-colors"
              title="Feature tour"
            >
              <HelpCircle className="w-5 h-5 text-secondary-foreground" />
            </button>
            <Link to="/profile" className="h-9 w-9 flex items-center justify-center rounded-full bg-secondary hover:bg-secondary/80 transition-colors" title="Profile">
              <User className="w-5 h-5 text-secondary-foreground" />
            </Link>
            {/* Mobile logout */}
            <button onClick={handleLogout} className="md:hidden h-9 w-9 flex items-center justify-center rounded-full bg-secondary hover:bg-destructive/20 transition-colors" title="Log out">
              <LogOut className="w-4 h-4 text-secondary-foreground" />
            </button>
          </div>
        </header>

        {/* Mobile navigation — the sidebar is hidden below md */}
        <nav className="md:hidden flex overflow-x-auto gap-1 px-2 py-2 border-b bg-card shrink-0" aria-label="Main">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              aria-current={location.pathname === item.path ? 'page' : undefined}
              className={`whitespace-nowrap px-3 py-1.5 rounded-md text-sm ${location.pathname === item.path
                ? 'bg-primary text-primary-foreground font-medium'
                : 'text-muted-foreground'
              }`}
            >
              {item.name}
            </Link>
          ))}
        </nav>

        <main className="flex-1 overflow-y-auto p-6 bg-muted/20">
          <Outlet />
        </main>
      </div>

      {/* Onboarding tour modal */}
      <OnboardingModal open={tourOpen} onDismiss={dismissTour} />
    </div>
  );
}

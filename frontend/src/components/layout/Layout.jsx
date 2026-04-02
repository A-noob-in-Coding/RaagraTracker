import { Link, Outlet, useLocation } from 'react-router-dom';
import { LayoutDashboard, Calendar as CalendarIcon, BookOpen, CheckSquare, RefreshCw, User, Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const navItems = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Calendar', path: '/calendar', icon: CalendarIcon },
  { name: 'Courses', path: '/courses', icon: BookOpen },
  { name: 'Tasks', path: '/tasks', icon: CheckSquare },
  { name: 'Sync GCR', path: '/sync-gcr', icon: RefreshCw },
];

export default function Layout() {
  const location = useLocation();
  const { isDark, setIsDark } = useTheme();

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
        <nav className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path || (location.pathname === '/' && item.path === '/dashboard');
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
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <header className="h-16 flex items-center justify-between px-6 border-b bg-card shadow-sm z-10">
          <div className="flex items-center gap-2 md:hidden text-foreground">
            <BookOpen className="h-5 w-5 text-primary drop-shadow-md" />
            <h1 className="text-lg font-bold tracking-tight drop-shadow-md">Raagra Tracker</h1>
          </div>
          <div className="hidden md:block"></div>
          <div className="flex items-center gap-3">
            {/* Desktop: slider-style pill toggle */}
            <button
              onClick={() => setIsDark(!isDark)}
              className={`hidden md:inline-flex relative h-8 w-14 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${isDark ? 'bg-primary' : 'bg-muted'}`}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              <span className={`absolute flex h-6 w-6 items-center justify-center rounded-full bg-background shadow-md transition-transform duration-300 ${isDark ? 'translate-x-7' : 'translate-x-1'}`}>
                {isDark ? <Moon className="w-3.5 h-3.5 text-primary" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
              </span>
            </button>
            {/* Mobile: simple icon button */}
            <button
              onClick={() => setIsDark(!isDark)}
              className="md:hidden h-9 w-9 flex items-center justify-center rounded-full bg-secondary hover:bg-secondary/80 transition-colors"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? <Sun className="w-4 h-4 text-secondary-foreground" /> : <Moon className="w-4 h-4 text-secondary-foreground" />}
            </button>
            <Link
              to="/profile"
              className="h-9 w-9 flex items-center justify-center rounded-full bg-secondary hover:bg-secondary/80 transition-colors"
              title="Profile"
            >
              <User className="w-5 h-5 text-secondary-foreground" />
            </Link>
          </div>
        </header>

        {/* Main View Area */}
        <main className="flex-1 overflow-y-auto p-6 bg-muted/20">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

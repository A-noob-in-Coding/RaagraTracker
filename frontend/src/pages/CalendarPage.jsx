import React, { useState, useMemo, useCallback } from 'react';
import FadeContent from '../components/ui/FadeContent';
import { ChevronLeft, ChevronRight, Book, HelpCircle, FileText, Calendar as CalIcon, Settings } from 'lucide-react';

const TASK_TYPES = {
  quiz: { bg: 'bg-amber-100 dark:bg-amber-900/40', border: 'border-amber-500 dark:border-amber-600', text: 'text-amber-800 dark:text-amber-400', icon: HelpCircle },
  assignment: { bg: 'bg-blue-100 dark:bg-blue-900/40', border: 'border-blue-500 dark:border-blue-600', text: 'text-blue-800 dark:text-blue-400', icon: Book },
  midterm: { bg: 'bg-rose-100 dark:bg-rose-900/40', border: 'border-rose-500 dark:border-rose-600', text: 'text-rose-800 dark:text-rose-400', icon: FileText },
  task: { bg: 'bg-purple-100 dark:bg-purple-900/40', border: 'border-purple-500 dark:border-purple-600', text: 'text-purple-800 dark:text-purple-400', icon: CalIcon },
};

// Hardcoded sample data to demonstrate functionality
const SAMPLE_TASKS = [
  { id: 1, title: 'Math Midterm', type: 'midterm', platform: 'In-person', date: new Date(2026, 2, 10, 14, 0) },
  { id: 2, title: 'CS4032 Assignment 1', type: 'assignment', platform: 'Classroom', date: new Date(2026, 2, 15, 23, 59) },
  { id: 3, title: 'Physics Quiz', type: 'quiz', platform: 'Online', date: new Date(2026, 2, 18, 10, 0) },
  { id: 4, title: 'DB Project Phase 1', type: 'assignment', platform: 'Classroom', date: new Date(2026, 2, 22, 23, 59) },
  { id: 5, title: 'Guest Lecture', type: 'task', platform: 'Auditorium', date: new Date(2026, 2, 25, 15, 0) },
  { id: 6, title: 'April Fools Quiz', type: 'quiz', platform: 'Online', date: new Date(2026, 3, 1, 10, 0) },
  { id: 7, title: 'End Semester Exam', type: 'midterm', platform: 'Hall A', date: new Date(2026, 3, 15, 9, 0) },
];

export default function CalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date(2026, 2, 1)); // Default to March 2026 to show sample data
  
  const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

  const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);
  const daysInPrevMonth = getDaysInMonth(year, month - 1);

  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  // Memoize the calendar grid — only recomputes when month changes
  const days = useMemo(() => {
    const grid = [];
    // Previous month padding
    for (let i = firstDay - 1; i >= 0; i--) {
      grid.push({ date: new Date(year, month - 1, daysInPrevMonth - i), isCurrentMonth: false });
    }
    // Current month days
    for (let i = 1; i <= daysInMonth; i++) {
      grid.push({ date: new Date(year, month, i), isCurrentMonth: true });
    }
    // Next month padding
    const remaining = (7 - (grid.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      grid.push({ date: new Date(year, month + 1, i), isCurrentMonth: false });
    }
    while (grid.length < 35) {
      grid.push({ date: new Date(year, month + 1, grid.length - daysInMonth - firstDay + 1), isCurrentMonth: false });
    }
    return grid;
  }, [year, month, daysInMonth, firstDay, daysInPrevMonth]);

  // Get upcoming tasks — memoized
  const today = useMemo(() => new Date(2026, 2, 9), []);
  const upcomingTasks = useMemo(() =>
    SAMPLE_TASKS.filter(e => e.date >= today).sort((a, b) => a.date - b.date).slice(0, 5),
  [today]);

  const getTasksForDate = useCallback((date) => {
    return SAMPLE_TASKS.filter(e =>
      e.date.getDate() === date.getDate() &&
      e.date.getMonth() === date.getMonth() &&
      e.date.getFullYear() === date.getFullYear()
    );
  }, []);

  const isToday = (date) => {
      return date.getDate() === today.getDate() && 
             date.getMonth() === today.getMonth() && 
             date.getFullYear() === today.getFullYear();
  }

  // Calculate generic countdown
  const getCountdown = (targetDate) => {
      const diff = targetDate.getTime() - today.getTime();
      if(diff <= 0) return "Started";
      const d = Math.floor(diff / (1000 * 60 * 60 * 24));
      const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const m = Math.floor((diff / 1000 / 60) % 60);
      return `${d}d ${h}h ${m}m`;
  }

  return (
    <div className="h-full flex flex-col pt-2 lg:flex-row gap-6 max-w-full overflow-hidden">
      
      {/* LEFT: Calendar Grid */}
      <div className="flex-1 flex flex-col min-w-0">
        <FadeContent blur={true} duration={0.6} yOffset={10}>
          <div className="flex justify-between items-center mb-4">
            <h1 className="text-xl font-semibold tracking-tight">
              {monthNames[month]} {year}
            </h1>
            <div className="flex gap-1 border border-border rounded-md overflow-hidden bg-card">
              <button 
                onClick={prevMonth}
                className="p-1 px-3 hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="w-px bg-border"></div>
              <button 
                onClick={nextMonth}
                className="p-1 px-3 hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </FadeContent>

        <FadeContent blur={false} duration={0.8} delay={0.1} className="flex-1 border border-border rounded-md overflow-hidden bg-card flex flex-col shadow-sm">
          {/* Days Header */}
          <div className="grid grid-cols-7 border-b border-border bg-muted/30">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div key={day} className="py-2 text-center text-xs text-muted-foreground font-medium border-r border-border last:border-0">
                {day}
              </div>
            ))}
          </div>
          
          {/* Calendar Grid */}
          <div className="flex-1 grid grid-cols-7 bg-background">
            {days.map((dayObj, index) => {
              const dayTasks = getTasksForDate(dayObj.date);
              const currentDayToday = isToday(dayObj.date);
              
              return (
                <div 
                  key={index} 
                  className={`
                    border-b border-r border-border min-h-[100px] flex flex-col p-1
                    ${index % 7 === 6 ? 'border-r-0' : ''}
                    ${dayObj.isCurrentMonth ? '' : 'bg-muted/10'}
                    ${currentDayToday ? 'bg-primary/10 border-primary/20' : ''}
                  `}
                >
                  <div className={`text-center text-xs py-1 ${dayObj.isCurrentMonth ? 'text-foreground/80' : 'text-muted-foreground/40'} ${currentDayToday ? 'font-bold text-primary' : ''}`}>
                    {dayObj.date.getDate()}
                  </div>
                  
                  <div className="flex-1 overflow-y-auto space-y-1 mt-1 no-scrollbar px-0.5">
                    {dayTasks.map(task => {
                      const style = TASK_TYPES[task.type] || TASK_TYPES.task;
                      const Icon = style.icon;
                      
                      return (
                        <div 
                          key={task.id}
                          className={`
                            text-[10px] sm:text-xs rounded flex text-left items-center gap-1 sm:gap-1.5 px-1 sm:px-1.5 py-0.5 border shadow-sm cursor-pointer hover:opacity-80 transition-opacity truncate
                            ${style.bg} ${style.border} ${style.text}
                          `}
                          title={task.title}
                        >
                          <Icon className="w-3 h-3 flex-shrink-0" />
                          <span className="truncate font-medium">{task.title}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </FadeContent>
      </div>

      {/* RIGHT: Upcoming Tasks Sidebar */}
      <FadeContent blur={false} duration={0.8} delay={0.2} className="w-full lg:w-80 flex flex-col gap-4">
        <div className="border border-border rounded-xl bg-card shadow-sm overflow-hidden flex flex-col h-full max-h-[600px]">
          <div className="p-4 border-b border-border bg-muted/20">
            <h2 className="text-sm font-semibold tracking-tight inline-flex items-center gap-2">
              <CalIcon className="w-4 h-4 text-primary" />
              Upcoming Tasks
            </h2>
          </div>
          <div className="p-4 space-y-4 overflow-y-auto flex-1">
            {upcomingTasks.length === 0 ? (
              <div className="text-sm text-muted-foreground text-center py-8">No upcoming tasks</div>
            ) : (
              upcomingTasks.map((task) => {
                const style = TASK_TYPES[task.type] || TASK_TYPES.task;
                return (
                  <div key={`sidebar-${task.id}`} className="flex gap-4 group items-center border-b border-border/50 pb-4 last:border-0 last:pb-0">
                    {/* Date Block */}
                    <div className={`flex flex-col items-center justify-center p-2 rounded-md border min-w-[56px] shadow-sm ${style.bg} ${style.border}`}>
                      <span className={`text-[11px] font-bold uppercase tracking-wider ${style.text}`}>
                        {monthNames[task.date.getMonth()].slice(0, 3)}
                      </span>
                      <span className={`text-lg font-bold ${style.text}`}>
                        {task.date.getDate()}
                      </span>
                    </div>
                    {/* Task Details */}
                    <div className="flex-1 min-w-0 flex flex-col justify-center gap-0.5">
                      <h3 className={`text-lg font-medium truncate ${style.text}`}>
                        {task.title}
                      </h3>
                      <div className="flex items-center">
                        <span className="text-[13px] text-muted-foreground truncate">
                          {task.platform} • {getCountdown(task.date)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Ad or Promotional Banner Placeholder like in the image */}
        <div className="h-48 rounded-xl border border-border bg-gradient-to-br from-blue-900 to-indigo-900 overflow-hidden relative shadow-sm flex items-center justify-center">
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-400 via-transparent to-transparent"></div>
          <div className="text-center p-6 relative z-10">
            <h3 className="text-xl font-bold text-white mb-2 uppercase tracking-wide">Explore New<br/>Study Groups</h3>
            <button className="mt-2 text-xs font-semibold bg-white text-blue-900 px-4 py-1.5 rounded-full hover:bg-blue-50 transition-colors">
              Join Now &raquo;
            </button>
          </div>
        </div>
      </FadeContent>

    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Users,
  BookOpen,
  ClipboardCheck,
  CreditCard,
  FolderUp,
  Bell,
  BarChart3,
  ShieldCheck,
  GraduationCap,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  UserCircle,
  Check
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { api } from '../../lib/api';
import { NotificationRecord } from '../../types';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  roles: string[];
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: <LayoutDashboard className="h-4 w-4" />,
    roles: ['ADMIN', 'REGISTRAR', 'FINANCE', 'LECTURER', 'STUDENT']
  },
  {
    to: '/admissions',
    label: 'Admissions',
    icon: <FileText className="h-4 w-4" />,
    roles: ['ADMIN', 'REGISTRAR', 'STUDENT']
  },
  {
    to: '/students',
    label: 'Student Records',
    icon: <Users className="h-4 w-4" />,
    roles: ['ADMIN', 'REGISTRAR', 'FINANCE']
  },
  {
    to: '/academics',
    label: 'Academics & Courses',
    icon: <BookOpen className="h-4 w-4" />,
    roles: ['ADMIN', 'REGISTRAR', 'LECTURER']
  },
  {
    to: '/registration',
    label: 'Semester Registration',
    icon: <ClipboardCheck className="h-4 w-4" />,
    roles: ['ADMIN', 'REGISTRAR', 'STUDENT']
  },
  {
    to: '/finance',
    label: 'Finance & Fees',
    icon: <CreditCard className="h-4 w-4" />,
    roles: ['ADMIN', 'FINANCE', 'STUDENT']
  },
  {
    to: '/documents',
    label: 'Documents',
    icon: <FolderUp className="h-4 w-4" />,
    roles: ['ADMIN', 'REGISTRAR', 'STUDENT']
  },
  {
    to: '/reports',
    label: 'Reports & Analytics',
    icon: <BarChart3 className="h-4 w-4" />,
    roles: ['ADMIN', 'REGISTRAR', 'FINANCE']
  },
  {
    to: '/notifications',
    label: 'Notifications',
    icon: <Bell className="h-4 w-4" />,
    roles: ['ADMIN', 'REGISTRAR', 'FINANCE', 'LECTURER', 'STUDENT']
  },
  {
    to: '/admin',
    label: 'System Administration',
    icon: <ShieldCheck className="h-4 w-4" />,
    roles: ['ADMIN']
  },
  {
    to: '/profile',
    label: 'My Profile',
    icon: <UserCircle className="h-4 w-4" />,
    roles: ['ADMIN', 'REGISTRAR', 'FINANCE', 'LECTURER', 'STUDENT']
  }
];

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({
  children
}) => {
  const { user, student, institutionName, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [recentNotifs, setRecentNotifs] = useState<NotificationRecord[]>([]);

  const loadNotifications = async () => {
    try {
      const res = await api.get<{
        items: NotificationRecord[];
        unreadCount: number;
      }>('/notifications');
      setUnreadCount(res.unreadCount);
      setRecentNotifs(res.items.slice(0, 5));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (user) loadNotifications();
  }, [user]);

  const markRead = async (id: string) => {
    await api.patch(`/notifications/${id}/read`);
    loadNotifications();
  };

  const visibleNav = NAV_ITEMS.filter(
    (item) => user && item.roles.includes(user.roleName)
  );

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <Link to="/dashboard" className="flex items-center gap-3">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-amber-400/60 shadow">
            <img
              src="/logo.jpg"
              alt="St. Henry University"
              className="h-full w-full scale-[1.85] object-cover"
            />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">St. Henry</p>
            <p className="max-w-[140px] truncate text-[11px] text-slate-400">
              {institutionName}
            </p>
          </div>
        </Link>
        <button
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`
            }
          >
            {item.icon}
            <span>{item.label}</span>
            {item.to === '/notifications' && unreadCount > 0 && (
              <span className="ml-auto rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-slate-800 p-4">
        <div className="mb-3 rounded-lg bg-slate-800/70 p-3">
          <p className="truncate text-sm font-semibold text-white">
            {user?.firstName} {user?.lastName}
          </p>
          <p className="truncate text-xs text-slate-400">{user?.email}</p>
          <div className="mt-2 flex items-center gap-2">
            <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-300">
              {user?.roleName}
            </span>
            {student && (
              <span className="truncate text-[11px] font-mono text-emerald-300">
                {student.registrationNumber}
              </span>
            )}
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100 sm:text-base">
              {institutionName}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              title="Toggle light/dark theme"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen((o) => !o);
                  loadNotifications();
                }}
                className="relative rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="card absolute right-0 mt-2 w-80 overflow-hidden shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wide">
                      Notifications
                    </span>
                    <Link
                      to="/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      View all
                    </Link>
                  </div>
                  <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                    {recentNotifs.length === 0 ? (
                      <p className="p-4 text-center text-xs text-slate-500">
                        No notifications yet
                      </p>
                    ) : (
                      recentNotifs.map((n) => (
                        <div
                          key={n._id}
                          className={`p-3 text-xs ${
                            !n.isRead ? 'bg-indigo-50/50 dark:bg-indigo-950/30' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {n.title}
                            </p>
                            {!n.isRead && (
                              <button
                                onClick={() => markRead(n._id)}
                                title="Mark read"
                                className="text-indigo-600 hover:text-indigo-800"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          <p className="mt-1 text-slate-600 dark:text-slate-400">
                            {n.message}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
};

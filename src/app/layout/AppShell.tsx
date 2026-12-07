import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Droplets,
  LayoutDashboard,
  Moon,
  PieChart,
  Plus,
  Search,
  Settings,
  ShoppingBasket,
  Sun,
  Utensils,
} from 'lucide-react';
import { APP_NAME } from '../../config/app';
import { AppRoute, useApp } from '../providers/AppContext';
import { addDaysISO, formatFriendlyDate, getTodayISO } from '../../utils/dateUtils';
import { Modal } from '../../components/ui/Modal';

const NAV_ITEMS: Array<{ id: AppRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'diary', label: 'Food Diary', icon: Utensils },
  { id: 'foods', label: 'Food Database', icon: Search },
  { id: 'nutrition', label: 'Nutrition', icon: PieChart },
  { id: 'planner', label: 'Meal Planner', icon: CalendarDays },
  { id: 'recipes', label: 'Recipes', icon: BookOpen },
  { id: 'groceries', label: 'Groceries', icon: ShoppingBasket },
  { id: 'hydration', label: 'Hydration', icon: Droplets },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Account & Settings', icon: Settings },
];

const MOBILE_PRIMARY_TABS: AppRoute[] = ['dashboard', 'diary', 'foods', 'recipes', 'planner'];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    route,
    navigate,
    selectedDate,
    setSelectedDate,
    profile,
    updateProfile,
    openQuickLog,
    notifications,
    markNotificationsRead,
    syncStatus,
    toasts,
  } = useApp();

  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const currentTitle = NAV_ITEMS.find((n) => n.id === route)?.label ?? (route === 'privacy' ? 'Privacy & Data' : 'Savora');

  const cycleTheme = async () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    await updateProfile({ theme: isCurrentlyDark ? 'light' : 'dark' });
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-line bg-surface sticky top-0 h-screen">
        <div className="px-5 h-16 flex items-center justify-between border-b border-line">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0"
          >
            {APP_NAME}
          </button>
          <span className="text-xs text-ink-muted whitespace-nowrap">
            {syncStatus.backendConfigured ? 'Cloud Ready' : 'Local-First'}
          </span>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-accent-subtle text-accent-ink font-medium'
                    : 'text-ink-secondary hover:text-ink hover:bg-surface-subtle'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-line space-y-3">
          <div className="text-xs text-ink-muted space-y-1">
            <p className="font-medium text-ink truncate">{profile.displayName}</p>
            <p className="truncate">
              {profile.measurementSystem === 'metric' ? 'Metric' : 'Imperial'} · {profile.currency}
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-ink-muted">
            <button
              type="button"
              onClick={() => navigate('privacy')}
              className="hover:text-ink underline-offset-2 hover:underline"
            >
              Privacy &amp; Terms
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-surface/95 backdrop-blur-md border-b border-line px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden font-display text-base font-bold text-ink whitespace-nowrap shrink-0">
              {APP_NAME}
            </span>
            <span className="hidden lg:inline text-sm font-semibold text-ink truncate">
              {currentTitle}
            </span>

            {/* Date navigator on tracking views */}
            {(route === 'dashboard' || route === 'diary' || route === 'nutrition' || route === 'hydration') && (
              <div className="flex items-center gap-1 ml-1 sm:ml-4 bg-surface-subtle border border-line rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedDate(addDaysISO(selectedDate, -1))}
                  aria-label="Previous day"
                  className="p-1.5 rounded-md text-ink-secondary hover:text-ink hover:bg-surface transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDate(getTodayISO())}
                  className="px-2.5 py-1 text-xs font-medium text-ink whitespace-nowrap"
                >
                  {formatFriendlyDate(selectedDate)}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDate(addDaysISO(selectedDate, 1))}
                  aria-label="Next day"
                  className="p-1.5 rounded-md text-ink-secondary hover:text-ink hover:bg-surface transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={cycleTheme}
              aria-label="Toggle color theme"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-subtle transition-colors"
            >
              <Sun className="w-4 h-4 hidden dark:block" />
              <Moon className="w-4 h-4 block dark:hidden" />
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="Open notifications"
              className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-subtle transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-accent" />
              )}
            </button>

            <button
              type="button"
              onClick={() => openQuickLog()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Plus className="w-4 h-4" />
              <span>Log Food</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-surface/95 backdrop-blur-md border-t border-line grid grid-cols-5 items-center"
      >
        {MOBILE_PRIMARY_TABS.map((tabId) => {
          const item = NAV_ITEMS.find((n) => n.id === tabId)!;
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`flex flex-col items-center justify-center h-full min-h-[44px] text-[11px] transition-colors ${
                active ? 'text-accent font-medium' : 'text-ink-muted'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="truncate max-w-[68px]">
                {item.id === 'foods' ? 'Search' : item.id === 'diary' ? 'Diary' : item.id === 'planner' ? 'Plan' : item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Notifications Drawer */}
      <Modal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Reminders & Notifications"
        subtitle="In-app reminders configured in your preferences"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          {notifications.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm text-ink-secondary">No notifications right now.</p>
              <p className="text-xs text-ink-muted">
                You can enable optional hydration, meal logging, or grocery reminders in Settings.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {notifications.map((n) => (
                <div key={n.id} className="py-3 space-y-1">
                  <p className="text-sm font-medium text-ink">{n.title}</p>
                  <p className="text-xs text-ink-secondary">{n.message}</p>
                </div>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between pt-3 border-t border-line">
            <button
              type="button"
              onClick={() => {
                setNotifOpen(false);
                navigate('settings');
              }}
              className="text-xs font-medium text-accent hover:underline"
            >
              Notification settings
            </button>
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={markNotificationsRead}
                className="text-xs text-ink-secondary hover:text-ink"
              >
                Mark all read
              </button>
            )}
          </div>
        </div>
      </Modal>

      {/* Toast Feedback */}
      <div
        aria-live="polite"
        className="fixed bottom-20 lg:bottom-5 right-4 z-50 flex flex-col gap-2 pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-2.5 rounded-lg border text-xs sm:text-sm shadow-md bg-surface text-ink pointer-events-auto ${
              t.tone === 'error'
                ? 'border-rose-500/40'
                : t.tone === 'success'
                ? 'border-emerald-500/40'
                : 'border-line'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
};

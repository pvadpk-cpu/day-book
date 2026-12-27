import { Bell, Plus } from 'lucide-react';
import type { AppView } from '../types';

interface TopBarProps {
  activeView: AppView;
  unreadCount: number;
  onSelectView: (view: AppView) => void;
  onOpenAlerts: () => void;
  onOpenBackup: () => void;
  onNewEntry: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'journal', label: 'Journal' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'reminders', label: 'Reminders' },
];

export function TopBar({
  activeView,
  unreadCount,
  onSelectView,
  onOpenAlerts,
  onOpenBackup,
  onNewEntry,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#DDD6C8] bg-[#FCFBF8]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-4 px-4 sm:h-16 sm:gap-8 sm:px-6 lg:px-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('journal')}
          className="cursor-pointer whitespace-nowrap shrink-0 font-serif text-[1.45rem] font-medium tracking-[-0.02em] text-[#201E1B] transition-opacity hover:opacity-80 sm:text-[1.6rem]"
          aria-label="Daybook home"
        >
          Daybook
        </button>

        {/* Zone 2: Clean single-line text navigation (desktop) */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative cursor-pointer whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors ${
                  isActive
                    ? 'text-[#201E1B]'
                    : 'text-[#59534B] hover:text-[#201E1B]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-[2px] h-[1.5px] bg-[#2B4C3F] transition-transform duration-150 ${
                    isActive ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenBackup}
            className="cursor-pointer whitespace-nowrap shrink-0 py-1 text-sm font-medium text-[#59534B] transition-colors hover:text-[#201E1B]"
          >
            Backup
          </button>
        </nav>

        {/* Zone 3: Alerts bell drawer + primary action */}
        <div className="flex items-center gap-2 shrink-0 sm:gap-3">
          <button
            type="button"
            onClick={onOpenAlerts}
            aria-label={unreadCount > 0 ? `Open unread alerts (${unreadCount} unread)` : 'Open unread alerts'}
            className="relative inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] text-[#201E1B] transition-colors hover:bg-[#EFECE4] sm:w-auto sm:gap-2 sm:px-3"
          >
            <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden whitespace-nowrap text-xs font-medium sm:inline">Alerts</span>
            {unreadCount > 0 && (
              <span
                data-testid="unread-alerts-count"
                className="tabular-nums absolute -top-1.5 -right-1.5 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-[#8B2D36] px-1 text-[11px] font-semibold text-[#FCFBF8] sm:static sm:h-[1.15rem] sm:min-w-[1.15rem]"
              >
                {unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onNewEntry}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#2B4C3F] px-3.5 text-sm font-medium text-[#FCFBF8] transition-colors hover:bg-[#1F382E] sm:px-4"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>New Entry</span>
          </button>
        </div>
      </div>

      {/* Mobile secondary nav row — keeps total header height at 96px (<12% of 844px) */}
      <nav
        aria-label="Mobile navigation"
        className="flex h-10 items-center justify-between gap-2 overflow-x-auto border-t border-[#ECE7DC] px-4 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex h-full cursor-pointer items-center whitespace-nowrap shrink-0 px-2 text-xs font-medium transition-colors ${
                isActive ? 'text-[#2B4C3F]' : 'text-[#59534B]'
              }`}
            >
              {item.label}
              {isActive && (
                <span aria-hidden="true" className="absolute inset-x-2 bottom-0 h-[2px] bg-[#2B4C3F]" />
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onOpenBackup}
          className="flex h-full cursor-pointer items-center whitespace-nowrap shrink-0 px-2 text-xs font-medium text-[#59534B] transition-colors hover:text-[#201E1B]"
        >
          Backup
        </button>
      </nav>
    </header>
  );
}

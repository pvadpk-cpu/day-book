import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  formatMonthYear,
  getMonthGrid,
  SHORT_WEEKDAYS,
} from '../utils/dateUtils';

interface MiniCalendarProps {
  year: number;
  monthIndex: number;
  todayKey: string;
  selectedDate: string | null;
  entryCountsByDate: Record<string, number>;
  reminderCountsByDate: Record<string, number>;
  onShiftMonth: (delta: number) => void;
  onSelectDate: (dateKey: string) => void;
  onClearDate: () => void;
}

export function MiniCalendar({
  year,
  monthIndex,
  todayKey,
  selectedDate,
  entryCountsByDate,
  reminderCountsByDate,
  onShiftMonth,
  onSelectDate,
  onClearDate,
}: MiniCalendarProps) {
  const cells = getMonthGrid(year, monthIndex, todayKey);

  return (
    <section aria-label="Mini calendar" className="border-t border-[#DDD6C8] pt-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-serif text-[1rem] font-medium text-[#201E1B]">
          {formatMonthYear(year, monthIndex)}
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onShiftMonth(-1)}
            aria-label="Previous month"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#59534B] transition-colors hover:bg-[#ECE7DC] hover:text-[#201E1B]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onShiftMonth(1)}
            aria-label="Next month"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#59534B] transition-colors hover:bg-[#ECE7DC] hover:text-[#201E1B]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-y-1 text-center text-[11px] font-medium text-[#777066]">
        {SHORT_WEEKDAYS.map((day) => (
          <div key={day} className="py-1">
            {day.slice(0, 2)}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((cell) => {
          const entryCount = entryCountsByDate[cell.dateKey] ?? 0;
          const reminderCount = reminderCountsByDate[cell.dateKey] ?? 0;
          const isSelected = selectedDate === cell.dateKey;
          const statusParts: string[] = [];
          if (entryCount > 0) statusParts.push(`${entryCount} ${entryCount === 1 ? 'entry' : 'entries'}`);
          if (reminderCount > 0) {
            statusParts.push(`${reminderCount} ${reminderCount === 1 ? 'reminder' : 'reminders'}`);
          }

          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => onSelectDate(cell.dateKey)}
              aria-pressed={isSelected}
              aria-label={`${cell.dateKey}${statusParts.length ? `, ${statusParts.join(', ')}` : ''}`}
              className={`tabular-nums relative flex h-9 w-full cursor-pointer flex-col items-center justify-center rounded-md text-xs transition-colors ${
                isSelected
                  ? 'bg-[#2B4C3F] font-semibold text-[#FCFBF8]'
                  : cell.isToday
                  ? 'border border-[#2B4C3F]/50 bg-[#ECE7DC]/70 font-semibold text-[#201E1B] hover:bg-[#ECE7DC]'
                  : cell.isCurrentMonth
                  ? 'text-[#201E1B] hover:bg-[#ECE7DC]/80'
                  : 'text-[#8E877C] hover:bg-[#ECE7DC]/50'
              }`}
            >
              <span>{cell.dayNumber}</span>
              {(entryCount > 0 || reminderCount > 0) && (
                <span className="mt-0.5 flex items-center gap-1" aria-hidden="true">
                  {entryCount > 0 && (
                    <span
                      className={`h-1 w-1 rounded-full ${
                        isSelected ? 'bg-[#FCFBF8]' : 'bg-[#2B4C3F]'
                      }`}
                    />
                  )}
                  {reminderCount > 0 && (
                    <span
                      className={`h-1 w-1 rotate-45 ${
                        isSelected ? 'bg-[#F0D39A]' : 'bg-[#8F6220]'
                      }`}
                    />
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#59534B]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2B4C3F]" aria-hidden="true" />
            Entry
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rotate-45 bg-[#8F6220]" aria-hidden="true" />
            Reminder
          </span>
        </div>
        {selectedDate && (
          <button
            type="button"
            onClick={onClearDate}
            className="cursor-pointer font-medium text-[#2B4C3F] underline underline-offset-2 hover:text-[#1F382E]"
          >
            Show all dates
          </button>
        )}
      </div>
    </section>
  );
}

import React, { useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isBefore,
  isSameDay,
  isSameMonth,
  isToday,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { es, enUS } from 'date-fns/locale';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';

export interface BookedRange {
  start: string; // ISO string
  end: string;   // ISO string
}

interface ReuiBookingCalendarProps {
  /** Selected date in YYYY-MM-DD format */
  date: string;
  /** Selected start time in HH:mm format */
  startTime: string;
  /** Selected duration in hours */
  durationHours: number;
  /** Existing reservations for the selected space to disable overlapping slots */
  bookedRanges?: BookedRange[];
  /** Optional allowed duration options in hours */
  durationOptions?: number[];
  /** Optional slot step in minutes (default 30) */
  stepMinutes?: number;
  /** Earliest bookable hour (default 8) */
  startHour?: number;
  /** Latest bookable start hour (default 18) */
  endHour?: number;
  /** Allow selecting past dates (default false) */
  allowPastDates?: boolean;
  onChange: (next: { date: string; startTime: string; endTime: string; durationHours: number }) => void;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export const computeEndTime = (startTime: string, durationHours: number): string => {
  const [h, m] = startTime.split(':').map(Number);
  const totalMins = (isNaN(h) ? 9 : h) * 60 + (isNaN(m) ? 0 : m) + Math.round(durationHours * 60);
  const clamped = Math.min(totalMins, 23 * 60 + 59);
  return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}`;
};

export const ReuiBookingCalendar: React.FC<ReuiBookingCalendarProps> = ({
  date,
  startTime,
  durationHours,
  bookedRanges = [],
  durationOptions = [1, 2, 3, 4, 8],
  stepMinutes = 30,
  startHour = 8,
  endHour = 18,
  allowPastDates = false,
  onChange,
}) => {
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  const locale = isEn ? enUS : es;

  const selectedDate = useMemo(() => {
    if (!date) return startOfDay(new Date());
    const parsed = parseISO(date);
    return isNaN(parsed.getTime()) ? startOfDay(new Date()) : startOfDay(parsed);
  }, [date]);

  const [viewMonth, setViewMonth] = useState<Date>(() => startOfMonth(selectedDate));

  const today = useMemo(() => startOfDay(new Date()), []);

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(viewMonth);
    const monthEnd = endOfMonth(viewMonth);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: gridStart, end: gridEnd });
  }, [viewMonth]);

  const weekDayLabels = isEn
    ? ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
    : ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

  const timeSlots = useMemo(() => {
    const slots: string[] = [];
    for (let mins = startHour * 60; mins <= endHour * 60; mins += stepMinutes) {
      slots.push(`${pad2(Math.floor(mins / 60))}:${pad2(mins % 60)}`);
    }
    return slots;
  }, [startHour, endHour, stepMinutes]);

  // Pre-filter booked ranges that intersect the selected date
  const dayBookedIntervals = useMemo(() => {
    const ymd = format(selectedDate, 'yyyy-MM-dd');
    return bookedRanges
      .map((r) => ({ s: new Date(r.start), e: new Date(r.end) }))
      .filter(({ s, e }) => !isNaN(s.getTime()) && !isNaN(e.getTime()))
      .filter(({ s, e }) => format(s, 'yyyy-MM-dd') === ymd || format(e, 'yyyy-MM-dd') === ymd);
  }, [bookedRanges, selectedDate]);

  const isSlotUnavailable = (slot: string): boolean => {
    const [h, m] = slot.split(':').map(Number);
    const slotStart = new Date(selectedDate);
    slotStart.setHours(h, m, 0, 0);
    const slotEnd = new Date(slotStart.getTime() + durationHours * 60 * 60 * 1000);

    // Disable past time slots if selected date is today
    if (!allowPastDates && isToday(selectedDate) && slotStart.getTime() < Date.now() - 15 * 60 * 1000) {
      return true;
    }

    return dayBookedIntervals.some(({ s, e }) => slotStart < e && slotEnd > s);
  };

  const handleSelectDate = (day: Date) => {
    const nextDate = format(day, 'yyyy-MM-dd');
    if (!isSameMonth(day, viewMonth)) {
      setViewMonth(startOfMonth(day));
    }
    onChange({
      date: nextDate,
      startTime,
      endTime: computeEndTime(startTime, durationHours),
      durationHours,
    });
  };

  const handleSelectTime = (slot: string) => {
    onChange({
      date: format(selectedDate, 'yyyy-MM-dd'),
      startTime: slot,
      endTime: computeEndTime(slot, durationHours),
      durationHours,
    });
  };

  const handleSelectDuration = (hrs: number) => {
    onChange({
      date: format(selectedDate, 'yyyy-MM-dd'),
      startTime,
      endTime: computeEndTime(startTime, hrs),
      durationHours: hrs,
    });
  };

  const endTimeLabel = computeEndTime(startTime, durationHours);
  const availableSlotsCount = timeSlots.filter((s) => !isSlotUnavailable(s)).length;

  return (
    <div className="rounded-2xl border border-stone-200/90 bg-white overflow-hidden shadow-xs">
      {/* Top Quick Bar: Presets + Selected Summary */}
      <div className="px-4 py-3 bg-stone-50/80 border-b border-stone-200/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleSelectDate(today)}
            className={`min-h-[32px] px-3 rounded-lg text-[11px] font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
              isSameDay(selectedDate, today)
                ? 'bg-[#11171D] text-[#FDE910] border-[#11171D]'
                : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
            }`}
          >
            {isEn ? 'Today' : 'Hoy'}
          </button>
          <button
            type="button"
            onClick={() => handleSelectDate(addDays(today, 1))}
            className={`min-h-[32px] px-3 rounded-lg text-[11px] font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
              isSameDay(selectedDate, addDays(today, 1))
                ? 'bg-[#11171D] text-[#FDE910] border-[#11171D]'
                : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
            }`}
          >
            {isEn ? 'Tomorrow' : 'Mañana'}
          </button>
        </div>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-mono font-bold text-[#11171D]">
          <Icon name="schedule" size={14} className="text-stone-600" />
          <span>
            {format(selectedDate, 'd MMM', { locale })} • {startTime}–{endTimeLabel}
          </span>
        </div>
      </div>

      {/* ReUI Side-by-Side Calendar + Time Slots */}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_168px] divide-y sm:divide-y-0 sm:divide-x divide-stone-200/80">
        {/* Left: Month Calendar Grid */}
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label={isEn ? 'Previous month' : 'Mes anterior'}
              onClick={() => setViewMonth((m) => subMonths(m, 1))}
              className="size-9 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-[#11171D] flex items-center justify-center cursor-pointer transition-colors"
            >
              <Icon name="chevron_left" size={16} />
            </button>
            <p className="text-xs font-black uppercase tracking-wider text-[#11171D] font-display capitalize">
              {format(viewMonth, 'MMMM yyyy', { locale })}
            </p>
            <button
              type="button"
              aria-label={isEn ? 'Next month' : 'Mes siguiente'}
              onClick={() => setViewMonth((m) => addMonths(m, 1))}
              className="size-9 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-[#11171D] flex items-center justify-center cursor-pointer transition-colors"
            >
              <Icon name="chevron_right" size={16} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {weekDayLabels.map((lbl) => (
              <span
                key={lbl}
                className="text-[11px] font-bold text-stone-500 py-1 uppercase tracking-wider"
              >
                {lbl}
              </span>
            ))}

            {calendarDays.map((day) => {
              const inMonth = isSameMonth(day, viewMonth);
              const isPast = !allowPastDates && isBefore(day, today);
              const selected = isSameDay(day, selectedDate);
              const todayFlag = isToday(day);

              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  disabled={isPast}
                  aria-label={format(day, 'PPP', { locale })}
                  aria-pressed={selected}
                  onClick={() => handleSelectDate(day)}
                  className={`h-9 w-full rounded-xl text-xs font-bold tabular-nums transition-all border cursor-pointer flex items-center justify-center ${
                    selected
                      ? 'bg-[#11171D] text-[#FDE910] border-[#11171D] shadow-xs font-black'
                      : isPast
                      ? 'bg-transparent text-stone-300 border-transparent cursor-not-allowed line-through'
                      : todayFlag
                      ? 'bg-[#FDE910]/25 text-[#11171D] border-[#FDE910] font-black'
                      : inMonth
                      ? 'bg-transparent text-[#11171D] border-transparent hover:bg-stone-100'
                      : 'bg-transparent text-stone-400 border-transparent hover:bg-stone-50'
                  }`}
                >
                  {format(day, 'd')}
                </button>
              );
            })}
          </div>

          {/* Duration Pills */}
          <div className="pt-2 border-t border-stone-100 space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-stone-600">
              {isEn ? 'Duration' : 'Duración'}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {durationOptions.map((hrs) => {
                const active = durationHours === hrs;
                return (
                  <button
                    key={hrs}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectDuration(hrs)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-bold transition-colors border cursor-pointer ${
                      active
                        ? 'bg-[#11171D] text-[#FDE910] border-[#11171D]'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {hrs}h
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Scrollable Time Slots Column */}
        <div className="p-3.5 bg-[#FBFBFA] flex flex-col">
          <div className="flex items-center justify-between mb-2.5 px-0.5">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#11171D]">
              {isEn ? 'Time' : 'Horario'}
            </span>
            <span className="text-[11px] font-semibold text-stone-600 tabular-nums">
              {availableSlotsCount} {isEn ? 'free' : 'libres'}
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-1 gap-1.5 max-h-[260px] overflow-y-auto pr-0.5 custom-scrollbar">
            {timeSlots.map((slot) => {
              const unavailable = isSlotUnavailable(slot);
              const selected = startTime === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  disabled={unavailable}
                  aria-pressed={selected}
                  onClick={() => handleSelectTime(slot)}
                  className={`min-h-[38px] px-2.5 rounded-xl text-xs font-mono font-bold transition-all border flex items-center justify-center gap-1.5 ${
                    selected
                      ? 'bg-[#11171D] text-[#FDE910] border-[#11171D] shadow-xs cursor-pointer'
                      : unavailable
                      ? 'bg-stone-100 text-stone-400 border-stone-200/70 line-through cursor-not-allowed'
                      : 'bg-white text-[#11171D] border-stone-200 hover:border-[#11171D] cursor-pointer'
                  }`}
                >
                  <span>{slot}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReuiBookingCalendar;

import React, { useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from 'date-fns';
import { enUS, es } from 'date-fns/locale';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';
import { computeEndTime } from './ReuiBookingCalendar';
import { Member, Reservation, Space } from '../../types';

export type EventCalendarView = 'month' | 'week' | 'day' | 'agenda';

export interface ReuiEventCalendarProps {
  reservations: Reservation[];
  spaces: Space[];
  members: Member[];
  filterStatus: string;
  onFilterStatusChange: (status: string) => void;
  onSelectReservation: (reservation: Reservation) => void;
  onQuickBookSlot: (payload: {
    date: string;
    startTime: string;
    endTime: string;
    spaceId?: string;
  }) => void;
}

const START_HOUR = 7;
const END_HOUR = 21;
const HOUR_HEIGHT = 60; // px per hour in Week/Day views
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);

const getEventStyle = (status?: string) => {
  if (status === 'pending') {
    return {
      pill: 'bg-amber-50 text-amber-900 border-amber-300/80 hover:bg-amber-100',
      block: 'bg-amber-500 text-white border-l-[3px] border-l-amber-200',
      dot: 'bg-amber-500',
      badge: 'bg-amber-50 text-amber-700 border-amber-200/70',
    };
  }
  if (status === 'cancelled') {
    return {
      pill: 'bg-rose-50 text-rose-800 border-rose-200/80 line-through opacity-75 hover:opacity-100',
      block: 'bg-rose-600/90 text-white border-l-[3px] border-l-rose-200 line-through opacity-80',
      dot: 'bg-rose-500',
      badge: 'bg-rose-50 text-rose-700 border-rose-200/70',
    };
  }
  return {
    pill: 'bg-[#11171D] text-white border-[#11171D] hover:bg-stone-800',
    block: 'bg-[#11171D] text-white border-l-[3px] border-l-[#FDE910]',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
  };
};

export const ReuiEventCalendar: React.FC<ReuiEventCalendarProps> = ({
  reservations,
  spaces,
  members,
  filterStatus,
  onFilterStatusChange,
  onSelectReservation,
  onQuickBookSlot,
}) => {
  const { i18n } = useTranslation();
  const isEs = !i18n.language?.startsWith('en');
  const locale = isEs ? es : enUS;
  const weekStartsOn = isEs ? 1 : 0;

  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const [view, setView] = useState<EventCalendarView>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'agenda' : 'week'
  );
  const [selectedSpaceFilter, setSelectedSpaceFilter] = useState<string>('all');

  const spaceMap = useMemo(() => new Map(spaces.map((s) => [s.id, s])), [spaces]);
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const filteredReservations = useMemo(() => {
    return reservations.filter((r) => {
      const statusOk = filterStatus === 'all' || r.status === filterStatus;
      const spaceOk = selectedSpaceFilter === 'all' || r.space_id === selectedSpaceFilter;
      return statusOk && spaceOk;
    });
  }, [reservations, filterStatus, selectedSpaceFilter]);

  const reservationsByDay = useMemo(() => {
    const map = new Map<string, Reservation[]>();
    for (const r of filteredReservations) {
      const key = r.start_time.split('T')[0];
      const list = map.get(key) || [];
      list.push(r);
      map.set(key, list);
    }
    for (const [k, list] of map.entries()) {
      list.sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());
      map.set(k, list);
    }
    return map;
  }, [filteredReservations]);

  // Navigation handlers
  const handlePrev = () => {
    if (view === 'month') setCurrentDate((d) => subMonths(d, 1));
    else if (view === 'week') setCurrentDate((d) => subWeeks(d, 1));
    else if (view === 'day') setCurrentDate((d) => subDays(d, 1));
    else setCurrentDate((d) => subDays(d, 14));
  };

  const handleNext = () => {
    if (view === 'month') setCurrentDate((d) => addMonths(d, 1));
    else if (view === 'week') setCurrentDate((d) => addWeeks(d, 1));
    else if (view === 'day') setCurrentDate((d) => addDays(d, 1));
    else setCurrentDate((d) => addDays(d, 14));
  };

  const handleToday = () => setCurrentDate(new Date());

  // Dynamic header label
  const headerTitle = useMemo(() => {
    if (view === 'month') {
      return format(currentDate, 'MMMM yyyy', { locale });
    }
    if (view === 'week') {
      const start = startOfWeek(currentDate, { weekStartsOn });
      const end = endOfWeek(currentDate, { weekStartsOn });
      if (isSameMonth(start, end)) {
        return `${format(start, 'd', { locale })} – ${format(end, 'd MMMM yyyy', { locale })}`;
      }
      return `${format(start, 'd MMM', { locale })} – ${format(end, 'd MMM yyyy', { locale })}`;
    }
    if (view === 'day') {
      return format(
        currentDate,
        isEs ? "EEEE, d 'de' MMMM yyyy" : 'EEEE, MMMM d, yyyy',
        { locale }
      );
    }
    const endAgenda = addDays(currentDate, 29);
    return `${format(currentDate, 'd MMM', { locale })} – ${format(endAgenda, 'd MMM yyyy', { locale })}`;
  }, [currentDate, view, locale, weekStartsOn, isEs]);

  // Month grid days
  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentDate), { weekStartsOn });
    const end = endOfWeek(endOfMonth(currentDate), { weekStartsOn });
    return eachDayOfInterval({ start, end });
  }, [currentDate, weekStartsOn]);

  // Week days
  const weekDays = useMemo(() => {
    const start = startOfWeek(currentDate, { weekStartsOn });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [currentDate, weekStartsOn]);

  // Agenda days (30 days starting from currentDate)
  const agendaGroups = useMemo(() => {
    const start = startOfDay(currentDate);
    const groups: { date: Date; iso: string; items: Reservation[] }[] = [];
    for (let i = 0; i < 30; i++) {
      const d = addDays(start, i);
      const iso = format(d, 'yyyy-MM-dd');
      const items = reservationsByDay.get(iso) || [];
      if (items.length > 0) {
        groups.push({ date: d, iso, items });
      }
    }
    return groups;
  }, [currentDate, reservationsByDay]);

  const weekdayShortLabels = useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn });
    return Array.from({ length: 7 }, (_, i) =>
      format(addDays(start, i), 'EEE', { locale }).replace('.', '').toUpperCase()
    );
  }, [weekStartsOn, locale]);

  // Current time indicator offset (in px)
  const now = new Date();
  const nowMinutesFromStart = (now.getHours() - START_HOUR) * 60 + now.getMinutes();
  const showNowLine = nowMinutesFromStart >= 0 && nowMinutesFromStart <= (END_HOUR - START_HOUR + 1) * 60;
  const nowTopPx = (nowMinutesFromStart / 60) * HOUR_HEIGHT;

  const getEventPosition = (res: Reservation) => {
    const s = new Date(res.start_time);
    const e = new Date(res.end_time);
    const startMins = Math.max(0, (s.getHours() - START_HOUR) * 60 + s.getMinutes());
    const endMins = Math.min(
      (END_HOUR - START_HOUR + 1) * 60,
      Math.max(startMins + 30, (e.getHours() - START_HOUR) * 60 + e.getMinutes())
    );
    return {
      top: (startMins / 60) * HOUR_HEIGHT,
      height: Math.max(28, ((endMins - startMins) / 60) * HOUR_HEIGHT - 2),
      timeLabel: `${format(s, 'HH:mm')} – ${format(e, 'HH:mm')}`,
    };
  };

  const triggerBook = (dateObj: Date, hour = 9) => {
    const iso = format(dateObj, 'yyyy-MM-dd');
    const startTime = `${String(hour).padStart(2, '0')}:00`;
    onQuickBookSlot({
      date: iso,
      startTime,
      endTime: computeEndTime(startTime, 1),
      spaceId: selectedSpaceFilter !== 'all' ? selectedSpaceFilter : undefined,
    });
  };

  return (
    <div className="bg-white border border-stone-200/90 rounded-2xl sm:rounded-3xl shadow-sm overflow-hidden">
      {/* ReUI Event Calendar Header Toolbar */}
      <div className="px-4 sm:px-6 py-4 bg-[#FBFBFA] border-b border-stone-200/80 flex flex-col gap-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Left: Today + Prev/Next + Dynamic Title */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleToday}
              className="min-h-[38px] px-3.5 rounded-xl bg-white border border-stone-200 hover:border-[#11171D] text-xs font-black uppercase tracking-wider text-[#11171D] transition-colors cursor-pointer"
            >
              {isEs ? 'Hoy' : 'Today'}
            </button>

            <div className="inline-flex items-center rounded-xl border border-stone-200 bg-white overflow-hidden">
              <button
                type="button"
                aria-label={isEs ? 'Anterior' : 'Previous'}
                onClick={handlePrev}
                className="size-[38px] flex items-center justify-center text-stone-600 hover:bg-stone-50 hover:text-[#11171D] transition-colors cursor-pointer"
              >
                <Icon name="chevron_left" className="!text-lg" />
              </button>
              <button
                type="button"
                aria-label={isEs ? 'Siguiente' : 'Next'}
                onClick={handleNext}
                className="size-[38px] flex items-center justify-center text-stone-600 hover:bg-stone-50 hover:text-[#11171D] border-l border-stone-200 transition-colors cursor-pointer"
              >
                <Icon name="chevron_right" className="!text-lg" />
              </button>
            </div>

            <h2 className="text-base sm:text-lg font-black text-[#11171D] capitalize font-display tracking-tight">
              {headerTitle}
            </h2>
          </div>

          {/* Right: Month / Week / Day / Agenda Segmented Switcher */}
          <div className="inline-flex bg-white p-1 rounded-xl border border-stone-200/90 shadow-2xs self-start md:self-auto">
            {(
              [
                { id: 'month', label: isEs ? 'Mes' : 'Month' },
                { id: 'week', label: isEs ? 'Semana' : 'Week' },
                { id: 'day', label: isEs ? 'Día' : 'Day' },
                { id: 'agenda', label: 'Agenda' },
              ] as { id: EventCalendarView; label: string }[]
            ).map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`min-h-[34px] px-3 sm:px-3.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all border-none cursor-pointer ${
                    active
                      ? 'bg-[#11171D] text-[#FDE910] shadow-xs'
                      : 'bg-transparent text-stone-500 hover:text-[#11171D]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sub-toolbar: Space Filter + Status Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200/60">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-[0.16em] text-stone-400">
              {isEs ? 'Espacio' : 'Space'}
            </span>
            <select
              aria-label={isEs ? 'Filtrar por espacio' : 'Filter by space'}
              value={selectedSpaceFilter}
              onChange={(e) => setSelectedSpaceFilter(e.target.value)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-bold text-[#11171D] focus:outline-none focus:border-[#11171D] cursor-pointer"
            >
              <option value="all">
                {isEs ? `Todos los espacios (${spaces.length})` : `All spaces (${spaces.length})`}
              </option>
              {spaces.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: isEs ? 'Todas' : 'All' },
              { id: 'confirmed', label: isEs ? 'Confirmadas' : 'Confirmed' },
              { id: 'pending', label: isEs ? 'Pendientes' : 'Pending' },
              { id: 'cancelled', label: isEs ? 'Anuladas' : 'Cancelled' },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onFilterStatusChange(st.id)}
                className={`min-h-[32px] px-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider border transition-colors cursor-pointer ${
                  filterStatus === st.id
                    ? 'bg-[#11171D] text-[#FDE910] border-[#11171D]'
                    : 'bg-white text-stone-500 border-stone-200 hover:text-[#11171D]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* VIEW 1: MONTH GRID */}
      {view === 'month' && (
        <div className="overflow-x-auto">
          <div className="min-w-[680px]">
            <div className="grid grid-cols-7 border-b border-stone-200/80 bg-[#FBFBFA]">
              {weekdayShortLabels.map((lbl, idx) => (
                <div
                  key={`${lbl}-${idx}`}
                  className="py-2.5 text-center text-[10px] font-black uppercase tracking-widest text-stone-500 border-r last:border-r-0 border-stone-200/60"
                >
                  {lbl}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 auto-rows-[minmax(112px,1fr)]">
              {monthDays.map((day) => {
                const iso = format(day, 'yyyy-MM-dd');
                const inMonth = isSameMonth(day, currentDate);
                const todayFlag = isToday(day);
                const items = reservationsByDay.get(iso) || [];
                const visibleItems = items.slice(0, 3);
                const extraCount = items.length - visibleItems.length;

                return (
                  <div
                    key={iso}
                    onClick={() => triggerBook(day, 9)}
                    className={`p-2 border-r border-b border-stone-200/70 last:border-r-0 flex flex-col gap-1.5 cursor-pointer transition-colors group ${
                      inMonth ? 'bg-white hover:bg-[#FBFBFA]' : 'bg-stone-50/70 text-stone-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`size-7 rounded-full flex items-center justify-center text-xs font-black tabular-nums ${
                          todayFlag
                            ? 'bg-[#11171D] text-[#FDE910]'
                            : inMonth
                            ? 'text-[#11171D]'
                            : 'text-stone-400'
                        }`}
                      >
                        {format(day, 'd')}
                      </span>
                      <span className="opacity-0 group-hover:opacity-100 text-[9px] font-black uppercase text-stone-400 transition-opacity">
                        +
                      </span>
                    </div>

                    <div className="space-y-1">
                      {visibleItems.map((res) => {
                        const space = spaceMap.get(res.space_id);
                        const style = getEventStyle(res.status);
                        return (
                          <button
                            key={res.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectReservation(res);
                            }}
                            className={`w-full text-left px-2 py-1 rounded-lg border text-[10px] font-bold truncate flex items-center gap-1.5 transition-colors cursor-pointer ${style.pill}`}
                          >
                            <span className="font-mono text-[9px] opacity-80 shrink-0 tabular-nums">
                              {format(new Date(res.start_time), 'HH:mm')}
                            </span>
                            <span className="truncate">{space?.name || 'Espacio'}</span>
                          </button>
                        );
                      })}
                      {extraCount > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCurrentDate(day);
                            setView('day');
                          }}
                          className="w-full text-left px-2 py-0.5 text-[10px] font-black text-stone-500 hover:text-[#11171D] cursor-pointer"
                        >
                          +{extraCount} {isEs ? 'más' : 'more'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: WEEK TIME-GRID */}
      {view === 'week' && (
        <div className="overflow-x-auto">
          <div className="min-w-[780px]">
            {/* Sticky Day Columns Header */}
            <div className="grid grid-cols-[64px_repeat(7,1fr)] border-b border-stone-200/80 bg-[#FBFBFA]">
              <div className="p-2 border-r border-stone-200/70" />
              {weekDays.map((day) => {
                const todayFlag = isToday(day);
                return (
                  <button
                    key={format(day, 'yyyy-MM-dd')}
                    type="button"
                    onClick={() => {
                      setCurrentDate(day);
                      setView('day');
                    }}
                    className={`py-3 px-2 border-r last:border-r-0 border-stone-200/70 flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                      todayFlag ? 'bg-[#FDE910]/15' : 'hover:bg-stone-100/60'
                    }`}
                  >
                    <span className="text-[10px] font-black uppercase tracking-widest text-stone-500">
                      {format(day, 'EEE', { locale }).replace('.', '')}
                    </span>
                    <span
                      className={`size-8 rounded-full flex items-center justify-center text-sm font-black tabular-nums ${
                        todayFlag ? 'bg-[#11171D] text-[#FDE910]' : 'text-[#11171D]'
                      }`}
                    >
                      {format(day, 'd')}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Hourly Grid Body */}
            <div className="grid grid-cols-[64px_repeat(7,1fr)] relative max-h-[680px] overflow-y-auto">
              {/* Time Gutter */}
              <div className="border-r border-stone-200/70 bg-[#FBFBFA]/60">
                {HOURS.map((hour) => (
                  <div
                    key={hour}
                    style={{ height: HOUR_HEIGHT }}
                    className="pr-2 pt-1 text-right text-[10px] font-mono font-bold text-stone-400 tabular-nums border-b border-stone-100"
                  >
                    {`${String(hour).padStart(2, '0')}:00`}
                  </div>
                ))}
              </div>

              {/* 7 Day Columns */}
              {weekDays.map((day) => {
                const iso = format(day, 'yyyy-MM-dd');
                const items = reservationsByDay.get(iso) || [];
                const todayFlag = isToday(day);

                return (
                  <div
                    key={iso}
                    className={`relative border-r last:border-r-0 border-stone-200/70 ${
                      todayFlag ? 'bg-[#FDE910]/[0.04]' : 'bg-white'
                    }`}
                  >
                    {HOURS.map((hour) => (
                      <div
                        key={hour}
                        style={{ height: HOUR_HEIGHT }}
                        onClick={() => triggerBook(day, hour)}
                        title={isEs ? `Reservar a las ${String(hour).padStart(2, '0')}:00` : `Book at ${String(hour).padStart(2, '0')}:00`}
                        className="border-b border-stone-100 hover:bg-[#FDE910]/10 transition-colors cursor-pointer"
                      />
                    ))}

                    {/* Live current-time line */}
                    {todayFlag && showNowLine && (
                      <div
                        style={{ top: nowTopPx }}
                        className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                      >
                        <span className="size-2 rounded-full bg-rose-500 -ml-1" />
                        <div className="h-[2px] flex-1 bg-rose-500" />
                      </div>
                    )}

                    {/* Positioned Event Blocks */}
                    {items.map((res, idx) => {
                      const pos = getEventPosition(res);
                      const space = spaceMap.get(res.space_id);
                      const member = memberMap.get(res.member_id);
                      const style = getEventStyle(res.status);
                      // Subtle horizontal offset when multiple events share the same start slot
                      const overlapSiblings = items.filter(
                        (other) =>
                          new Date(other.start_time) < new Date(res.end_time) &&
                          new Date(other.end_time) > new Date(res.start_time)
                      );
                      const siblingIndex = overlapSiblings.findIndex((o) => o.id === res.id);
                      const colCount = Math.max(1, overlapSiblings.length);
                      const widthPct = 100 / colCount;
                      const leftPct = siblingIndex * widthPct;

                      return (
                        <button
                          key={`${res.id}-${idx}`}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectReservation(res);
                          }}
                          style={{
                            top: pos.top + 1,
                            height: pos.height,
                            left: `calc(${leftPct}% + 2px)`,
                            width: `calc(${widthPct}% - 4px)`,
                          }}
                          className={`absolute z-10 rounded-lg px-2 py-1 text-left shadow-sm overflow-hidden transition-transform hover:z-30 hover:scale-[1.01] cursor-pointer flex flex-col justify-start ${style.block}`}
                        >
                          <p className="text-[10px] font-black uppercase truncate leading-tight">
                            {space?.name || 'Espacio'}
                          </p>
                          {pos.height >= 42 && (
                            <p className="text-[9px] font-medium opacity-85 truncate leading-tight mt-0.5">
                              {member?.name || member?.email || 'Cliente'}
                            </p>
                          )}
                          {pos.height >= 56 && (
                            <p className="text-[9px] font-mono text-[#FDE910] tabular-nums mt-auto">
                              {pos.timeLabel}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: DAY TIMELINE */}
      {view === 'day' && (
        <div className="grid grid-cols-[68px_1fr] relative max-h-[680px] overflow-y-auto">
          <div className="border-r border-stone-200/70 bg-[#FBFBFA]/60">
            {HOURS.map((hour) => (
              <div
                key={hour}
                style={{ height: HOUR_HEIGHT }}
                className="pr-2.5 pt-1 text-right text-[11px] font-mono font-bold text-stone-400 tabular-nums border-b border-stone-100"
              >
                {`${String(hour).padStart(2, '0')}:00`}
              </div>
            ))}
          </div>

          <div className="relative bg-white">
            {HOURS.map((hour) => (
              <div
                key={hour}
                style={{ height: HOUR_HEIGHT }}
                onClick={() => triggerBook(currentDate, hour)}
                className="border-b border-stone-100 hover:bg-[#FDE910]/10 transition-colors cursor-pointer px-3 flex items-center"
              >
                <span className="opacity-0 hover:opacity-100 text-[10px] font-bold text-stone-400">
                  + {isEs ? 'Programar a las' : 'Book at'} {String(hour).padStart(2, '0')}:00
                </span>
              </div>
            ))}

            {isToday(currentDate) && showNowLine && (
              <div
                style={{ top: nowTopPx }}
                className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
              >
                <span className="size-2.5 rounded-full bg-rose-500 -ml-1.5" />
                <div className="h-[2px] flex-1 bg-rose-500" />
              </div>
            )}

            {(reservationsByDay.get(format(currentDate, 'yyyy-MM-dd')) || []).map((res) => {
              const pos = getEventPosition(res);
              const space = spaceMap.get(res.space_id);
              const member = memberMap.get(res.member_id);
              const style = getEventStyle(res.status);
              const dayItems = reservationsByDay.get(format(currentDate, 'yyyy-MM-dd')) || [];
              const siblings = dayItems.filter(
                (other) =>
                  new Date(other.start_time) < new Date(res.end_time) &&
                  new Date(other.end_time) > new Date(res.start_time)
              );
              const sIdx = siblings.findIndex((o) => o.id === res.id);
              const colCount = Math.max(1, siblings.length);
              const widthPct = 100 / colCount;
              const leftPct = sIdx * widthPct;

              return (
                <button
                  key={res.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectReservation(res);
                  }}
                  style={{
                    top: pos.top + 2,
                    height: pos.height,
                    left: `calc(${leftPct}% + 6px)`,
                    width: `calc(${widthPct}% - 12px)`,
                  }}
                  className={`absolute z-10 rounded-xl px-3.5 py-2 text-left shadow-sm overflow-hidden hover:z-30 transition-all cursor-pointer flex flex-col justify-between ${style.block}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase truncate font-display">
                      {space?.name || 'Espacio'}
                    </span>
                    <span className="font-mono text-[10px] font-bold text-[#FDE910] tabular-nums shrink-0">
                      {pos.timeLabel}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium opacity-85 truncate">
                    {member?.name || member?.email || 'Cliente'}
                    {res.reference_code ? ` • #${res.reference_code}` : ''}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 4: AGENDA LIST (NEXT 30 DAYS) */}
      {view === 'agenda' && (
        <div className="p-4 sm:p-6 divide-y divide-stone-100">
          {agendaGroups.length > 0 ? (
            agendaGroups.map((group) => (
              <div
                key={group.iso}
                className="py-4 first:pt-0 last:pb-0 grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-3 sm:gap-6"
              >
                <div className="flex sm:flex-col items-baseline sm:items-start gap-2 sm:gap-0.5">
                  <span
                    className={`text-xs font-black uppercase tracking-wider ${
                      isToday(group.date) ? 'text-[#11171D]' : 'text-stone-500'
                    }`}
                  >
                    {format(group.date, 'EEE d MMM', { locale })}
                  </span>
                  {isToday(group.date) && (
                    <span className="px-2 py-0.5 rounded-full bg-[#FDE910] text-[#11171D] text-[9px] font-black uppercase tracking-wider">
                      {isEs ? 'Hoy' : 'Today'}
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  {group.items.map((res) => {
                    const space = spaceMap.get(res.space_id);
                    const member = memberMap.get(res.member_id);
                    const style = getEventStyle(res.status);
                    const s = new Date(res.start_time);
                    const e = new Date(res.end_time);

                    return (
                      <button
                        key={res.id}
                        type="button"
                        onClick={() => onSelectReservation(res)}
                        className="w-full text-left p-3.5 rounded-2xl bg-[#FBFBFA] hover:bg-white border border-stone-200/80 hover:border-[#11171D] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className={`size-2.5 rounded-full shrink-0 ${style.dot}`} />
                          <span className="font-mono text-xs font-bold text-[#11171D] tabular-nums shrink-0">
                            {format(s, 'HH:mm')} – {format(e, 'HH:mm')}
                          </span>
                          <span className="text-xs font-black text-[#11171D] truncate">
                            {space?.name || 'Espacio'}
                          </span>
                          <span className="text-xs text-stone-500 truncate hidden md:inline">
                            • {member?.name || member?.email || 'Cliente'}
                          </span>
                        </div>

                        <span
                          className={`self-start sm:self-auto px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${style.badge}`}
                        >
                          {res.status === 'pending'
                            ? isEs
                              ? 'Pendiente'
                              : 'Pending'
                            : res.status === 'cancelled'
                            ? isEs
                              ? 'Anulada'
                              : 'Cancelled'
                            : isEs
                            ? 'Confirmada'
                            : 'Confirmed'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          ) : (
            <div className="py-16 text-center space-y-3">
              <p className="text-xs font-black uppercase tracking-widest text-stone-400">
                {isEs
                  ? 'No hay reservas programadas en los próximos 30 días'
                  : 'No reservations scheduled in the next 30 days'}
              </p>
              <button
                type="button"
                onClick={() => triggerBook(currentDate, 9)}
                className="px-4 py-2.5 rounded-xl bg-[#11171D] text-[#FDE910] text-[11px] font-black uppercase tracking-wider border-none cursor-pointer"
              >
                + {isEs ? 'Crear reserva' : 'Create reservation'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ReuiEventCalendar;

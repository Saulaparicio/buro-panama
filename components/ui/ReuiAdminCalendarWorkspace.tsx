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
import { enUS, es } from 'date-fns/locale';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';
import { computeEndTime } from './ReuiBookingCalendar';
import { Member, Reservation, Space } from '../../types';

export interface ReuiAdminCalendarWorkspaceProps {
  reservations: Reservation[];
  spaces: Space[];
  members: Member[];
  selectedDate: string; // YYYY-MM-DD
  onSelectDate: (date: string) => void;
  filterStatus: string;
  onFilterStatusChange: (status: string) => void;
  onSelectReservation: (reservation: Reservation) => void;
  onQuickBookSlot: (payload: { date: string; startTime: string; endTime: string; spaceId?: string }) => void;
}

const SLOT_START_HOUR = 8;
const SLOT_END_HOUR = 18;
const SLOT_STEP_MINUTES = 30;

const buildTimeSlots = (): string[] => {
  const slots: string[] = [];
  for (let h = SLOT_START_HOUR; h <= SLOT_END_HOUR; h++) {
    for (let m = 0; m < 60; m += SLOT_STEP_MINUTES) {
      if (h === SLOT_END_HOUR && m > 0) break;
      slots.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    }
  }
  return slots;
};

export const ReuiAdminCalendarWorkspace: React.FC<ReuiAdminCalendarWorkspaceProps> = ({
  reservations,
  spaces,
  members,
  selectedDate,
  onSelectDate,
  filterStatus,
  onFilterStatusChange,
  onSelectReservation,
  onQuickBookSlot,
}) => {
  const { i18n } = useTranslation();
  const isEs = !i18n.language?.startsWith('en');
  const locale = isEs ? es : enUS;

  const parsedSelected = useMemo(() => {
    try {
      return selectedDate ? parseISO(selectedDate) : new Date();
    } catch {
      return new Date();
    }
  }, [selectedDate]);

  const [viewMonth, setViewMonth] = useState<Date>(() => startOfMonth(parsedSelected));
  const [selectedSpaceFilter, setSelectedSpaceFilter] = useState<string>('all');
  const [quickDuration, setQuickDuration] = useState<number>(1);

  const today = useMemo(() => startOfDay(new Date()), []);
  const timeSlots = useMemo(() => buildTimeSlots(), []);

  // Filtered reservations by status and optional space
  const visibleReservations = useMemo(() => {
    return reservations.filter((r) => {
      const statusOk = filterStatus === 'all' || r.status === filterStatus;
      const spaceOk = selectedSpaceFilter === 'all' || r.space_id === selectedSpaceFilter;
      return statusOk && spaceOk;
    });
  }, [reservations, filterStatus, selectedSpaceFilter]);

  // Index reservations by YYYY-MM-DD for fast calendar dot badges
  const reservationsByDay = useMemo(() => {
    const map = new Map<string, Reservation[]>();
    for (const r of visibleReservations) {
      const key = r.start_time.split('T')[0];
      const list = map.get(key) || [];
      list.push(r);
      map.set(key, list);
    }
    return map;
  }, [visibleReservations]);

  // Month grid days
  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(viewMonth), { weekStartsOn: isEs ? 1 : 0 });
    const end = endOfWeek(endOfMonth(viewMonth), { weekStartsOn: isEs ? 1 : 0 });
    return eachDayOfInterval({ start, end });
  }, [viewMonth, isEs]);

  const weekdayLabels = useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: isEs ? 1 : 0 });
    return Array.from({ length: 7 }, (_, i) =>
      format(addDays(start, i), 'EEEEEE', { locale }).toUpperCase()
    );
  }, [isEs, locale]);

  // Day's reservations sorted chronologically
  const dayReservations = useMemo(() => {
    const list = reservationsByDay.get(selectedDate) || [];
    return [...list].sort(
      (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
    );
  }, [reservationsByDay, selectedDate]);

  // Active (non-cancelled) intervals for slot occupancy checking
  const activeDayBookings = useMemo(() => {
    return dayReservations
      .filter((r) => r.status !== 'cancelled')
      .map((r) => ({
        reservation: r,
        start: new Date(r.start_time).getTime(),
        end: new Date(r.end_time).getTime(),
      }));
  }, [dayReservations]);

  const getSlotStatus = (slot: string) => {
    const [h, m] = slot.split(':').map(Number);
    const slotStart = new Date(
      parsedSelected.getFullYear(),
      parsedSelected.getMonth(),
      parsedSelected.getDate(),
      h,
      m,
      0,
      0
    ).getTime();
    const slotEnd = slotStart + quickDuration * 60 * 60 * 1000;
    const isPast = isSameDay(parsedSelected, today) && slotStart < Date.now() - 5 * 60 * 1000;

    // Count overlapping bookings
    const overlapping = activeDayBookings.filter(
      (b) => slotStart < b.end && slotEnd > b.start
    );

    // If a specific space is filtered, any overlap means that space is booked.
    // If "all" spaces are shown, a slot is still bookable unless all spaces are occupied.
    const isBlockedForSpace =
      selectedSpaceFilter !== 'all'
        ? overlapping.length > 0
        : spaces.length > 0 && overlapping.length >= spaces.length;

    return {
      isPast,
      isBlockedForSpace,
      overlapCount: overlapping.length,
      firstBooking: overlapping[0]?.reservation || null,
    };
  };

  const handlePickDate = (d: Date) => {
    const iso = format(d, 'yyyy-MM-dd');
    onSelectDate(iso);
    if (!isSameMonth(d, viewMonth)) {
      setViewMonth(startOfMonth(d));
    }
  };

  const monthTitle = format(viewMonth, 'MMMM yyyy', { locale });
  const selectedDayTitle = format(
    parsedSelected,
    isEs ? "EEEE, d 'de' MMMM yyyy" : 'EEEE, MMMM d, yyyy',
    { locale }
  );

  return (
    <div className="bg-white border border-stone-200/90 rounded-2xl sm:rounded-3xl shadow-sm overflow-hidden">
      {/* Top Toolbar: Space Filter + Status Filter */}
      <div className="px-4 sm:px-6 py-4 bg-[#FBFBFA] border-b border-stone-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Space selector pills / dropdown */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-[0.18em] text-stone-400 mr-1">
            {isEs ? 'Espacio' : 'Space'}
          </span>
          <select
            aria-label={isEs ? 'Filtrar por espacio' : 'Filter by space'}
            value={selectedSpaceFilter}
            onChange={(e) => setSelectedSpaceFilter(e.target.value)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-stone-200 text-xs font-bold text-[#11171D] focus:outline-none focus:border-[#11171D] transition-colors cursor-pointer"
          >
            <option value="all">
              {isEs ? `Todos los espacios (${spaces.length})` : `All spaces (${spaces.length})`}
            </option>
            {spaces.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} {s.price ? `• $${s.price}/hr` : ''}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => handlePickDate(today)}
            className={`min-h-[40px] px-3 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-colors cursor-pointer ${
              isSameDay(parsedSelected, today)
                ? 'bg-[#11171D] text-[#FDE910] border-[#11171D]'
                : 'bg-white text-stone-600 border-stone-200 hover:border-[#11171D]/40'
            }`}
          >
            {isEs ? 'Hoy' : 'Today'}
          </button>
          <button
            type="button"
            onClick={() => handlePickDate(addDays(today, 1))}
            className={`min-h-[40px] px-3 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-colors cursor-pointer ${
              isSameDay(parsedSelected, addDays(today, 1))
                ? 'bg-[#11171D] text-[#FDE910] border-[#11171D]'
                : 'bg-white text-stone-600 border-stone-200 hover:border-[#11171D]/40'
            }`}
          >
            {isEs ? 'Mañana' : 'Tomorrow'}
          </button>
        </div>

        {/* Status Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: isEs ? 'Todas' : 'All' },
            { id: 'confirmed', label: isEs ? 'Confirmadas' : 'Confirmed' },
            { id: 'pending', label: isEs ? 'Pendientes' : 'Pending' },
            { id: 'cancelled', label: isEs ? 'Anuladas' : 'Cancelled' },
          ].map((st) => {
            const active = filterStatus === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onFilterStatusChange(st.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border cursor-pointer ${
                  active
                    ? 'bg-[#11171D] text-[#FDE910] border-[#11171D]'
                    : 'bg-white text-stone-500 border-stone-200 hover:text-[#11171D]'
                }`}
              >
                {st.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split ReUI Grid: Left = Month Calendar, Right = Selected Day Agenda + 1-Click Booking Slots */}
      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] divide-y lg:divide-y-0 lg:divide-x divide-stone-200/80">
        {/* LEFT PANE: ReUI Monthly Calendar */}
        <div className="p-4 sm:p-6 flex flex-col justify-between bg-white">
          <div>
            {/* Month Header */}
            <div className="flex items-center justify-between mb-4">
              <button
                type="button"
                aria-label={isEs ? 'Mes anterior' : 'Previous month'}
                onClick={() => setViewMonth((m) => subMonths(m, 1))}
                className="size-10 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Icon name="chevron_left" className="!text-lg" />
              </button>

              <span className="text-sm font-black uppercase tracking-wider text-[#11171D] capitalize font-display">
                {monthTitle}
              </span>

              <button
                type="button"
                aria-label={isEs ? 'Mes siguiente' : 'Next month'}
                onClick={() => setViewMonth((m) => addMonths(m, 1))}
                className="size-10 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Icon name="chevron_right" className="!text-lg" />
              </button>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 gap-1 mb-2">
              {weekdayLabels.map((lbl, idx) => (
                <div
                  key={`${lbl}-${idx}`}
                  className="text-center text-[10px] font-black uppercase tracking-wider text-stone-400 py-1.5"
                >
                  {lbl}
                </div>
              ))}
            </div>

            {/* Day Grid */}
            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((day) => {
                const iso = format(day, 'yyyy-MM-dd');
                const inMonth = isSameMonth(day, viewMonth);
                const selected = isSameDay(day, parsedSelected);
                const todayFlag = isToday(day);
                const past = isBefore(startOfDay(day), today);
                const dayItems = reservationsByDay.get(iso) || [];
                const activeCount = dayItems.filter((r) => r.status !== 'cancelled').length;
                const hasPending = dayItems.some((r) => r.status === 'pending');

                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => handlePickDate(day)}
                    className={`relative min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-bold tabular-nums transition-all border cursor-pointer ${
                      selected
                        ? 'bg-[#11171D] text-[#FDE910] border-[#11171D] shadow-sm font-black'
                        : todayFlag
                        ? 'bg-[#FDE910]/20 text-[#11171D] border-[#FDE910] font-black'
                        : !inMonth
                        ? 'bg-transparent text-stone-300 border-transparent hover:bg-stone-50'
                        : past
                        ? 'bg-transparent text-stone-400 border-transparent hover:bg-stone-50 hover:text-stone-700'
                        : 'bg-white text-stone-800 border-transparent hover:bg-stone-100 hover:border-stone-200'
                    }`}
                  >
                    <span>{format(day, 'd')}</span>
                    {activeCount > 0 && (
                      <span className="flex items-center gap-0.5">
                        <span
                          className={`size-1.5 rounded-full ${
                            selected
                              ? 'bg-[#FDE910]'
                              : hasPending
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                          }`}
                        />
                        {activeCount > 1 && (
                          <span
                            className={`text-[8px] font-black leading-none ${
                              selected ? 'text-[#FDE910]/90' : 'text-stone-400'
                            }`}
                          >
                            {activeCount}
                          </span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Legend + Quick Action Footer */}
          <div className="mt-6 pt-4 border-t border-stone-100 space-y-3">
            <div className="flex items-center justify-between text-[10px] font-bold text-stone-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-500" />
                {isEs ? 'Confirmadas' : 'Confirmed'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-amber-500" />
                {isEs ? 'Pendientes' : 'Pending'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[#FDE910] border border-[#11171D]/30" />
                {isEs ? 'Hoy' : 'Today'}
              </span>
            </div>

            <button
              type="button"
              onClick={() =>
                onQuickBookSlot({
                  date: selectedDate,
                  startTime: '09:00',
                  endTime: computeEndTime('09:00', quickDuration),
                  spaceId: selectedSpaceFilter !== 'all' ? selectedSpaceFilter : undefined,
                })
              }
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#11171D] hover:bg-stone-800 text-[#FDE910] text-[11px] font-black uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-colors border-none cursor-pointer"
            >
              <Icon name="add_circle" className="!text-base" />
              {isEs ? 'Programar este día' : 'Book this day'}
            </button>
          </div>
        </div>

        {/* RIGHT PANE: Day Agenda + ReUI 1-Click Available Time Slots */}
        <div className="p-4 sm:p-6 bg-[#FBFBFA]/50 flex flex-col gap-6">
          {/* Selected Day Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-stone-200/80">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-stone-400">
                {isEs ? 'Agenda del Día' : 'Daily Schedule'}
              </p>
              <h2 className="text-lg sm:text-xl font-black text-[#11171D] capitalize font-display">
                {selectedDayTitle}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-[11px] font-black text-[#11171D] tabular-nums">
                {dayReservations.length}{' '}
                {dayReservations.length === 1
                  ? isEs
                    ? 'reserva'
                    : 'booking'
                  : isEs
                  ? 'reservas'
                  : 'bookings'}
              </span>
            </div>
          </div>

          {/* Section 1: 1-Click ReUI Available Time Slots */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Icon name="schedule" className="text-[#11171D] !text-base" />
                <span className="text-[11px] font-black uppercase tracking-[0.14em] text-[#11171D]">
                  {isEs ? 'Reservar en 1 Clic — Bloques Disponibles' : '1-Click Booking — Available Slots'}
                </span>
              </div>

              {/* Quick Duration Pills */}
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-bold text-stone-400 mr-1">
                  {isEs ? 'Duración:' : 'Duration:'}
                </span>
                {[1, 2, 3, 4].map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => setQuickDuration(hrs)}
                    className={`min-h-[30px] px-2.5 rounded-lg text-[10px] font-black tabular-nums border transition-colors cursor-pointer ${
                      quickDuration === hrs
                        ? 'bg-[#11171D] text-[#FDE910] border-[#11171D]'
                        : 'bg-white text-stone-600 border-stone-200 hover:border-[#11171D]/40'
                    }`}
                  >
                    {hrs}h
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-7 gap-2">
              {timeSlots.map((slot) => {
                const { isPast, isBlockedForSpace, overlapCount, firstBooking } = getSlotStatus(slot);
                const disabled = isPast || isBlockedForSpace;

                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={disabled && !firstBooking}
                    onClick={() => {
                      if (isBlockedForSpace && firstBooking) {
                        onSelectReservation(firstBooking);
                        return;
                      }
                      if (isPast) return;
                      onQuickBookSlot({
                        date: selectedDate,
                        startTime: slot,
                        endTime: computeEndTime(slot, quickDuration),
                        spaceId: selectedSpaceFilter !== 'all' ? selectedSpaceFilter : undefined,
                      });
                    }}
                    title={
                      isBlockedForSpace
                        ? isEs
                          ? 'Horario ocupado — clic para ver reserva'
                          : 'Booked — click to inspect'
                        : isPast
                        ? isEs
                          ? 'Horario pasado'
                          : 'Past time'
                        : isEs
                        ? `Reservar ${slot} — ${computeEndTime(slot, quickDuration)}`
                        : `Book ${slot} — ${computeEndTime(slot, quickDuration)}`
                    }
                    className={`min-h-[42px] px-2 py-2 rounded-xl border text-xs font-mono font-bold tabular-nums flex flex-col items-center justify-center transition-all ${
                      isBlockedForSpace
                        ? 'bg-stone-100 text-stone-400 border-stone-200/80 line-through cursor-pointer hover:bg-stone-200/70'
                        : isPast
                        ? 'bg-stone-50 text-stone-300 border-stone-100 cursor-not-allowed'
                        : 'bg-white text-[#11171D] border-stone-200 hover:bg-[#11171D] hover:text-[#FDE910] hover:border-[#11171D] cursor-pointer shadow-2xs'
                    }`}
                  >
                    <span>{slot}</span>
                    {!isBlockedForSpace && overlapCount > 0 && selectedSpaceFilter === 'all' && (
                      <span className="text-[8px] font-sans font-black text-amber-600 leading-none mt-0.5">
                        {overlapCount} {isEs ? 'en uso' : 'busy'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: Scheduled Reservations for Selected Day */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Icon name="event_note" className="text-[#11171D] !text-base" />
                <span className="text-[11px] font-black uppercase tracking-[0.14em] text-[#11171D]">
                  {isEs ? 'Reservas Programadas' : 'Scheduled Reservations'}
                </span>
              </div>
            </div>

            {dayReservations.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {dayReservations.map((res) => {
                  const space = spaces.find((s) => s.id === res.space_id);
                  const member = members.find((m) => m.id === res.member_id);
                  const start = new Date(res.start_time);
                  const end = new Date(res.end_time);
                  const isPending = res.status === 'pending';
                  const isCancelled = res.status === 'cancelled';

                  return (
                    <button
                      key={res.id}
                      type="button"
                      onClick={() => onSelectReservation(res)}
                      className="text-left p-4 rounded-2xl bg-white border border-stone-200/90 hover:border-[#11171D] shadow-2xs hover:shadow-md transition-all flex flex-col gap-2.5 cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#11171D] bg-[#FBFBFA] border border-stone-200/80 px-2.5 py-1 rounded-lg tabular-nums">
                          {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })} —{' '}
                          {end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider ${
                            isPending
                              ? 'bg-amber-50 text-amber-700 border border-amber-200/60'
                              : isCancelled
                              ? 'bg-rose-50 text-rose-700 border border-rose-200/60'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                          }`}
                        >
                          {isPending
                            ? isEs
                              ? 'Pendiente'
                              : 'Pending'
                            : isCancelled
                            ? isEs
                              ? 'Anulada'
                              : 'Cancelled'
                            : isEs
                            ? 'Confirmada'
                            : 'Confirmed'}
                        </span>
                      </div>

                      <div>
                        <p className="text-sm font-black text-[#11171D] group-hover:underline leading-snug">
                          {space?.name || (isEs ? 'Espacio' : 'Space')}
                        </p>
                        <p className="text-xs font-medium text-stone-500 truncate mt-0.5">
                          {member?.name || member?.email || (isEs ? 'Cliente' : 'Client')}
                          {res.reference_code ? (
                            <span className="font-mono text-[10px] text-stone-400 ml-1.5">
                              #{res.reference_code}
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="py-10 px-6 rounded-2xl bg-white border border-dashed border-stone-200 text-center space-y-2">
                <p className="text-xs font-black text-stone-500 uppercase tracking-wider">
                  {isEs ? 'Sin reservas para esta fecha' : 'No reservations for this date'}
                </p>
                <p className="text-xs text-stone-400">
                  {isEs
                    ? 'Haz clic en cualquier bloque horario arriba para agendar al instante.'
                    : 'Click any available time slot above to book immediately.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReuiAdminCalendarWorkspace;

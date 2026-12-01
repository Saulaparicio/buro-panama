import React, { useState, useEffect } from 'react';
import { supabase, sendReservationEmail, sendAlertEmail } from '../supabase';
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameDay,
  isToday,
  startOfWeek,
  endOfWeek,
  parseISO
} from 'date-fns';
import { es } from 'date-fns/locale';
import { toast } from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { useTenant } from '../contexts/TenantContext';
import { Icon } from '../components/ui/Icon';
import { LabeledProgressIndicator } from '../components/ui/LabeledProgressIndicator';

type UserRole = 'admin' | 'member' | 'staff';

interface Space {
  id: string;
  name: string;
  type?: 'desk' | 'office' | 'meeting' | 'studio' | string;
  capacity?: number;
  price?: number;
  images?: string[];
  description?: string;
  features?: string[];
}

interface ReservationsProps {
  role: UserRole;
}

const getReservationDate = (res: any): Date | null => {
  const raw = res?.start_time || res?.date;
  if (!raw) return null;
  try {
    const parsed = typeof raw === 'string' ? parseISO(raw) : new Date(raw);
    return isNaN(parsed.getTime()) ? null : parsed;
  } catch {
    return null;
  }
};

const formatReservationTime = (start?: string, end?: string) => {
  if (!start) return 'Horario por confirmar';
  try {
    const s = start.includes('T') ? format(parseISO(start), 'hh:mm a') : start;
    const e = end ? (end.includes('T') ? format(parseISO(end), 'hh:mm a') : end) : '';
    return e ? `${s} — ${e}` : s;
  } catch {
    return `${start}${end ? ' — ' + end : ''}`;
  }
};

const Reservations: React.FC<ReservationsProps> = ({ role }) => {
  const navigate = useNavigate();
  const { tenant } = useTenant();
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [reservations, setReservations] = useState<any[]>([]);
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [spaceTypeFilter, setSpaceTypeFilter] = useState<string>('all');

  // Booking Modal State
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [bookingSpaceId, setBookingSpaceId] = useState<string>('');
  const [bookingDate, setBookingDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const [bookingStartTime, setBookingStartTime] = useState<string>('09:00');
  const [bookingEndTime, setBookingEndTime] = useState<string>('11:00');
  const [bookingNotes, setBookingNotes] = useState<string>('');
  const [isSubmittingBooking, setIsSubmittingBooking] = useState(false);

  // Selected Detail Modal
  const [activeReservation, setActiveReservation] = useState<any | null>(null);

  useEffect(() => {
    if (tenant) {
      fetchData();
    }
  }, [currentMonth, tenant]);

  const fetchData = async () => {
    if (!tenant) return;
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/login');
        return;
      }
      setCurrentUser(user);

      const [spacesRes, reservationsRes] = await Promise.all([
        supabase.from('spaces').select('*').eq('tenant_id', tenant.id).order('name'),
        role === 'admin'
          ? supabase.from('reservations').select('*, space:spaces(*), profile:profiles(*)').eq('tenant_id', tenant.id).order('start_time', { ascending: false })
          : supabase.from('reservations').select('*, space:spaces(*)').eq('member_id', user.id).eq('tenant_id', tenant.id).order('start_time', { ascending: false })
      ]);

      if (spacesRes.error) throw spacesRes.error;
      if (reservationsRes.error) throw reservationsRes.error;

      const loadedSpaces = spacesRes.data || [];
      setSpaces(loadedSpaces);
      setReservations(reservationsRes.data || []);

      if (loadedSpaces.length > 0 && !bookingSpaceId) {
        setBookingSpaceId(loadedSpaces[0].id);
      }
    } catch (err: any) {
      toast.error('Error al cargar datos: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenBooking = (targetDate?: Date) => {
    const d = targetDate || selectedDate || new Date();
    setBookingDate(format(d, 'yyyy-MM-dd'));
    if (spaces.length > 0 && !bookingSpaceId) {
      setBookingSpaceId(spaces[0].id);
    }
    setIsBookingModalOpen(true);
  };

  const handleCreateReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !currentUser) return;
    if (!bookingSpaceId) {
      toast.error('Por favor selecciona un espacio');
      return;
    }

    try {
      setIsSubmittingBooking(true);
      const startDateTime = new Date(`${bookingDate}T${bookingStartTime}:00`);
      const endDateTime = new Date(`${bookingDate}T${bookingEndTime}:00`);

      if (isNaN(startDateTime.getTime()) || isNaN(endDateTime.getTime())) {
        toast.error('Fecha u horario no válidos');
        return;
      }

      if (endDateTime <= startDateTime) {
        toast.error('La hora de fin debe ser posterior a la hora de inicio');
        return;
      }

      // Check availability using Supabase RPC if exists
      const { data: isAvailable, error: checkError } = await supabase.rpc('check_space_availability', {
        p_space_id: bookingSpaceId,
        p_start_time: startDateTime.toISOString(),
        p_end_time: endDateTime.toISOString()
      });

      if (!checkError && isAvailable === false) {
        toast.error('El espacio ya se encuentra reservado en ese horario. Por favor selecciona otro bloque.');
        return;
      }

      const refCode = `RES-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

      const { data, error } = await supabase.from('reservations').insert([{
        tenant_id: tenant.id,
        member_id: currentUser.id,
        space_id: bookingSpaceId,
        start_time: startDateTime.toISOString(),
        end_time: endDateTime.toISOString(),
        status: 'confirmed',
        reference_code: refCode,
        notes: bookingNotes.trim() || null
      }]).select('*, space:spaces(*)');

      if (error) throw error;

      const bookedSpace = spaces.find(s => s.id === bookingSpaceId);
      const formattedSlot = `${format(startDateTime, "EEEE d 'de' MMMM yyyy", { locale: es })} • ${bookingStartTime} - ${bookingEndTime}`;

      if (currentUser.email) {
        sendReservationEmail({
          to: currentUser.email,
          memberName: currentUser.user_metadata?.name || currentUser.email.split('@')[0],
          spaceName: bookedSpace?.name || 'Espacio Buró',
          reservationDate: formattedSlot,
          referenceCode: refCode,
          notes: bookingNotes.trim() || undefined,
          tenantId: tenant.id
        }).catch(err => console.error('Member reservation confirmation email error:', err));
      }

      sendAlertEmail({
        notifyAdmin: true,
        alertCategory: 'NUEVA RESERVA DE ESPACIO',
        alertTitle: `Reserva Confirmada (${refCode})`,
        alertMessage: `Un socio ha programado una nueva reserva desde el portal de miembros.`,
        details: [
          { label: 'Socio', value: currentUser.email || 'Socio' },
          { label: 'Espacio', value: bookedSpace?.name || 'Espacio' },
          { label: 'Horario', value: formattedSlot },
          { label: 'Código', value: refCode }
        ],
        tenantId: tenant.id
      }).catch(err => console.error('Admin reservation alert error:', err));

      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#FDE910', '#11171D', '#FFFFFF']
      });

      toast.success(`¡Reserva confirmada! Código: ${refCode}`);
      setIsBookingModalOpen(false);
      setBookingNotes('');
      await fetchData();
    } catch (err: any) {
      toast.error('Error al registrar reserva: ' + err.message);
    } finally {
      setIsSubmittingBooking(false);
    }
  };

  const handleMoveReservation = async (id: string, newDate: Date) => {
    try {
      const currentRes = reservations.find(r => r.id === id);
      const prevDate = currentRes ? getReservationDate(currentRes) : null;

      const newStartTime = new Date(newDate);
      if (prevDate) {
        newStartTime.setHours(prevDate.getHours(), prevDate.getMinutes(), prevDate.getSeconds(), 0);
      } else {
        newStartTime.setHours(9, 0, 0, 0);
      }

      let newEndTimeIso: string | null = null;
      if (currentRes?.end_time && prevDate) {
        try {
          const prevEndTime = parseISO(currentRes.end_time);
          if (!isNaN(prevEndTime.getTime())) {
            const durationMs = prevEndTime.getTime() - prevDate.getTime();
            const newEndTime = new Date(newStartTime.getTime() + Math.max(durationMs, 30 * 60 * 1000));
            newEndTimeIso = newEndTime.toISOString();
          }
        } catch {
          // fallback
        }
      }

      const newStartIso = newStartTime.toISOString();

      setReservations(prev => prev.map(res =>
        res.id === id ? { ...res, start_time: newStartIso, end_time: newEndTimeIso || res.end_time } : res
      ));

      const updatePayload: Record<string, any> = { start_time: newStartIso };
      if (newEndTimeIso) {
        updatePayload.end_time = newEndTimeIso;
      }

      const { error } = await supabase
        .from('reservations')
        .update(updatePayload)
        .eq('id', id)
        .eq('tenant_id', tenant?.id);

      if (error) throw error;
      toast.success('Reserva reprogramada para el ' + format(newDate, 'dd/MM'));
      fetchData();
    } catch (err: any) {
      toast.error('Error al mover reserva: ' + err.message);
      fetchData();
    }
  };

  const handleCancelReservation = async (id: string) => {
    if (!window.confirm('¿Confirmas la anulación de esta reserva de espacio?')) return;

    try {
      const { error } = await supabase
        .from('reservations')
        .update({ status: 'cancelled' })
        .eq('id', id)
        .eq('tenant_id', tenant?.id);

      if (error) throw error;
      toast.success('Reserva anulada con éxito');
      setActiveReservation(null);
      fetchData();
    } catch (err: any) {
      toast.error('Error: ' + err.message);
    }
  };

  const filteredReservations = reservations.filter(res => {
    if (statusFilter !== 'all' && res.status !== statusFilter) return false;
    if (spaceTypeFilter !== 'all' && res.space?.type !== spaceTypeFilter) return false;
    return true;
  });

  const getDayReservations = (date: Date) => {
    return filteredReservations.filter(res => {
      const resDate = getReservationDate(res);
      return resDate ? isSameDay(resDate, date) : false;
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'text-emerald-800 bg-emerald-50 border border-emerald-200/80';
      case 'pending':
        return 'text-amber-800 bg-amber-50 border border-amber-200/80';
      case 'cancelled':
        return 'text-rose-800 bg-rose-50 border border-rose-200/80';
      default:
        return 'text-stone-700 bg-stone-100 border border-stone-200';
    }
  };

  const selectedSpace = spaces.find(s => s.id === bookingSpaceId);
  const dailyFocusReservations = getDayReservations(selectedDate);

  const renderCalendar = () => {
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start, end });

    return (
      <div className="grid grid-cols-7 gap-px bg-stone-200 rounded-2xl overflow-hidden border border-stone-200 shadow-sm animate-fade">
        {['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'].map(d => (
          <div key={d} className="bg-stone-50 py-2 sm:py-3 text-center text-[9px] sm:text-[10px] text-stone-600 font-black tracking-wider sm:tracking-[0.2em]">{d}</div>
        ))}
        {days.map((day, idx) => {
          const dayRes = getDayReservations(day);
          const isSelected = isSameDay(day, selectedDate);
          const isTodayDay = isToday(day);
          const isCurrentMonth = day.getMonth() === currentMonth.getMonth();

          return (
            <div
              key={idx}
              onClick={() => setSelectedDate(day)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const resId = e.dataTransfer.getData('resId');
                if (resId) handleMoveReservation(resId, day);
              }}
              className={`min-h-[72px] sm:min-h-[135px] p-1.5 sm:p-3 transition-all duration-200 cursor-pointer group relative flex flex-col justify-between ${
                isSelected
                  ? 'bg-[#11171D] text-white shadow-inner ring-2 ring-inset ring-[#FDE910]/40'
                  : isCurrentMonth
                    ? 'bg-white hover:bg-stone-50 text-stone-900'
                    : 'bg-stone-50/60 opacity-40 text-stone-400'
              }`}
            >
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className={`text-xs font-black tracking-widest ${
                    isSelected ? 'text-white' : isTodayDay ? 'text-[#11171D] underline decoration-2 underline-offset-4' : 'text-stone-700'
                  }`}>
                    {format(day, 'd')}
                  </span>
                  
                  <div className="flex items-center gap-1">
                    {dayRes.length > 0 && (
                      <span className={`size-2 rounded-full ${isSelected ? 'bg-[#FDE910]' : 'bg-[#11171D]'}`} />
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenBooking(day);
                      }}
                      title="Reservar en este día"
                      className={`size-5 rounded flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity ${
                        isSelected ? 'bg-white/20 text-white hover:bg-white/30' : 'bg-stone-100 text-stone-700 hover:bg-[#11171D] hover:text-[#FDE910]'
                      }`}
                    >
                      <Icon name="add" className="!text-xs" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  {dayRes.slice(0, 2).map(res => (
                    <div
                      key={res.id}
                      draggable={res.status !== 'cancelled'}
                      onDragStart={(e) => e.dataTransfer.setData('resId', res.id)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveReservation(res);
                      }}
                      className={`text-[9px] px-2 py-1 rounded truncate font-bold uppercase tracking-wider cursor-pointer active:opacity-50 transition-colors ${
                        isSelected
                          ? 'bg-white/10 text-stone-100 hover:bg-white/20'
                          : 'bg-stone-100 text-stone-800 hover:bg-stone-200'
                      }`}
                    >
                      {res.space?.name || 'ESPACIO'}
                    </div>
                  ))}
                  {dayRes.length > 2 && (
                    <p className={`text-[8px] font-black uppercase text-center pt-0.5 ${isSelected ? 'text-stone-300' : 'text-stone-500'}`}>
                      +{dayRes.length - 2} ADICIONALES
                    </p>
                  )}
                </div>
              </div>

              {dayRes.length === 0 && isSelected && (
                <div className="text-[9px] text-stone-400 font-medium italic pb-1">
                  Sin reservas
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-8 animate-fade pb-24 max-w-7xl mx-auto">
      {/* Editorial Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="size-10 bg-[#11171D] text-[#FDE910] rounded-xl flex items-center justify-center shadow-md">
              <Icon name="calendar_month" className="!text-xl" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-[0.25em] text-stone-400">Bureau Management</span>
              <h1 className="text-xl md:text-2xl font-black tracking-tight text-[#11171D] uppercase leading-none">Reservas & Agenda</h1>
            </div>
          </div>
          <p className="text-xs md:text-sm font-medium text-stone-500 leading-relaxed max-w-xl">
            Programa tus salas de juntas, ateliers privados y estaciones con confirmación inmediata en Buró Panamá.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => handleOpenBooking()}
            className="px-6 py-3 bg-[#11171D] text-white hover:bg-black rounded-xl text-xs font-bold uppercase tracking-wider shadow-md hover:scale-[1.02] transition-all flex items-center gap-2 group"
          >
            <Icon name="add" className="!text-sm text-[#FDE910] group-hover:rotate-90 transition-transform duration-300" />
            <span>Nueva Reserva</span>
          </button>

          <div className="flex bg-stone-100 p-1 rounded-xl border border-stone-200 shadow-sm">
            <button
              onClick={() => setView('calendar')}
              title="Vista Calendario"
              className={`px-4 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 text-xs ${
                view === 'calendar' ? 'bg-white text-stone-900 shadow-sm font-bold' : 'text-stone-400 hover:text-stone-700'
              }`}
            >
              <Icon name="calendar_view_month" className="!text-base" />
              <span className="hidden sm:inline">Mes</span>
            </button>
            <button
              onClick={() => setView('list')}
              title="Vista Lista"
              className={`px-4 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 text-xs ${
                view === 'list' ? 'bg-white text-stone-900 shadow-sm font-bold' : 'text-stone-400 hover:text-stone-700'
              }`}
            >
              <Icon name="view_list" className="!text-base" />
              <span className="hidden sm:inline">Lista</span>
            </button>
          </div>
        </div>
      </header>

      {/* Controls: Date Switcher & Double Filters */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        {/* Month Selector */}
        <div className="w-full sm:w-auto flex items-center justify-between sm:justify-start gap-2 sm:gap-3 bg-white p-1.5 rounded-xl border border-stone-200 shadow-sm">
          <button
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
            className="size-9 shrink-0 rounded-lg border border-stone-200/70 bg-stone-50 text-stone-700 flex items-center justify-center hover:bg-stone-100 transition-all"
            title="Mes anterior"
          >
            <Icon name="chevron_left" className="!text-lg" />
          </button>
          <h2 className="text-xs sm:text-base font-black uppercase tracking-wider text-[#11171D] flex-1 sm:min-w-[180px] text-center truncate">
            {format(currentMonth, 'MMMM yyyy', { locale: es })}
          </h2>
          <button
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            className="size-9 shrink-0 rounded-lg border border-stone-200/70 bg-stone-50 text-stone-700 flex items-center justify-center hover:bg-stone-100 transition-all"
            title="Mes siguiente"
          >
            <Icon name="chevron_right" className="!text-lg" />
          </button>
          <button
            onClick={() => {
              setCurrentMonth(new Date());
              setSelectedDate(new Date());
            }}
            className="px-2.5 sm:px-3 py-1.5 shrink-0 text-[10px] font-black uppercase tracking-wider bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg transition-colors"
          >
            Hoy
          </button>
        </div>

        {/* Status Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {['all', 'confirmed', 'pending', 'cancelled'].map(status => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-4 py-2 rounded-xl font-bold uppercase text-[10px] tracking-wider transition-all border whitespace-nowrap ${
                statusFilter === status
                  ? 'bg-[#11171D] text-white border-[#11171D] shadow-sm'
                  : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
              }`}
            >
              {status === 'all' ? 'Ver Todo' : status === 'confirmed' ? 'Confirmadas' : status === 'pending' ? 'Pendientes' : 'Canceladas'}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid: View + Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Main View Area */}
        <div className="lg:col-span-8 space-y-6">
          {loading ? (
            <div className="h-[480px] flex items-center justify-center bg-white rounded-2xl border border-stone-200 shadow-sm">
              <LabeledProgressIndicator labels={['Sincronizando agenda...', 'Verificando espacios disponibles...']} intervalMs={1200} />
            </div>
          ) : view === 'calendar' ? (
            renderCalendar()
          ) : (
            <div className="space-y-4">
              {filteredReservations.length === 0 ? (
                <div className="py-20 text-center space-y-4 bg-white rounded-2xl border border-stone-200 shadow-sm">
                  <div className="size-16 rounded-full bg-stone-100 flex items-center justify-center mx-auto text-stone-400">
                    <Icon name="event_busy" className="!text-3xl" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-stone-800">Sin registros en este periodo</h3>
                    <p className="text-xs text-stone-500 max-w-sm mx-auto">No hay reservas que coincidan con los filtros seleccionados.</p>
                  </div>
                  <button
                    onClick={() => handleOpenBooking()}
                    className="px-5 py-2.5 bg-[#11171D] text-white rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-black transition-all"
                  >
                    Crear Nueva Reserva
                  </button>
                </div>
              ) : (
                filteredReservations.map(res => {
                  const resDate = getReservationDate(res);
                  return (
                    <div
                      key={res.id}
                      draggable={res.status !== 'cancelled'}
                      onDragStart={(e) => e.dataTransfer.setData('resId', res.id)}
                      onClick={() => setActiveReservation(res)}
                      className={`bg-white border border-stone-200/90 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm hover:shadow-md hover:border-stone-300 transition-all cursor-pointer ${
                        res.status === 'cancelled' ? 'opacity-60 bg-stone-50/60' : ''
                      }`}
                    >
                      <div className="flex items-center gap-5">
                        <div className="size-16 rounded-xl bg-stone-100 border border-stone-200 flex flex-col items-center justify-center text-stone-900 shrink-0">
                          <span className="text-[9px] font-black uppercase tracking-widest text-stone-500">
                            {resDate ? format(resDate, 'MMM', { locale: es }) : 'N/A'}
                          </span>
                          <span className="text-2xl font-black tracking-tight leading-none text-[#11171D]">
                            {resDate ? format(resDate, 'dd') : '--'}
                          </span>
                        </div>
                        <div>
                          <div className="flex items-center gap-3 mb-1">
                            <h3 className="text-sm sm:text-base font-bold text-stone-900">{res.space?.name || 'Estación de Trabajo'}</h3>
                            <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${getStatusColor(res.status)}`}>
                              {res.status}
                            </span>
                          </div>
                          <p className="text-xs text-stone-500 font-medium flex items-center gap-1.5">
                            <Icon name="schedule" className="!text-sm text-stone-400" />
                            <span>{formatReservationTime(res.start_time, res.end_time)}</span>
                            {res.reference_code && (
                              <>
                                <span className="text-stone-300">•</span>
                                <span className="font-mono text-[11px] text-stone-600">{res.reference_code}</span>
                              </>
                            )}
                          </p>
                          {res.notes && (
                            <p className="text-xs text-stone-400 italic mt-1 line-clamp-1">{res.notes}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        {role === 'admin' && res.profile && (
                          <div className="text-right hidden sm:block">
                            <p className="text-[9px] text-stone-400 uppercase tracking-wider font-bold">Reservado por</p>
                            <p className="text-xs font-bold text-stone-900">{res.profile.name || 'Miembro'}</p>
                          </div>
                        )}
                        {res.status !== 'cancelled' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCancelReservation(res.id);
                            }}
                            className="size-9 rounded-xl border border-stone-200 text-stone-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 flex items-center justify-center transition-all"
                            title="Anular Reserva"
                          >
                            <Icon name="close" className="!text-base" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Sidebar: Daily Focus & Protocols */}
        <div className="lg:col-span-4 space-y-6">
          {/* Daily Schedule Card */}
          <div className="bg-white border border-stone-200/90 rounded-2xl p-6 md:p-8 space-y-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">Agenda del Día</span>
                <h3 className="text-base font-black uppercase tracking-tight text-[#11171D]">
                  {format(selectedDate, "eeee d 'de' MMMM", { locale: es })}
                </h3>
              </div>
              <button
                onClick={() => handleOpenBooking(selectedDate)}
                className="size-8 rounded-lg bg-[#11171D] text-[#FDE910] flex items-center justify-center hover:scale-105 transition-all shadow-sm"
                title="Reservar para esta fecha"
              >
                <Icon name="add" className="!text-sm" />
              </button>
            </div>

            <div className="space-y-3 pt-2 border-t border-stone-100">
              {dailyFocusReservations.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <div className="size-10 rounded-full bg-stone-100 text-stone-400 flex items-center justify-center mx-auto">
                    <Icon name="event_available" className="!text-xl" />
                  </div>
                  <p className="text-xs text-stone-500 font-medium">No tienes reservas activas para esta fecha.</p>
                  <button
                    onClick={() => handleOpenBooking(selectedDate)}
                    className="inline-block text-xs font-bold text-[#11171D] hover:underline"
                  >
                    + Reservar este día
                  </button>
                </div>
              ) : (
                dailyFocusReservations.map(res => (
                  <div
                    key={res.id}
                    onClick={() => setActiveReservation(res)}
                    className="p-3.5 rounded-xl border border-stone-200/70 hover:border-stone-400 bg-stone-50/50 hover:bg-white transition-all cursor-pointer relative pl-4 before:absolute before:left-0 before:top-2 before:bottom-2 before:w-1 before:bg-[#11171D] before:rounded-full"
                  >
                    <div className="flex justify-between items-start gap-2 mb-1">
                      <p className="text-xs font-black uppercase text-stone-900 leading-tight">
                        {res.space?.name || 'Espacio'}
                      </p>
                      <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full ${getStatusColor(res.status)}`}>
                        {res.status}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-stone-600 flex items-center gap-1.5">
                      <Icon name="schedule" className="!text-xs text-stone-400" />
                      {formatReservationTime(res.start_time, res.end_time)}
                    </p>
                  </div>
                ))
              )}
            </div>

            <button
              onClick={() => handleOpenBooking(selectedDate)}
              className="w-full py-3.5 bg-[#11171D] text-white hover:bg-black rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2"
            >
              <Icon name="add" className="!text-xs text-[#FDE910]" />
              Reservar Espacio
            </button>
          </div>

          {/* Protocols / Space Info Card */}
          <div className="p-6 bg-white rounded-2xl border border-stone-200/90 space-y-4 shadow-sm">
            <div className="flex items-center gap-2">
              <Icon name="verified" className="!text-base text-stone-600" />
              <p className="text-xs text-stone-700 font-bold uppercase tracking-wider">Políticas de Bureau</p>
            </div>
            <div className="space-y-3 text-xs text-stone-500 leading-relaxed">
              <div className="flex gap-2.5">
                <span className="size-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                <p><strong className="text-stone-800">Confirmación Instantánea:</strong> Espacio garantizado al momento con tus créditos de socio.</p>
              </div>
              <div className="flex gap-2.5">
                <span className="size-2 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                <p><strong className="text-stone-800">Cancelaciones:</strong> Libera tu reserva con al menos 2 horas de anticipación para reembolsar créditos.</p>
              </div>
              <div className="flex gap-2.5">
                <span className="size-2 rounded-full bg-[#11171D] mt-1.5 shrink-0" />
                <p><strong className="text-stone-800">Reagendamiento:</strong> Puedes arrastrar cualquier bloque en el calendario hacia una nueva fecha.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL: Nueva Reserva */}
      {isBookingModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade">
          <div className="bg-white rounded-3xl max-w-xl w-full border border-stone-200 shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-6 sm:p-8 border-b border-stone-100 flex items-center justify-between bg-stone-50/60">
              <div className="flex items-center gap-3">
                <div className="size-10 bg-[#11171D] text-[#FDE910] rounded-xl flex items-center justify-center shadow-sm">
                  <Icon name="add_circle" className="!text-xl" />
                </div>
                <div>
                  <h3 className="text-lg font-black uppercase text-[#11171D]">Nueva Reserva de Espacio</h3>
                  <p className="text-xs text-stone-500 font-medium">Buró Panamá — Atelier & Coworking</p>
                </div>
              </div>
              <button
                onClick={() => setIsBookingModalOpen(false)}
                className="size-9 rounded-xl border border-stone-200 text-stone-400 hover:text-stone-700 hover:bg-stone-100 flex items-center justify-center transition-all"
              >
                <Icon name="close" className="!text-lg" />
              </button>
            </div>

            <form onSubmit={handleCreateReservation} className="p-6 sm:p-8 space-y-6">
              {/* Space Picker */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-700 flex items-center justify-between">
                  <span>Selecciona el Espacio</span>
                  {selectedSpace?.capacity && (
                    <span className="text-[11px] font-medium text-stone-400">Capacidad: {selectedSpace.capacity} personas</span>
                  )}
                </label>
                <select
                  value={bookingSpaceId}
                  onChange={(e) => setBookingSpaceId(e.target.value)}
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-stone-900 focus:outline-none focus:border-[#11171D] focus:bg-white transition-all"
                  required
                >
                  {spaces.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} {s.type ? `(${s.type})` : ''} {s.capacity ? `— ${s.capacity} pers.` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-700">Fecha</label>
                <input
                  type="date"
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-stone-900 focus:outline-none focus:border-[#11171D] focus:bg-white transition-all"
                  required
                />
              </div>

              {/* Time Slots */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-700">Hora Inicio</label>
                  <input
                    type="time"
                    value={bookingStartTime}
                    onChange={(e) => setBookingStartTime(e.target.value)}
                    className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-stone-900 focus:outline-none focus:border-[#11171D] focus:bg-white transition-all"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-700">Hora Fin</label>
                  <input
                    type="time"
                    value={bookingEndTime}
                    onChange={(e) => setBookingEndTime(e.target.value)}
                    className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-stone-900 focus:outline-none focus:border-[#11171D] focus:bg-white transition-all"
                    required
                  />
                </div>
              </div>

              {/* Quick Hours Presets */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Atajos:</span>
                {[
                  { label: '09:00 - 11:00', start: '09:00', end: '11:00' },
                  { label: '11:00 - 13:00', start: '11:00', end: '13:00' },
                  { label: '14:00 - 16:00', start: '14:00', end: '16:00' },
                  { label: '16:00 - 18:00', start: '16:00', end: '18:00' }
                ].map(preset => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setBookingStartTime(preset.start);
                      setBookingEndTime(preset.end);
                    }}
                    className={`px-3 py-1 text-[10px] font-bold uppercase rounded-lg border transition-all ${
                      bookingStartTime === preset.start && bookingEndTime === preset.end
                        ? 'bg-[#11171D] text-white border-[#11171D]'
                        : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Notes */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-700">Notas / Propósito de uso</label>
                <textarea
                  rows={2}
                  value={bookingNotes}
                  onChange={(e) => setBookingNotes(e.target.value)}
                  placeholder="Ej. Reunión con clientes, presentación de proyecto con proyector..."
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-none focus:border-[#11171D] focus:bg-white transition-all placeholder:text-stone-400"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsBookingModalOpen(false)}
                  className="px-5 py-3 rounded-xl border border-stone-200 text-xs font-bold text-stone-600 hover:bg-stone-50 transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingBooking}
                  className="px-6 py-3 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-xs font-bold uppercase tracking-wider shadow-md hover:scale-[1.02] transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  {isSubmittingBooking ? 'Confirmando...' : 'Confirmar Reserva'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Detalle de Reserva */}
      {activeReservation && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade">
          <div className="bg-white rounded-3xl max-w-md w-full border border-stone-200 shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-6 border-b border-stone-100 flex items-center justify-between bg-stone-50">
              <div>
                <span className="text-[10px] font-mono text-stone-400 uppercase tracking-widest">{activeReservation.reference_code || 'SIN CÓDIGO'}</span>
                <h3 className="text-lg font-black uppercase text-[#11171D] leading-tight">
                  {activeReservation.space?.name || 'Espacio Reservado'}
                </h3>
              </div>
              <button
                onClick={() => setActiveReservation(null)}
                className="size-8 rounded-xl border border-stone-200 text-stone-400 hover:text-stone-700 hover:bg-stone-100 flex items-center justify-center transition-all"
              >
                <Icon name="close" className="!text-base" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between py-2 border-b border-stone-100 text-xs">
                <span className="text-stone-400 uppercase font-bold tracking-wider">Estado</span>
                <span className={`px-2.5 py-0.5 rounded-full font-black uppercase text-[10px] ${getStatusColor(activeReservation.status)}`}>
                  {activeReservation.status}
                </span>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-stone-100 text-xs">
                <span className="text-stone-400 uppercase font-bold tracking-wider">Horario</span>
                <span className="font-bold text-stone-900">
                  {formatReservationTime(activeReservation.start_time, activeReservation.end_time)}
                </span>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-stone-100 text-xs">
                <span className="text-stone-400 uppercase font-bold tracking-wider">Fecha</span>
                <span className="font-bold text-stone-900">
                  {getReservationDate(activeReservation)
                    ? format(getReservationDate(activeReservation)!, "eeee d 'de' MMMM, yyyy", { locale: es })
                    : '--'}
                </span>
              </div>

              {activeReservation.notes && (
                <div className="py-2 border-b border-stone-100 text-xs">
                  <span className="text-stone-400 uppercase font-bold tracking-wider block mb-1">Notas</span>
                  <p className="text-stone-700 bg-stone-50 p-3 rounded-xl border border-stone-100 italic">{activeReservation.notes}</p>
                </div>
              )}

              <div className="pt-4 flex items-center justify-between gap-3">
                {activeReservation.status !== 'cancelled' ? (
                  <button
                    onClick={() => handleCancelReservation(activeReservation.id)}
                    className="w-full py-3 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 rounded-xl text-xs font-bold uppercase tracking-wider transition-all"
                  >
                    Anular Reserva
                  </button>
                ) : (
                  <span className="text-xs text-rose-500 italic text-center w-full block">Esta reserva fue anulada</span>
                )}
                <button
                  onClick={() => setActiveReservation(null)}
                  className="w-full py-3 bg-[#11171D] text-white hover:bg-black rounded-xl text-xs font-bold uppercase tracking-wider transition-all"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Reservations;

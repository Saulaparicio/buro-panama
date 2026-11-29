import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
// Types are inferred from Supabase joins (reservation + room + profile)
import { format, addMonths, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isToday, addDays, subDays, startOfWeek, endOfWeek, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { toast } from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useTenant } from '../contexts/TenantContext';
import { Icon } from '../components/ui/Icon';
import { LabeledProgressIndicator } from '../components/ui/LabeledProgressIndicator';

type UserRole = 'admin' | 'member' | 'staff';

interface Room {
  id: string;
  name: string;
  type?: string;
  capacity?: number;
  price?: number;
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
  const [reservations, setReservations] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [userProfile, setUserProfile] = useState<any>(null);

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

      const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      setUserProfile(profile);

      const [roomsRes, reservationsRes] = await Promise.all([
        supabase.from('spaces').select('*').eq('tenant_id', tenant.id).order('name'),
        role === 'admin' 
          ? supabase.from('reservations').select('*, space:spaces(*), profile:profiles(*)').eq('tenant_id', tenant.id).order('start_time', { ascending: false })
          : supabase.from('reservations').select('*, space:spaces(*)').eq('member_id', user.id).eq('tenant_id', tenant.id).order('start_time', { ascending: false })
      ]);

      if (roomsRes.error) throw roomsRes.error;
      if (reservationsRes.error) throw reservationsRes.error;

      setRooms(roomsRes.data || []);
      setReservations(reservationsRes.data || []);
    } catch (err: any) {
      toast.error('Error al cargar: ' + err.message);
    } finally {
      setLoading(false);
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

      // Update local state for immediate feedback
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
      toast.success('Reserva movida al ' + format(newDate, 'dd/MM'));
      fetchData();
    } catch (err: any) {
      toast.error('Error al mover reserva: ' + err.message);
      fetchData();
    }
  };

  const handleCancelReservation = async (id: string) => {
    if (!window.confirm('¿Confirmas la anulación de este espacio reservado?')) return;
    
    try {
      const { error } = await supabase
        .from('reservations')
        .update({ status: 'cancelled' })
        .eq('id', id)
        .eq('tenant_id', tenant?.id);

      if (error) throw error;
      toast.success('Reserva anulada con éxito');
      fetchData();
    } catch (err: any) {
      toast.error('Error: ' + err.message);
    }
  };

  const filteredReservations = reservations.filter(res => {
    if (statusFilter === 'all') return true;
    return res.status === statusFilter;
  });

  const getDayReservations = (date: Date) => {
    return filteredReservations.filter(res => {
      const resDate = getReservationDate(res);
      return resDate ? isSameDay(resDate, date) : false;
    });
  };

  const renderCalendar = () => {
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start, end });

    return (
      <div className="grid grid-cols-7 gap-px bg-stone-200 rounded-2xl overflow-hidden border border-stone-200 shadow-sm animate-fade">
        {['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'].map(d => (
          <div key={d} className="bg-stone-50 p-4 text-center text-[10px] text-stone-500 font-black tracking-[0.2em]">{d}</div>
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
              className={`min-h-[140px] p-4 transition-all duration-300 cursor-pointer group relative ${
                isSelected 
                  ? 'bg-[#11171D] text-white shadow-inner' 
                  : isCurrentMonth 
                    ? 'bg-white hover:bg-stone-50 text-stone-900' 
                    : 'bg-stone-50/60 opacity-40 text-stone-400'
              }`}
            >
              <div className="flex justify-between items-start mb-3">
                <span className={`text-xs font-black tracking-widest ${
                  isSelected ? 'text-white' : isTodayDay ? 'text-[#11171D] font-black underline decoration-2 underline-offset-4' : 'text-stone-700'
                }`}>{format(day, 'd')}</span>
                {dayRes.length > 0 && (
                  <div className={`size-2 rounded-full ${isSelected ? 'bg-[#FDE910]' : 'bg-[#11171D]'}`}></div>
                )}
              </div>
              
              <div className="space-y-1.5">
                {dayRes.slice(0, 2).map(res => (
                  <div 
                    key={res.id} 
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('resId', res.id)}
                    className={`text-[9px] p-2 rounded-lg truncate font-bold uppercase tracking-wider cursor-move active:opacity-50 transition-colors ${
                      isSelected 
                        ? 'bg-white/10 text-stone-100 hover:bg-white/20' 
                        : 'bg-stone-100 text-stone-800 hover:bg-stone-200'
                    }`}
                  >
                    {res.space?.name || 'ESPACIO'}
                  </div>
                ))}
                {dayRes.length > 2 && (
                  <p className={`text-[8px] font-black uppercase text-center mt-1.5 ${isSelected ? 'text-stone-300' : 'text-stone-500'}`}>
                    +{dayRes.length - 2} ADICIONALES
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed': return 'text-emerald-700 bg-emerald-50 border border-emerald-200';
      case 'pending': return 'text-amber-800 bg-amber-50 border border-amber-200';
      case 'cancelled': return 'text-rose-700 bg-rose-50 border border-rose-200';
      default: return 'text-stone-600 bg-stone-100 border border-stone-200';
    }
  };

  return (
    <div className="space-y-8 animate-fade pb-20">
      {/* Minimalist Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-stone-200">
        <div className="flex flex-col">
            <div className="flex items-center gap-4 mb-2">
                <div className="size-11 bg-[#11171D] text-[#FDE910] rounded-xl flex items-center justify-center shadow-md">
                    <Icon name="calendar_month" className="!text-2xl" />
                </div>
                <h1 className="text-xl md:text-2xl font-black tracking-tight text-[#11171D] uppercase leading-none">Reservas & Agenda</h1>
            </div>
            <p className="text-sm font-medium text-stone-500 leading-relaxed max-w-2xl font-jakarta">
                Gestión logística de espacios, salas de juntas y bureau management en tiempo real.
            </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
            <button 
                onClick={() => navigate('/home')}
                className="w-full md:w-auto px-6 py-3 bg-[#11171D] text-white hover:bg-black rounded-xl text-xs font-bold tracking-wider shadow-md hover:scale-[1.02] transition-all flex items-center justify-center gap-2"
            >
                <Icon name="add" className="!text-base" />
                Nueva Reserva
            </button>
            
            <div className="flex bg-stone-100 p-1 rounded-xl border border-stone-200 shadow-sm">
                <button 
                    onClick={() => setView('calendar')}
                    className={`px-5 py-2 rounded-lg transition-all flex items-center justify-center ${view === 'calendar' ? 'bg-white text-stone-900 shadow-sm font-bold' : 'text-stone-400 hover:text-stone-700'}`}
                >
                    <Icon name="calendar_view_month" className="!text-lg" />
                </button>
                <button 
                    onClick={() => setView('list')}
                    className={`px-5 py-2 rounded-lg transition-all flex items-center justify-center ${view === 'list' ? 'bg-white text-stone-900 shadow-sm font-bold' : 'text-stone-400 hover:text-stone-700'}`}
                >
                    <Icon name="view_list" className="!text-lg" />
                </button>
            </div>
        </div>
      </header>

      <div className="space-y-8">
        {/* Controls - Date Switcher & Filters */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-4">
             <button 
                onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                className="size-10 rounded-xl border border-stone-200 bg-white text-stone-700 flex items-center justify-center hover:bg-stone-100 transition-all shadow-sm"
              >
                <Icon name="chevron_left" className="!text-xl" />
              </button>
              <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-[#11171D] min-w-[200px] text-center">
                {format(currentMonth, 'MMMM yyyy', { locale: es })}
              </h2>
              <button 
                onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                className="size-10 rounded-xl border border-stone-200 bg-white text-stone-700 flex items-center justify-center hover:bg-stone-100 transition-all shadow-sm"
              >
                <Icon name="chevron_right" className="!text-xl" />
              </button>
          </div>

          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 md:pb-0 w-full md:w-auto">
            {['all', 'confirmed', 'pending', 'cancelled'].map(status => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-5 py-2.5 rounded-xl font-bold uppercase text-[11px] tracking-wider transition-all border whitespace-nowrap ${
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

        {/* Main Content Area */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          {/* Main View Column */}
          <div className="lg:col-span-8">
            {loading ? (
              <div className="h-[500px] flex items-center justify-center bg-white rounded-2xl border border-stone-200">
                <LabeledProgressIndicator labels={['Buscando reservas...']} intervalMs={1500} />
              </div>
            ) : view === 'calendar' ? (
              renderCalendar()
            ) : (
              <div className="space-y-4">
                {filteredReservations.length === 0 ? (
                  <div className="py-24 text-center space-y-4 bg-white rounded-2xl border border-stone-200">
                    <Icon name="event_busy" className="!text-5xl text-stone-300" />
                    <p className="text-xs tracking-[0.3em] uppercase font-bold text-stone-400">Sin registros en este periodo</p>
                  </div>
                ) : (
                  filteredReservations.map(res => {
                    const resDate = getReservationDate(res);
                    return (
                      <div 
                        key={res.id} 
                        draggable={res.status !== 'cancelled'}
                        onDragStart={(e) => e.dataTransfer.setData('resId', res.id)}
                        className={`bg-white border border-stone-200/80 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm hover:shadow-md hover:border-stone-300 transition-all ${res.status !== 'cancelled' ? 'cursor-move' : 'opacity-60'}`}
                      >
                        <div className="flex items-center gap-6">
                          <div className="size-16 rounded-xl bg-stone-100 flex flex-col items-center justify-center border border-stone-200 text-stone-900 group-hover:bg-[#11171D] group-hover:text-white transition-all">
                            <span className="text-[10px] font-black uppercase tracking-widest text-stone-500">
                              {resDate ? format(resDate, 'MMM', { locale: es }) : 'N/A'}
                            </span>
                            <span className="text-2xl font-bold tracking-tighter leading-none text-stone-900">
                              {resDate ? format(resDate, 'dd') : '--'}
                            </span>
                          </div>
                          <div>
                            <div className="flex items-center gap-3 mb-1.5">
                              <h3 className="text-base font-bold text-stone-900">{res.space?.name || 'Estación de Trabajo'}</h3>
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${getStatusColor(res.status)}`}>
                                {res.status}
                              </span>
                            </div>
                            <p className="text-xs text-stone-500 font-medium flex items-center gap-1.5">
                               <Icon name="schedule" className="!text-sm text-stone-400" />
                               {formatReservationTime(res.start_time, res.end_time)}
                            </p>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-4">
                          {role === 'admin' && (
                             <div className="text-right hidden sm:block mr-2">
                                <p className="text-[10px] text-stone-400 uppercase tracking-wider font-bold">Reservado por</p>
                                <p className="text-xs font-bold text-stone-900">{res.profile?.name || 'Miembro'}</p>
                             </div>
                          )}
                          {res.status !== 'cancelled' && (
                            <button 
                              onClick={() => handleCancelReservation(res.id)}
                              className="size-10 rounded-xl border border-red-200 text-red-500 flex items-center justify-center hover:bg-red-500 hover:text-white transition-all"
                              title="Anular Reserva"
                            >
                              <Icon name="close" className="!text-lg" />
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

          {/* Sidebar Area - Daily Focus */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white border border-stone-200/80 rounded-2xl p-8 space-y-6 shadow-sm">
              <div className="flex items-center gap-4">
                <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">Enfoque Diario</span>
                <div className="h-px flex-1 bg-stone-100"></div>
              </div>
              
              <div className="space-y-1">
                <p className="text-xs text-stone-400 font-bold uppercase tracking-wider">Cronograma para</p>
                <h3 className="text-lg font-black uppercase tracking-tight text-[#11171D]">
                  {format(selectedDate, "eeee dd 'de' MMMM", { locale: es })}
                </h3>
              </div>

              <div className="space-y-4 pt-4 border-t border-stone-100">
                {getDayReservations(selectedDate).length === 0 ? (
                  <div className="py-8 text-center text-stone-400 text-xs font-medium">
                    No hay eventos programados para esta fecha
                  </div>
                ) : (
                  getDayReservations(selectedDate).map(res => (
                    <div 
                      key={res.id} 
                      draggable={res.status !== 'cancelled'}
                      onDragStart={(e) => e.dataTransfer.setData('resId', res.id)}
                      className={`relative pl-4 border-l-2 border-[#11171D] ${res.status !== 'cancelled' ? 'cursor-move' : 'opacity-50'}`}
                    >
                       <p className="text-xs font-bold text-stone-900">
                         {formatReservationTime(res.start_time, res.end_time)}
                       </p>
                       <p className="text-[11px] text-stone-500 uppercase mt-0.5 tracking-wider">{res.space?.name || 'Área Común'}</p>
                    </div>
                  ))
                )}
              </div>

              <button 
                onClick={() => navigate('/home')}
                className="w-full py-3.5 bg-[#11171D] text-white hover:bg-black rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-md"
              >
                Gestionar Bloque
              </button>
            </div>

            {/* Room Availability Legend */}
            <div className="p-6 bg-white rounded-2xl border border-stone-200/80 space-y-4 shadow-sm">
              <p className="text-xs text-stone-400 font-bold uppercase tracking-wider">Protocolos de Espacio</p>
              <div className="space-y-3">
                {[
                  { label: 'Confirmed', desc: 'Acceso validado y garantizado', color: 'bg-emerald-500' },
                  { label: 'Pending', desc: 'En cola de sincronización', color: 'bg-[#FDE910]' },
                  { label: 'Cancelled', desc: 'Espacio liberado para re-uso', color: 'bg-rose-500' }
                ].map(item => (
                  <div key={item.label} className="flex gap-3 items-center">
                    <div className={`size-2.5 rounded-full shrink-0 ${item.color}`}></div>
                    <div>
                      <p className="text-xs font-bold text-stone-900 uppercase">{item.label}</p>
                      <p className="text-[10px] text-stone-500">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Reservations;

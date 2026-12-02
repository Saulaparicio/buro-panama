import React, { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from '../../supabase';
import { Member, Space, Reservation } from '../../types';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import listPlugin from '@fullcalendar/list';
import esLocale from '@fullcalendar/core/locales/es';
import moment from 'moment';
import { toast } from 'react-hot-toast';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip 
} from 'recharts';
import PremiumSelect from '../../components/ui/PremiumSelect';
import { useTenant } from '../../contexts/TenantContext';
import { Icon } from '../../components/ui/Icon';



interface TableStatus {
  name: string;
  count: number;
  status: 'online' | 'offline' | 'checking';
  icon: string;
  color: string;
}

const AdminDashboard: React.FC = () => {
  const { t } = useTranslation();
  const { tenant } = useTenant();
  const [dbStatus, setDbStatus] = useState<'checking' | 'connected' | 'error'>('checking');
  const [adminName, setAdminName] = useState<string>('Admin');

  useEffect(() => {
    const fetchAdminProfile = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data } = await supabase.from('profiles').select('name').eq('id', user.id).single();
          if (data?.name) {
            setAdminName(data.name);
          }
        }
      } catch (err) {
        console.error("Error fetching admin profile:", err);
      }
    };
    fetchAdminProfile();
  }, []);

  const isCheckingRef = useRef(false);
  const [tables, setTables] = useState<TableStatus[]>([
    { name: 'CLIENTES', count: 0, status: 'checking', icon: 'groups', color: 'bg-indigo-50 text-indigo-600' },
    { name: 'ESPACIOS', count: 0, status: 'checking', icon: 'architecture', color: 'bg-emerald-50 text-emerald-600' },
    { name: 'RESERVAS', count: 0, status: 'checking', icon: 'event_available', color: 'bg-rose-50 text-rose-600' },
    { name: 'MEMBRESÍAS', count: 0, status: 'checking', icon: 'badge', color: 'bg-amber-50 text-amber-600' },
  ]);

  const [members, setMembers] = useState<Member[]>([]);
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [resLoading, setResLoading] = useState(false);
  const [selectedRes, setSelectedRes] = useState<Reservation | null>(null);
  const [realChartData, setRealChartData] = useState<any[]>([]);
  const calendarRef = useRef<FullCalendar>(null);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('calendar');

  const [filterDate, setFilterDate] = useState('');
  const [timeTick, setTimeTick] = useState(Date.now());
  useEffect(() => {
    const ticker = setInterval(() => {
      setTimeTick(Date.now());
    }, 15000);
    return () => clearInterval(ticker);
  }, []);
  const [filterMember, setFilterMember] = useState('');
  const [filterSpace, setFilterSpace] = useState('');
  
  // New Reservation State
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [dashboardEvents, setDashboardEvents] = useState<any[]>([]);
  const [newReservation, setNewReservation] = useState({
      memberId: '',
      spaceId: '',
      date: new Date().toISOString().split('T')[0],
      startTime: '09:00',
      endTime: '10:00'
  });

  const todayReservations = useMemo(() => {
    const todayStr = moment().format('YYYY-MM-DD');
    const now = moment();
    return reservations
      .filter(r => moment(r.start_time).format('YYYY-MM-DD') === todayStr)
      .map(r => {
        const space = spaces.find(s => s.id === r.space_id);
        const member = members.find(m => m.id === r.member_id);
        
        let statusBadge = '';
        let badgeColor = '';
        
        if (now.isBefore(moment(r.start_time))) {
            const diffMins = moment(r.start_time).diff(now, 'minutes');
            if (diffMins < 60) {
                statusBadge = `En ${diffMins}m`;
            } else {
                const h = Math.floor(diffMins / 60);
                const m = diffMins % 60;
                statusBadge = `En ${h}h ${m}m`;
            }
            badgeColor = 'bg-indigo-50 text-indigo-600';
        } else if (now.isAfter(moment(r.end_time))) {
            statusBadge = 'Finalizada';
            badgeColor = 'bg-slate-100 text-slate-500';
        } else {
            const diffMins = moment(r.end_time).diff(now, 'minutes');
            if (diffMins < 60) {
                statusBadge = `Quedan ${diffMins}m`;
            } else {
                const h = Math.floor(diffMins / 60);
                const m = diffMins % 60;
                statusBadge = `Quedan ${h}h ${m}m`;
            }
            badgeColor = 'bg-emerald-50 text-emerald-600 animate-pulse';
        }

        return {
          id: r.id,
          timeRange: `${moment(r.start_time).format('HH:mm')} - ${moment(r.end_time).format('HH:mm')}`,
          spaceName: space ? space.name : 'Unknown Space',
          memberName: member ? member.name : 'Unknown Member',
          statusBadge,
          badgeColor
        };
      })
      .slice(0, 5);
  }, [reservations, spaces, members, timeTick]);

  const upcomingReservations = useMemo(() => {
    const now = moment();
    return reservations
      .filter(r => moment(r.start_time).isAfter(now))
      .map(r => {
        const space = spaces.find(s => s.id === r.space_id);
        const member = members.find(m => m.id === r.member_id);
        
        // Calculate countdown to start
        const diffMinutes = moment(r.start_time).diff(now, 'minutes');
        let startsInLabel = '';
        if (diffMinutes < 60) {
          startsInLabel = `En ${diffMinutes}m`;
        } else if (diffMinutes < 24 * 60) {
          const hours = Math.floor(diffMinutes / 60);
          const mins = diffMinutes % 60;
          startsInLabel = `En ${hours}h ${mins}m`;
        } else {
          const days = Math.floor(diffMinutes / (24 * 60));
          startsInLabel = `En ${days}d`;
        }

        return {
          id: r.id,
          timeLabel: moment(r.start_time).format('MMM D, hh:mm A'),
          startsInLabel,
          spaceName: space ? space.name : 'Unknown Space',
          description: member ? `By: ${member.name}` : 'Reserved',
        };
      })
      .slice(0, 5);
  }, [reservations, spaces, members, timeTick]);

  const occupiedSpaces = useMemo(() => {
    const now = moment();
    return reservations
      .filter(r => moment(r.start_time).isBefore(now) && moment(r.end_time).isAfter(now))
      .map(r => {
        const space = spaces.find(s => s.id === r.space_id);
        const diffMinutes = moment(r.end_time).diff(now, 'minutes');
        let countdownLabel = '';
        if (diffMinutes < 60) {
          countdownLabel = `(${diffMinutes}m restantes)`;
        } else {
          const hours = Math.floor(diffMinutes / 60);
          const mins = diffMinutes % 60;
          countdownLabel = `(${hours}h ${mins}m restantes)`;
        }
        return {
          id: r.id,
          spaceName: space ? space.name : 'Unknown Space',
          untilLabel: `HASTA ${moment(r.end_time).format('HH:mm')}`,
          countdownLabel
        };
      })
      .slice(0, 4);
  }, [reservations, spaces, timeTick]);

  useEffect(() => {
    if (!tenant?.id) return;

    checkFullDatabase();
    fetchReservationsData();
    fetchChartData();

    // Reducir la frecuencia de chequeo automático para evitar bucles de red
    const interval = setInterval(() => {
      checkFullDatabase();
    }, 60000); // Cada 1 minuto

    // Suscripción Realtime para reservas
    const resChannel = supabase
      .channel(`admin-res-changes-${tenant.id}`)
      .on(
        'postgres_changes',
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'reservations',
          filter: `tenant_id=eq.${tenant.id}` 
        },
        (payload) => {
          setReservations(prev => [payload.new as Reservation, ...prev]);
          toast('🔔 NUEVA RESERVA DETECTADA', { icon: '📅' });
        }
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(resChannel);
    };
  }, [tenant?.id]);

  const fetchChartData = async () => {
    if (!tenant?.id) return;
    try {
      const { data: payments } = await supabase
        .from('payments')
        .select('amount, created_at')
        .eq('tenant_id', tenant.id)
        .order('created_at', { ascending: true });

      if (payments) {
        const last7Days = [];
        for (let i = 6; i >= 0; i--) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          const label = d.toLocaleDateString('es-ES', { weekday: 'short' });
          const dateStr = d.toISOString().slice(0, 10);

          const dailyTotal = payments
              .filter(p => p.created_at.includes(dateStr))
              .reduce((sum, p) => sum + p.amount, 0);

          last7Days.push({ name: label.toUpperCase(), val: dailyTotal });
        }
        setRealChartData(last7Days);
      }
    } catch (err) {
      console.error("Error fetching chart data:", err);
    }
  };

  const fetchReservationsData = async () => {
    if (!tenant?.id) return;
    setResLoading(true);
    try {
      const [resRes, memRes, spaRes, eventsRes] = await Promise.all([
        supabase.from('reservations').select('*').eq('tenant_id', tenant.id).order('start_time', { ascending: false }),
        supabase.from('profiles').select('*').eq('tenant_id', tenant.id),
        supabase.from('spaces').select('*').eq('tenant_id', tenant.id),
        supabase.from('events').select('*').eq('tenant_id', tenant.id).gte('event_date', new Date().toISOString()).order('event_date', { ascending: true }).limit(3)
      ]);

      if (resRes.data && resRes.data.length > 0) {
        setReservations(resRes.data as Reservation[]);
      } else {
        setReservations([]);
      }
      if (memRes.data) setMembers(memRes.data as Member[]);
      if (spaRes.data) setSpaces(spaRes.data as Space[]);
      if (eventsRes.data) setDashboardEvents(eventsRes.data);
    } catch (err) {
      console.error("Error fetching reservation management data:", err);
    } finally {
      setResLoading(false);
    }
  };

  const checkFullDatabase = async () => {
    if (!tenant?.id || isCheckingRef.current) return;
    
    isCheckingRef.current = true;
    setDbStatus('checking');
    
    try {
      const updatedTables = [...tables];
      let allOnline = true;

      // Definir el mapeo de nombres de interfaz a nombres de tabla real
      const tableMap: Record<string, string> = {
        'CLIENTES': 'profiles',
        'ESPACIOS': 'spaces',
        'RESERVAS': 'reservations',
        'MEMBRESÍAS': 'membership_tiers'
      };

      for (let i = 0; i < updatedTables.length; i++) {
        const table = updatedTables[i];
        const dbTableName = tableMap[table.name] || table.name.toLowerCase();
        
        try {
          const { count, error } = await supabase
            .from(dbTableName)
            .select('*', { count: 'exact', head: true })
            .eq('tenant_id', tenant.id);

          if (error) {
            console.warn(`⚠️ Error en tabla ${dbTableName}:`, error.message);
            table.status = 'offline';
            allOnline = false;
          } else {
            table.count = count || 0;
            table.status = 'online';
          }
        } catch (err) {
          table.status = 'offline';
          allOnline = false;
        }
      }

      setTables(updatedTables);
      setDbStatus(allOnline ? 'connected' : 'error');
    } catch (err) {
      console.error('❌ Error crítico en verificación:', err);
      setDbStatus('error');
    } finally {
      isCheckingRef.current = false;
    }
  };

  const handleCancelReservation = async (id: string) => {
    if (!confirm('¿CONFIRMA LA ANULACIÓN DE ESTE EXPEDIENTE?')) return;
    try {
      const { error } = await supabase
        .from('reservations')
        .update({ status: 'cancelled' })
        .eq('id', id);
      if (error) throw error;
      setReservations(prev => prev.map(r => r.id === id ? { ...r, status: 'cancelled' } : r));
      if (selectedRes?.id === id) setSelectedRes(prev => prev ? { ...prev, status: 'cancelled' } : null);
      toast.success('RESERVA CANCELADA');
    } catch (err) {
      toast.error('ERROR EN LA OPERACIÓN');
    }
  };

  const filteredReservations = useMemo(() => {
    return reservations.filter(res => {
      const matchDate = filterDate ? res.start_time.includes(filterDate) : true;
      const matchMember = filterMember ? res.member_id === filterMember : true;
      const matchSpace = filterSpace ? res.space_id === filterSpace : true;
      return matchDate && matchMember && matchSpace;
    });
  }, [reservations, filterDate, filterMember, filterSpace]);

  // FullCalendar Events Mapping (Buró High Contrast Palette)
  const events = useMemo(() => {
    return filteredReservations.map(res => {
      const space = spaces.find(s => s.id === res.space_id);
      const member = members.find(m => m.id === res.member_id);
      
      const isConfirmed = res.status === 'confirmed';
      const isPending = res.status === 'pending';
      const bg = isConfirmed ? '#11171D' : isPending ? '#D97706' : '#DC2626';
      const border = isConfirmed ? '#11171D' : isPending ? '#B45309' : '#B91C1C';

      return {
          id: res.id,
          title: `${space?.name || 'Espacio'} - ${member?.name || member?.email || 'Cliente'}`,
          start: res.start_time,
          end: res.end_time,
          backgroundColor: bg,
          borderColor: border,
          textColor: '#FFFFFF',
          display: 'block',
          extendedProps: { ...res }
      };
    });
  }, [filteredReservations, spaces, members]);

  const handleEventChange = async (changeInfo: any) => {
    const { event } = changeInfo;
    const id = event.id;
    const start = event.start.toISOString();
    const end = event.end.toISOString();

    // Optimistic update
    setReservations(prev => prev.map(res => 
        res.id === id ? { ...res, start_time: start, end_time: end } : res
    ));

    try {
        const { error } = await supabase
            .from('reservations')
            .update({ 
                start_time: start, 
                end_time: end 
            })
            .eq('id', id);

        if (error) throw error;
        toast.success('Sincronizado');
    } catch (err) {
        toast.error('Error de red');
        fetchReservationsData();
    }
  };

  const handleCreateReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitLoading(true);
    try {
        const start_time = `${newReservation.date}T${newReservation.startTime}:00`;
        const end_time = `${newReservation.date}T${newReservation.endTime}:00`;

        const { error } = await supabase
            .from('reservations')
            .insert([{
                tenant_id: tenant?.id,
                member_id: newReservation.memberId,
                space_id: newReservation.spaceId,
                start_time,
                end_time,
                status: 'pending'
            }]);

        if (error) throw error;

        toast.success('REGISTRO INCORPORADO');
        setIsBookingModalOpen(false);
        fetchReservationsData();
    } catch (err: any) {
        toast.error('Error: ' + err.message);
    } finally {
        setSubmitLoading(false);
    }
  };

  const openQuickBook = (spaceName: string) => {
    const space = spaces.find(s => s.name.toLowerCase().includes(spaceName.toLowerCase()));
    setNewReservation(prev => ({
      ...prev,
      spaceId: space ? space.id : '',
      date: new Date().toISOString().split('T')[0],
      startTime: '09:00',
      endTime: '10:00'
    }));
    setIsBookingModalOpen(true);
  };

  return (
    <div className="max-w-[1440px] mx-auto space-y-6 sm:space-y-8 animate-fade pb-12 px-1 sm:px-4 md:px-6">
      {/* 1. Executive Header Area */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.22em] text-stone-400 mb-1">
            PANEL EJECUTIVO • COSTA DEL ESTE & CASCO ANTIGUO
          </p>
          <h1 className="text-2xl sm:text-3xl font-black text-[#11171D] tracking-tight uppercase font-display">
            {t('dashboard_title', { name: adminName.split(' ')[0] })}
          </h1>
          <p className="text-xs text-stone-500 mt-1 font-semibold">
            {new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })} — pico de ocupación esperado a las 2:00 PM.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openQuickBook('HDMI')}
          className="w-full sm:w-auto px-5 py-3.5 rounded-2xl bg-[#11171D] hover:bg-black text-[#FDE910] text-xs font-black uppercase tracking-[0.15em] shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 border-none cursor-pointer shrink-0"
        >
          <Icon name="add" className="!text-base" />
          Reserva Rápida
        </button>
      </div>
 
      {/* 2. Bento Grid of KPIs (2x2 on mobile, 4-col on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        {/* Members Onsite */}
        <div className="group relative overflow-hidden flex flex-col justify-between min-h-[170px] bg-blue-600 text-white rounded-3xl p-6 sm:p-7 shadow-lg shadow-blue-600/20 border border-blue-400/20 hover:-translate-y-1 hover:shadow-xl transition-all duration-300">
          <div className="absolute -right-6 top-1/2 -translate-y-1/2 text-white/15 group-hover:text-white/25 group-hover:scale-105 group-hover:rotate-3 transition-all duration-500 pointer-events-none select-none">
            <Icon name="groups" size={190} className="leading-none" />
          </div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/85 relative z-10 font-display">{t('members_onsite', "Miembros en Sede")}</p>
          <div className="relative z-10 space-y-3">
            <p className="text-4xl sm:text-5xl font-black tracking-tight font-display text-white leading-none">{tables[0].count > 0 ? `${tables[0].count}/88` : '3/88'}</p>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-[10px] font-bold tracking-wide shadow-sm">
              +12% En planilla
            </span>
          </div>
        </div>
 
        {/* Unpaid Invoices */}
        <div className="group relative overflow-hidden flex flex-col justify-between min-h-[170px] bg-rose-500 text-white rounded-3xl p-6 sm:p-7 shadow-lg shadow-rose-500/20 border border-rose-400/20 hover:-translate-y-1 hover:shadow-xl transition-all duration-300">
          <div className="absolute -right-6 top-1/2 -translate-y-1/2 text-white/15 group-hover:text-white/25 group-hover:scale-105 group-hover:rotate-3 transition-all duration-500 pointer-events-none select-none">
            <Icon name="error" size={190} className="leading-none" />
          </div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/85 relative z-10 font-display">{t('unpaid_invoices', "Facturas Impagadas")}</p>
          <div className="relative z-10 space-y-3">
            <p className="text-4xl sm:text-5xl font-black tracking-tight font-display text-white leading-none">4</p>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-[10px] font-black tracking-wider shadow-sm uppercase">
              URGENT
            </span>
          </div>
        </div>
 
        {/* Unread Messages */}
        <div className="group relative overflow-hidden flex flex-col justify-between min-h-[170px] bg-orange-500 text-white rounded-3xl p-6 sm:p-7 shadow-lg shadow-orange-500/20 border border-orange-400/20 hover:-translate-y-1 hover:shadow-xl transition-all duration-300">
          <div className="absolute -right-6 top-1/2 -translate-y-1/2 text-white/15 group-hover:text-white/25 group-hover:scale-105 group-hover:rotate-3 transition-all duration-500 pointer-events-none select-none">
            <Icon name="mail" size={190} className="leading-none" />
          </div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/85 relative z-10 font-display">{t('unread_messages', "Mensajes Sin Leer")}</p>
          <div className="relative z-10 space-y-3">
            <p className="text-4xl sm:text-5xl font-black tracking-tight font-display text-white leading-none">2</p>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-[10px] font-bold tracking-wide shadow-sm">
              <span className="size-2 bg-white rounded-full animate-pulse" />
              Nuevos
            </span>
          </div>
        </div>
 
        {/* Active Bookings */}
        <div className="group relative overflow-hidden flex flex-col justify-between min-h-[170px] bg-emerald-500 text-white rounded-3xl p-6 sm:p-7 shadow-lg shadow-emerald-500/20 border border-emerald-400/20 hover:-translate-y-1 hover:shadow-xl transition-all duration-300">
          <div className="absolute -right-6 top-1/2 -translate-y-1/2 text-white/15 group-hover:text-white/25 group-hover:scale-105 group-hover:rotate-3 transition-all duration-500 pointer-events-none select-none">
            <Icon name="calendar_today" size={190} className="leading-none" />
          </div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/85 relative z-10 font-display">{t('active_bookings', "Reservas Activas")}</p>
          <div className="relative z-10 space-y-3">
            <p className="text-4xl sm:text-5xl font-black tracking-tight font-display text-white leading-none">{tables[2].count > 0 ? tables[2].count : '4'}</p>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-[10px] font-bold tracking-wide shadow-sm">
              En el día
            </span>
          </div>
        </div>
      </div>
 
      {/* 3. Three Columns Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Column 1: Today's Reservations */}
        <div className="card-workspace space-y-6">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <h3 className="label-md text-[var(--primary)] uppercase tracking-[0.2em]">{t('agenda', "Agenda")}</h3>
              <h2 className="text-lg font-black uppercase tracking-tight text-[var(--on-surface)]">{t('todays_reservations', "Today's Reservations")}</h2>
            </div>
            <Icon name="calendar_today" className="text-[var(--primary)]" />
          </div>
          <div className="space-y-4">
            {todayReservations.length > 0 ? (
              todayReservations.map(r => (
                <div key={r.id} className="p-4 rounded-xl bg-[var(--surface)] shadow-[var(--neu-flat-sm)] hover:shadow-[var(--neu-pressed-sm)] border-l-4 border-[var(--primary)] transition-all space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[var(--primary)]">{r.timeRange}</span>
                    <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-md ${r.badgeColor}`}>
                      {r.statusBadge}
                    </span>
                  </div>
                  <h4 className="text-xs font-black uppercase tracking-tight text-[var(--on-surface)]">{r.spaceName}</h4>
                  <p className="text-[10px] font-black uppercase tracking-widest text-[var(--on-surface-subtle)]">By: {r.memberName}</p>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 font-medium">{t('no_reservations_today', "No reservations today")}</p>
            )}
          </div>
        </div>
 
        {/* Column 2: Upcoming */}
        <div className="card-workspace space-y-6">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <h3 className="label-md text-[var(--primary)] uppercase tracking-[0.2em]">{t('scheduled', "Scheduled")}</h3>
              <h2 className="text-lg font-black uppercase tracking-tight text-[var(--on-surface)]">{t('upcoming', "Upcoming")}</h2>
            </div>
            <Icon name="schedule" className="text-slate-400" />
          </div>
          <div className="space-y-4">
            {upcomingReservations.length > 0 ? (
              upcomingReservations.map(r => (
                <div key={r.id} className="p-4 rounded-xl bg-[var(--surface)] shadow-[var(--neu-flat-sm)] hover:shadow-[var(--neu-pressed-sm)] border-l-4 border-[var(--on-surface-subtle)] transition-all space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">{r.timeLabel}</span>
                    <span className="text-[9px] font-black uppercase tracking-widest px-2 py-1 bg-amber-50 text-amber-700 border border-amber-200/60 rounded-md">
                      {r.startsInLabel}
                    </span>
                  </div>
                  <h4 className="text-xs font-black uppercase tracking-tight text-[var(--on-surface)]">{r.spaceName}</h4>
                  <p className="text-[10px] font-black uppercase tracking-widest text-[var(--on-surface-subtle)]">{r.description}</p>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 font-medium">{t('no_upcoming_reservations', "No upcoming reservations")}</p>
            )}
          </div>
        </div>
 
        {/* Column 3: Stacked widgets */}
        <div className="space-y-6">
          {/* Occupied Spaces */}
          <div className="card-workspace space-y-4">
            <div className="space-y-1">
              <h3 className="label-md text-[var(--primary)] uppercase tracking-[0.2em]">{t('capacity', "Capacity")}</h3>
              <h2 className="text-base font-black uppercase tracking-tight text-[var(--on-surface)]">{t('occupied_spaces', "Occupied Spaces")}</h2>
            </div>
            <div className="space-y-3">
              {occupiedSpaces.length > 0 ? (
                occupiedSpaces.map(r => (
                  <div key={r.id} className="flex justify-between items-center text-xs">
                    <div className="flex items-center gap-2">
                      <span className="size-2 bg-red-500 rounded-full animate-pulse"></span>
                      <span className="font-bold uppercase tracking-wider text-[var(--on-surface)] text-[10px]">{r.spaceName}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-black uppercase tracking-widest text-[var(--on-surface-subtle)] block">{r.untilLabel}</span>
                      <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 bg-rose-50 text-rose-600 rounded-md inline-block mt-1">
                        {r.countdownLabel.replace('(', '').replace(')', '')}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">{t('all_spaces_vacant', "All spaces vacant")}</p>
              )}
            </div>
          </div>
 
          {/* Next Events */}
          <div className="card-workspace space-y-4">
            <div className="space-y-1">
              <h3 className="label-md text-[var(--primary)] uppercase tracking-[0.2em]">{t('calendar', "Calendar")}</h3>
              <h2 className="text-base font-black uppercase tracking-tight text-[var(--on-surface)]">{t('next_events', "Next Events")}</h2>
            </div>
            <div className="space-y-4">
              {dashboardEvents.length > 0 ? (
                dashboardEvents.map(evt => {
                    return (
                        <div key={evt.id} className="flex items-center gap-3">
                            <div className="size-10 bg-[var(--surface)] shadow-[var(--neu-flat-sm)] text-[var(--secondary)] rounded-xl flex items-center justify-center">
                                <Icon name="event" className="!text-xl" />
                            </div>
                            <div>
                                <h4 className="text-[11px] font-black uppercase tracking-wider text-[var(--on-surface)] line-clamp-1">{evt.title}</h4>
                                <p className="text-[10px] font-black uppercase tracking-widest text-[var(--on-surface-subtle)]">{moment(evt.event_date).format('MMM D, h:mm A')}</p>
                            </div>
                        </div>
                    );
                })
              ) : (
                <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">No hay eventos próximos</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Available Resources Section */}
      <section className="space-y-6 pt-6">
        <div className="flex justify-between items-end">
          <div>
            <h2 className="text-2xl font-black text-slate-900 uppercase">{t('available_resources', "Available Resources")}</h2>
            <p className="text-xs text-slate-400 mt-1 font-bold uppercase tracking-wider">{t('manage_book_rooms', "Manage and book meeting rooms or equipment.")}</p>
          </div>
          <div className="flex gap-2">
            <button className="p-2 border border-[var(--outline-variant)]/60 rounded-lg hover:bg-slate-50 transition-colors">
              <Icon name="filter_list" className="text-slate-400 !text-xl" />
            </button>
            <button className="p-2 border border-[var(--outline-variant)]/60 rounded-lg hover:bg-slate-50 transition-colors">
              <Icon name="grid_view" className="text-slate-400 !text-xl" />
            </button>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* HDMI Room */}
          <div className="card-workspace p-0 overflow-hidden group">
            <div className="h-40 bg-[var(--surface)] overflow-hidden relative">
              <img alt="HDMI Room" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" src="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=800" />
              <span className="absolute top-4 left-4 font-label-md text-[10px] bg-emerald-100 text-[var(--tertiary)] px-3 py-1 rounded-full flex items-center gap-1 shadow-sm font-bold">
                <span className="w-2 h-2 bg-[var(--tertiary)] rounded-full"></span> {t('available', "Available")}
              </span>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <h4 className="text-base font-bold text-[var(--on-surface)] mb-1">HDMI Room</h4>
                <div className="flex gap-3 text-[var(--on-surface-subtle)] text-xs">
                  <div className="flex items-center gap-1">
                    <Icon name="groups" className="text-[16px]" /> 6 {t('seats', "Seats")}
                  </div>
                  <div className="flex items-center gap-1">
                    <Icon name="tv" className="text-[16px]" /> {t('display_4k', "4K Display")}
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => openQuickBook('HDMI')} className="flex-1 bg-[#11171D] hover:bg-black text-[#FDE910] py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider block transition-colors border-none cursor-pointer">{t('quick_book', "Quick Book")}</button>
                <button className="p-2 border border-[var(--outline-variant)]/60 rounded-lg hover:bg-slate-50 transition-colors text-slate-400">
                  <Icon name="more_horiz" />
                </button>
              </div>
            </div>
          </div>
 
          {/* RJ-45 Room */}
          <div className="card-workspace p-0 overflow-hidden group">
            <div className="h-40 bg-[var(--surface)] overflow-hidden relative">
              <img alt="RJ-45 Room" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" src="https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&q=80&w=800" />
              <span className="absolute top-4 left-4 font-label-md text-[10px] bg-red-100 text-red-700 px-3 py-1 rounded-full flex items-center gap-1 shadow-sm font-bold">
                <span className="w-2 h-2 bg-red-600 rounded-full animate-pulse"></span> {t('occupied', "Occupied")}
              </span>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <h4 className="text-base font-bold text-[var(--on-surface)] mb-1">RJ-45 Room</h4>
                <div className="flex gap-3 text-[var(--on-surface-subtle)] text-xs">
                  <div className="flex items-center gap-1">
                    <Icon name="groups" className="text-[16px]" /> 2 {t('seats', "Seats")}
                  </div>
                  <div className="flex items-center gap-1">
                    <Icon name="bolt" className="text-[16px]" /> {t('fiber_1gbps', "Fiber 1Gbps")}
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <button className="flex-1 bg-slate-100 text-slate-400 py-2 rounded-lg text-xs font-bold uppercase tracking-wider cursor-not-allowed">{t('unavailable', "Unavailable")}</button>
                <button className="p-2 border border-[var(--outline-variant)]/60 rounded-lg hover:bg-slate-50 transition-colors text-slate-400">
                  <Icon name="more_horiz" />
                </button>
              </div>
            </div>
          </div>
 
          {/* Private Pod 04 */}
          <div className="card-workspace p-0 overflow-hidden group">
            <div className="h-40 bg-[var(--surface)] overflow-hidden relative">
              <img alt="Private Pod" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" src="https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&q=80&w=800" />
              <span className="absolute top-4 left-4 font-label-md text-[10px] bg-emerald-100 text-[var(--tertiary)] px-3 py-1 rounded-full flex items-center gap-1 shadow-sm font-bold">
                <span className="w-2 h-2 bg-[var(--tertiary)] rounded-full"></span> {t('available', "Available")}
              </span>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <h4 className="text-base font-bold text-[var(--on-surface)] mb-1">Private Pod 04</h4>
                <div className="flex gap-3 text-[var(--on-surface-subtle)] text-xs">
                  <div className="flex items-center gap-1">
                    <Icon name="person" className="text-[16px]" /> 1 {t('seat', "Seat")}
                  </div>
                  <div className="flex items-center gap-1">
                    <Icon name="noise_control_on" className="text-[16px]" /> {t('soundproof', "Soundproof")}
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => openQuickBook('Pod 04')} className="flex-1 bg-[#11171D] hover:bg-black text-[#FDE910] py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider block transition-colors border-none cursor-pointer">{t('quick_book', "Quick Book")}</button>
                <button className="p-2 border border-[var(--outline-variant)]/60 rounded-lg hover:bg-slate-50 transition-colors text-slate-400">
                  <Icon name="more_horiz" />
                </button>
              </div>
            </div>
          </div>
 
          {/* Green Creative */}
          <div className="card-workspace p-0 overflow-hidden group">
            <div className="h-40 bg-[var(--surface)] overflow-hidden relative">
              <img alt="Green Creative" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=800" />
              <span className="absolute top-4 left-4 font-label-md text-[10px] bg-emerald-100 text-[var(--tertiary)] px-3 py-1 rounded-full flex items-center gap-1 shadow-sm font-bold">
                <span className="w-2 h-2 bg-[var(--tertiary)] rounded-full"></span> {t('available', "Available")}
              </span>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <h4 className="text-base font-bold text-[var(--on-surface)] mb-1">Green Creative</h4>
                <div className="flex gap-3 text-[var(--on-surface-subtle)] text-xs">
                  <div className="flex items-center gap-1">
                    <Icon name="groups" className="text-[16px]" /> 12 {t('seats', "Seats")}
                  </div>
                  <div className="flex items-center gap-1">
                    <Icon name="draw" className="text-[16px]" /> {t('whiteboard', "Whiteboard")}
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => openQuickBook('Green Creative')} className="flex-1 bg-[#11171D] hover:bg-black text-[#FDE910] py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider block transition-colors border-none cursor-pointer">{t('quick_book', "Quick Book")}</button>
                <button className="p-2 border border-[var(--outline-variant)]/60 rounded-lg hover:bg-slate-50 transition-colors text-slate-400">
                  <Icon name="more_horiz" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Booking Dialog Modal */}
      {isBookingModalOpen && (() => {
        const selectedSpace = spaces.find(s => s.id === newReservation.spaceId) || spaces[0];
        const hourlyRate = selectedSpace ? selectedSpace.price : 45;
        
        // Calculate duration and prices
        const [startH, startM] = newReservation.startTime.split(':').map(Number);
        const [endH, endM] = newReservation.endTime.split(':').map(Number);
        const durationMinutes = (endH * 60 + endM) - (startH * 60 + startM);
        const durationHours = durationMinutes > 0 ? durationMinutes / 60 : 1;
        
        const subtotal = hourlyRate * durationHours;
        const tax = subtotal * 0.16;
        const total = subtotal + tax;

        const handleTimePillClick = (time: string) => {
          setNewReservation(prev => {
            const [h, m] = time.split(':').map(Number);
            const endH = (h + durationHours) % 24;
            const endHStr = String(Math.floor(endH)).padStart(2, '0');
            const endMStr = String(m).padStart(2, '0');
            return {
              ...prev,
              startTime: time,
              endTime: `${endHStr}:${endMStr}`
            };
          });
        };

        const handleDurationChange = (hrs: number) => {
          setNewReservation(prev => {
            const [h, m] = prev.startTime.split(':').map(Number);
            const endH = (h + hrs) % 24;
            const endHStr = String(Math.floor(endH)).padStart(2, '0');
            const endMStr = String(m).padStart(2, '0');
            return {
              ...prev,
              endTime: `${endHStr}:${endMStr}`
            };
          });
        };

        return (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="modal-container max-w-5xl !rounded-[2.5rem] overflow-hidden flex flex-col md:flex-row bg-white border border-slate-200 shadow-2xl">
              
              {/* Left Pane - Space Details */}
              <div className="w-full md:w-[55%] p-6 md:p-8 space-y-6 flex flex-col justify-between bg-slate-50/50 border-r border-slate-100">
                {/* Image Header with Badge & Title Overlay */}
                <div className="relative rounded-2xl overflow-hidden h-60 shadow-md bg-slate-900 group">
                  <img 
                    alt={selectedSpace?.name || "Space Preview"} 
                    className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500"
                    src={selectedSpace?.images?.[0] || "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=800"} 
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#11171D]/90 via-[#11171D]/30 to-transparent flex flex-col justify-end p-6">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="bg-[#FDE910] text-[#11171D] text-[9px] font-black uppercase px-2.5 py-1 rounded-full shadow-sm tracking-widest font-display">
                        MMG Tower • Costa del Este
                      </span>
                      <span className="bg-white/20 backdrop-blur-md text-white text-[9px] font-black uppercase px-2.5 py-1 rounded-full tracking-widest font-display">
                        Piso 4
                      </span>
                    </div>
                    <h2 className="text-2xl font-black text-white uppercase tracking-tight font-display">
                      {selectedSpace?.name || "Sala de Juntas"}
                    </h2>
                  </div>
                </div>

                {/* Key Info Row */}
                <div className="grid grid-cols-3 gap-3">
                  {/* Capacidad */}
                  <div className="bg-white border border-slate-200/80 p-3.5 rounded-2xl flex items-center gap-3 shadow-xs">
                    <div className="size-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-800">
                      <Icon name="groups" className="!text-lg" />
                    </div>
                    <div>
                      <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Capacidad</p>
                      <p className="text-xs font-black text-[#11171D] uppercase tracking-tight">{selectedSpace?.capacity || 12} Pers.</p>
                    </div>
                  </div>
                  {/* Precio */}
                  <div className="bg-white border border-slate-200/80 p-3.5 rounded-2xl flex items-center gap-3 shadow-xs">
                    <div className="size-9 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
                      <Icon name="payments" className="!text-lg" />
                    </div>
                    <div>
                      <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Tarifa</p>
                      <p className="text-xs font-black text-[#11171D] uppercase tracking-tight">${hourlyRate}/hr</p>
                    </div>
                  </div>
                  {/* Ubicación */}
                  <div className="bg-white border border-slate-200/80 p-3.5 rounded-2xl flex items-center gap-3 shadow-xs">
                    <div className="size-9 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                      <Icon name="location_on" className="!text-lg" />
                    </div>
                    <div>
                      <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Sede</p>
                      <p className="text-xs font-black text-[#11171D] uppercase tracking-tight">Panamá</p>
                    </div>
                  </div>
                </div>

                {/* Features & Amenities */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Icon name="verified" className="text-slate-800 !text-base" />
                    <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-widest font-display">Equipamiento Corporativo</h3>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { name: 'Fibra Óptica 1Gbps', icon: 'wifi' },
                      { name: 'Pantalla 4K Presentación', icon: 'co_present' },
                      { name: 'Climatización Central', icon: 'ac_unit' },
                      { name: 'Café de Especialidad', icon: 'local_cafe' },
                      { name: 'Pizarra Acrílica', icon: 'draw' },
                      { name: 'Audio Conferencia', icon: 'volume_up' }
                    ].map((amenity, i) => (
                      <div key={i} className="bg-white border border-slate-200/70 p-2.5 rounded-xl flex flex-col gap-1 items-start text-left shadow-xs">
                        <Icon name={amenity.icon} className="text-slate-700 !text-sm" />
                        <span className="text-[9px] font-bold text-slate-700 tracking-tight leading-tight">{amenity.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Pane - Form & Actions */}
              <div className="w-full md:w-[45%] bg-white p-6 md:p-8 flex flex-col justify-between">
                
                {/* Form Header */}
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <span className="text-[9px] font-black tracking-[0.2em] uppercase text-amber-500 font-display">Reserva en Firme</span>
                    <h2 className="text-xl font-black text-[#11171D] uppercase tracking-tight font-display mt-0.5">Programar Sesión</h2>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Asigna fecha, hora y titular corporativo.</p>
                  </div>
                  <button 
                    type="button" 
                    onClick={() => setIsBookingModalOpen(false)} 
                    className="modal-close-btn"
                  >
                    <Icon name="close" className="!text-lg" />
                  </button>
                </div>

                <form onSubmit={handleCreateReservation} className="space-y-4 flex-1 flex flex-col justify-between">
                  <div className="space-y-3.5">
                    {/* Member Select */}
                    <div>
                      <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Cliente / Titular</label>
                      <select 
                        value={newReservation.memberId} 
                        onChange={(e) => setNewReservation({ ...newReservation, memberId: e.target.value })} 
                        required 
                        className="w-full border border-slate-200 rounded-xl p-3 text-xs bg-slate-50/50 font-bold text-slate-900 focus:bg-white focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D]"
                      >
                        <option value="">Selecciona Miembro o Titular</option>
                        {members.map(m => (
                          <option key={m.id} value={m.id}>{(m.name || m.email).toUpperCase()}</option>
                        ))}
                      </select>
                    </div>

                    {/* Space Selector */}
                    <div>
                      <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Espacio Asignado</label>
                      <select 
                        value={newReservation.spaceId} 
                        onChange={(e) => setNewReservation({ ...newReservation, spaceId: e.target.value })} 
                        required 
                        className="w-full border border-slate-200 rounded-xl p-3 text-xs bg-slate-50/50 font-bold text-slate-900 focus:bg-white focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D]"
                      >
                        <option value="">Selecciona Espacio</option>
                        {spaces.map(s => (
                          <option key={s.id} value={s.id}>{s.name.toUpperCase()} (${s.price}/hr)</option>
                        ))}
                      </select>
                    </div>

                    {/* Date Picker */}
                    <div>
                      <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Fecha de Sesión</label>
                      <div className="relative">
                        <input 
                          type="date" 
                          value={newReservation.date} 
                          onChange={(e) => setNewReservation({ ...newReservation, date: e.target.value })} 
                          required 
                          className="w-full border border-slate-200 rounded-xl p-3 text-xs bg-slate-50/50 font-bold uppercase tracking-wider text-slate-900 focus:bg-white focus:border-[#11171D]" 
                        />
                      </div>
                    </div>

                    {/* Start Time Select (Time Pills) */}
                    <div>
                      <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Hora de Inicio</label>
                      <div className="grid grid-cols-4 gap-2">
                        {['09:00', '11:00', '14:00', '16:00'].map((time) => {
                          const isSelected = newReservation.startTime === time;
                          return (
                            <button
                              key={time}
                              type="button"
                              onClick={() => handleTimePillClick(time)}
                              className={`py-2 px-1 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border ${
                                isSelected 
                                  ? 'bg-[#11171D] text-[#FDE910] border-[#11171D] shadow-md font-display' 
                                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {time}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Duration Select */}
                    <div>
                      <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Duración de la Sesión</label>
                      <select 
                        value={durationHours} 
                        onChange={(e) => handleDurationChange(Number(e.target.value))} 
                        className="w-full border border-slate-200 rounded-xl p-3 text-xs bg-slate-50/50 font-bold text-slate-900 focus:bg-white focus:border-[#11171D]"
                      >
                        <option value={1}>1 Hora (Básico)</option>
                        <option value={2}>2 Horas (Recomendado)</option>
                        <option value={3}>3 Horas</option>
                        <option value={4}>Media Jornada (4 Horas)</option>
                        <option value={8}>Jornada Completa (8 Horas)</option>
                      </select>
                    </div>
                  </div>

                  {/* Pricing Breakdown & Action Buttons */}
                  <div className="space-y-4 pt-4 border-t border-slate-100 mt-4">
                    <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100 space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                        <span>Subtotal ({durationHours} hrs × ${hourlyRate})</span>
                        <span className="text-slate-700 font-mono font-bold">${subtotal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                        <span>ITBMS (7%)</span>
                        <span className="text-slate-700 font-mono font-bold">${tax.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-baseline pt-1.5 border-t border-slate-200/60">
                        <span className="text-xs font-black text-[#11171D] uppercase font-display">Total Liquidado</span>
                        <span className="text-lg font-black text-[#11171D] font-mono">${total.toFixed(2)}</span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-col gap-2 pt-1">
                      <button 
                        type="submit" 
                        disabled={submitLoading} 
                        className="w-full py-3.5 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-black/10 transition-all border-none cursor-pointer flex items-center justify-center gap-2 font-display"
                      >
                        <Icon name="check_circle" className="!text-base" />
                        {submitLoading ? 'Registrando en Plataforma...' : 'Confirmar Reserva'}
                      </button>
                      <button 
                        type="button" 
                        onClick={() => setIsBookingModalOpen(false)}
                        className="w-full py-2.5 text-slate-400 hover:text-slate-700 text-[10px] font-black uppercase tracking-widest transition-colors border-none bg-transparent cursor-pointer"
                      >
                        Descartar y Salir
                      </button>
                    </div>
                  </div>
                </form>
              </div>

            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default AdminDashboard;

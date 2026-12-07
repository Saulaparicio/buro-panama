import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../../supabase';
import { Space, Member, Reservation } from '../../types';
import { useNavigate } from 'react-router-dom';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import listPlugin from '@fullcalendar/list';
import { toast } from 'react-hot-toast';
import confetti from 'canvas-confetti';
import { sendReservationEmail } from '../../supabase';
import PremiumSelect from '../../components/ui/PremiumSelect';
import { useTenant } from '../../contexts/TenantContext';
import { Icon } from '../../components/ui/Icon';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { LabeledProgressIndicator } from '../../components/ui/LabeledProgressIndicator';

const ManageReservations: React.FC = () => {
    const confirmAction = useConfirm();
    const { tenant } = useTenant();
    const navigate = useNavigate();
    const [viewMode, setViewMode] = useState<'list' | 'calendar'>('calendar');
    const calendarRef = useRef<FullCalendar>(null);

    const [reservations, setReservations] = useState<Reservation[]>([]);
    const [spaces, setSpaces] = useState<Space[]>([]);
    const [members, setMembers] = useState<Member[]>([]);
    const [loading, setLoading] = useState(true);
    const [filterStatus, setFilterStatus] = useState('all');
    const [selectedMobileDate, setSelectedMobileDate] = useState<string>(() => new Date().toISOString().split('T')[0]);

    // Modals
    const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
    const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
    const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);

    const [newReservation, setNewReservation] = useState({
        memberId: '',
        spaceId: '',
        date: new Date().toISOString().split('T')[0],
        startTime: '09:00',
        endTime: '10:00',
        status: 'confirmed'
    });
    const [submitLoading, setSubmitLoading] = useState(false);

    const [stats, setStats] = useState({
        total: 0,
        confirmed: 0,
        pending: 0,
        uniqueSpaces: 0
    });

    const fetchData = async () => {
        if (!tenant?.id) return;

        try {
            setLoading(true);
            const [resData, spacesData, membersData] = await Promise.all([
                supabase.from('reservations')
                    .select('*')
                    .eq('tenant_id', tenant.id)
                    .order('start_time', { ascending: false }),
                supabase.from('spaces')
                    .select('*')
                    .eq('tenant_id', tenant.id),
                supabase.from('profiles')
                    .select('*')
                    .eq('tenant_id', tenant.id)
            ]);

            if (resData.error) throw resData.error;
            if (spacesData.error) throw spacesData.error;
            if (membersData.error) throw membersData.error;

            setReservations(resData.data || []);
            setSpaces(spacesData.data || []);
            setMembers(membersData.data || []);

            const res = resData.data || [];
            setStats({
                total: res.length,
                confirmed: res.filter(r => r.status === 'confirmed').length,
                pending: res.filter(r => r.status === 'pending').length,
                uniqueSpaces: new Set(res.map(r => r.space_id)).size
            });
        } catch (err) {
            console.error('Error fetching data:', err);
            toast.error('Error al sincronizar datos');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (tenant?.id) {
            fetchData();
        }
    }, [tenant?.id]);

    const handleCreateReservation = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitLoading(true);
        try {
            const startDateTime = new Date(`${newReservation.date}T${newReservation.startTime}`);
            const endDateTime = new Date(`${newReservation.date}T${newReservation.endTime}`);

            if (startDateTime >= endDateTime) {
                toast.error('La hora de fin debe ser posterior a la de inicio.');
                setSubmitLoading(false);
                return;
            }

            const { data: isAvailable, error: checkError } = await supabase.rpc('check_space_availability', {
                p_space_id: newReservation.spaceId,
                p_start_time: startDateTime.toISOString(),
                p_end_time: endDateTime.toISOString()
            });

            if (checkError) throw checkError;
            if (!isAvailable) {
                toast.error('El espacio no está disponible.');
                setSubmitLoading(false);
                return;
            }

            const { data: newResData, error } = await supabase.from('reservations').insert([{
                tenant_id: tenant?.id,
                member_id: newReservation.memberId,
                space_id: newReservation.spaceId,
                start_time: startDateTime.toISOString(),
                end_time: endDateTime.toISOString(),
                status: newReservation.status,
                reference_code: `RES-${Math.random().toString(36).substr(2, 6).toUpperCase()}`
            }]).select();

            if (error) throw error;
            
            if (newReservation.status === 'confirmed' && newResData && newResData.length > 0) {
                const insertedRes = newResData[0];
                const member = members.find(m => m.id === insertedRes.member_id);
                const space = spaces.find(s => s.id === insertedRes.space_id);
                if (member && space) {
                    await sendReservationEmail({
                        to: member.email,
                        memberName: member.name || 'Cliente',
                        spaceName: space.name,
                        reservationDate: `${new Date(insertedRes.start_time).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} a las ${new Date(insertedRes.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
                        tenantId: tenant?.id || ''
                    }).catch(err => console.error("Email error:", err));
                }
            }

            confetti({
                particleCount: 150,
                spread: 70,
                origin: { y: 0.6 },
                colors: ['#D4AF37', '#000000', '#FFFFFF']
            });

            await fetchData();
            setIsBookingModalOpen(false);
            toast.success('Reserva creada exitosamente.');

        } catch (err: any) {
            console.error('Error creating reservation:', err);
            toast.error('Error: ' + (err.message || 'Intente nuevamente.'));
        } finally {
            setSubmitLoading(false);
        }
    };

    const handleEventChange = async (changeInfo: any) => {
        const { event } = changeInfo;
        const id = event.id;
        const start = event.start.toISOString();
        const end = event.end ? event.end.toISOString() : start;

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
            toast.success('MOVIMIENTO SINCRONIZADO');
        } catch (err) {
            toast.error('ERROR DE SINCRONIZACIÓN');
            fetchData();
        }
    };

    const handleCancelReservation = async (id: string) => {
        const ok = await confirmAction({
            title: 'Anular reserva',
            message: '¿Desea anular esta reserva? Esta acción liberará el espacio en el calendario.',
            confirmLabel: 'Anular reserva',
            variant: 'danger',
        });
        if (!ok) return;
        setSubmitLoading(true);
        try {
            const { error } = await supabase
                .from('reservations')
                .update({ status: 'cancelled' })
                .eq('id', id);

            if (error) throw error;
            toast.success('RESERVA ANULADA');
            await fetchData();
            setIsDetailModalOpen(false);
        } catch (err: any) {
            toast.error('Error al anular: ' + err.message);
        } finally {
            setSubmitLoading(false);
        }
    };

    const handleUpdateSpace = async (spaceId: string) => {
        if (!selectedReservation) return;
        try {
            const { error } = await supabase
                .from('reservations')
                .update({ space_id: spaceId })
                .eq('id', selectedReservation.id);

            if (error) throw error;
            setSelectedReservation({ ...selectedReservation, space_id: spaceId });
            toast.success('ACTIVO ACTUALIZADO');
            fetchData();
        } catch (err: any) {
            toast.error('Error al actualizar espacio');
        }
    };

    const getNanoBananaAvatar = (index: number) => {
        return `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${index}&backgroundColor=b6e3f4,c0aede,d1d4f9`;
    };

    const filteredReservations = reservations.filter(res => {
        return filterStatus === 'all' || res.status === filterStatus;
    });

    const events = filteredReservations.map(res => {
        const space = spaces.find(s => s.id === res.space_id);
        const member = members.find(m => m.id === res.member_id);
        
        const isConfirmed = res.status === 'confirmed';
        const isPending = res.status === 'pending';
        const isCancelled = res.status === 'cancelled';

        // Buró Architectural Palette: high-contrast, bold, readable
        const bg = isConfirmed ? '#11171D' : isPending ? '#D97706' : '#DC2626';
        const border = isConfirmed ? '#11171D' : isPending ? '#B45309' : '#B91C1C';
        const text = '#FFFFFF';

        return {
            id: res.id,
            title: `${space?.name || 'Espacio'} - ${member?.name || member?.email || 'Cliente'}`,
            start: res.start_time,
            end: res.end_time,
            backgroundColor: bg,
            borderColor: border,
            textColor: text,
            display: 'block',
            extendedProps: { 
                ...res,
                spaceName: space?.name || 'Espacio',
                memberName: member?.name || member?.email || 'Cliente',
                spaceCapacity: space?.capacity || 10,
                spacePrice: space?.price || 45,
            }
        };
    });

    return (
        <div className="space-y-8 sm:space-y-12 pb-12 max-w-[1600px] mx-auto px-1 sm:px-4 md:px-6">
            {/* Executive Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
                <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.22em] text-stone-400 mb-1">
                        OPERACIONES • GESTIÓN DE ESPACIOS
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-black text-[#11171D] tracking-tight uppercase font-display">
                        RESERVAS & AGENDA
                    </h1>
                    <p className="text-xs text-stone-500 mt-1 font-semibold">
                        Control maestro de disponibilidad, aprobaciones y calendario en tiempo real ({filteredReservations.length} registros)
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="flex bg-white p-1 rounded-xl border border-stone-200/80 shadow-sm self-start sm:self-auto">
                        <button
                            type="button"
                            onClick={() => setViewMode('calendar')}
                            className={`px-3.5 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border-none cursor-pointer ${viewMode === 'calendar' ? 'bg-[#11171D] text-[#FDE910]' : 'bg-transparent text-stone-500 hover:text-[#11171D]'}`}
                        >
                            <Icon name="calendar_today" className="!text-sm" />
                            Calendario
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('list')}
                            className={`px-3.5 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border-none cursor-pointer ${viewMode === 'list' ? 'bg-[#11171D] text-[#FDE910]' : 'bg-transparent text-stone-500 hover:text-[#11171D]'}`}
                        >
                            <Icon name="list_alt" className="!text-sm" />
                            Lista
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={() => setIsBookingModalOpen(true)}
                        className="w-full sm:w-auto px-5 py-3 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-2xl text-xs font-black uppercase tracking-[0.15em] transition-all flex items-center justify-center gap-2 shadow-md border-none cursor-pointer"
                    >
                        <Icon name="add" className="!text-base" />
                        Nueva Reserva
                    </button>
                </div>
            </div>

            {/* KPI Analytics Strip (2x2 on mobile, 4-col on desktop) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
                {[
                    { label: 'Reservas Confirmadas', value: stats.confirmed, icon: 'verified', badge: '+15% este mes', colorClass: 'bg-emerald-500 shadow-emerald-500/20 border-emerald-400/20' },
                    { label: 'Pendientes', value: stats.pending, icon: 'pending', badge: 'Por aprobar', colorClass: 'bg-amber-500 shadow-amber-500/20 border-amber-400/20' },
                    { label: 'Volumen Total', value: stats.total, icon: 'receipt_long', badge: 'Registradas', colorClass: 'bg-blue-600 shadow-blue-600/20 border-blue-400/20' },
                    { label: 'Áreas en Uso', value: stats.uniqueSpaces, icon: 'architecture', badge: 'Espacios activos', colorClass: 'bg-indigo-600 shadow-indigo-600/20 border-indigo-400/20' },
                ].map((stat, idx) => (
                    <div key={idx} className={`group relative overflow-hidden flex flex-col justify-between min-h-[140px] sm:min-h-[170px] ${stat.colorClass.split(' ')[0]} text-white rounded-2xl sm:rounded-3xl p-4 sm:p-7 shadow-lg ${stat.colorClass.split(' ')[1]} border ${stat.colorClass.split(' ')[2]} hover:-translate-y-1 hover:shadow-xl transition-all duration-300`}>
                        <div className="absolute -right-6 top-1/2 -translate-y-1/2 text-white/15 group-hover:text-white/25 group-hover:scale-105 group-hover:rotate-3 transition-all duration-500 pointer-events-none select-none">
                            <Icon name={stat.icon} size={170} className="leading-none" />
                        </div>
                        <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.18em] text-white/85 relative z-10 font-display">{stat.label}</p>
                        <div className="relative z-10 space-y-2 sm:space-y-3">
                            <p className="text-3xl sm:text-5xl font-black tracking-tight font-display text-white leading-none">{stat.value}</p>
                            <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-[9px] sm:text-[10px] font-bold tracking-wide shadow-sm">
                                {stat.badge}
                            </span>
                        </div>
                    </div>
                ))}
            </div>

            {loading ? (
                <div className="py-48 flex flex-col items-center justify-center gap-12">
                    <LabeledProgressIndicator 
                      labels={['Sincronizando Disponibilidad...', 'Consultando reservas...', 'Actualizando calendario...']} 
                      intervalMs={1200} 
                    />
                </div>
            ) : viewMode === 'calendar' ? (
                <>
                    {/* Mobile Day-Strip Agenda (< 768px) matching Figma Mobile */}
                    <div className="md:hidden bg-white border border-stone-200/80 rounded-2xl shadow-sm p-4 space-y-4">
                        {(() => {
                            const baseDate = new Date(`${selectedMobileDate}T12:00:00`);
                            const dayOfWeek = baseDate.getDay();
                            const sunday = new Date(baseDate);
                            sunday.setDate(baseDate.getDate() - dayOfWeek);

                            const weekDays = Array.from({ length: 7 }, (_, i) => {
                                const d = new Date(sunday);
                                d.setDate(sunday.getDate() + i);
                                const iso = d.toISOString().split('T')[0];
                                const dayLabel = d.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '').toUpperCase();
                                const dayNum = d.getDate();
                                const hasEvents = reservations.some(r => r.start_time.split('T')[0] === iso);
                                return { iso, dayLabel, dayNum, hasEvents };
                            });

                            const shiftWeek = (deltaDays: number) => {
                                const next = new Date(baseDate);
                                next.setDate(baseDate.getDate() + deltaDays);
                                setSelectedMobileDate(next.toISOString().split('T')[0]);
                            };

                            const dayReservations = filteredReservations
                                .filter(r => r.start_time.split('T')[0] === selectedMobileDate)
                                .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());

                            return (
                                <>
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="text-xs font-black uppercase tracking-wider text-[#11171D] font-display">
                                            {baseDate.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}
                                        </p>
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => shiftWeek(-7)}
                                                className="size-8 rounded-lg bg-[#FBFBFA] border border-stone-200/80 flex items-center justify-center text-[#11171D] cursor-pointer"
                                                aria-label="Semana anterior"
                                            >
                                                <Icon name="chevron_left" className="!text-base" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedMobileDate(new Date().toISOString().split('T')[0])}
                                                className="px-2.5 h-8 rounded-lg bg-[#FBFBFA] border border-stone-200/80 text-[10px] font-black uppercase tracking-wider text-[#11171D] cursor-pointer"
                                            >
                                                Hoy
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => shiftWeek(7)}
                                                className="size-8 rounded-lg bg-[#FBFBFA] border border-stone-200/80 flex items-center justify-center text-[#11171D] cursor-pointer"
                                                aria-label="Semana siguiente"
                                            >
                                                <Icon name="chevron_right" className="!text-base" />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-7 gap-1.5">
                                        {weekDays.map((wd) => {
                                            const isSelected = wd.iso === selectedMobileDate;
                                            return (
                                                <button
                                                    key={wd.iso}
                                                    type="button"
                                                    onClick={() => setSelectedMobileDate(wd.iso)}
                                                    className={`py-2.5 rounded-xl flex flex-col items-center justify-center gap-1 transition-all border cursor-pointer ${
                                                        isSelected
                                                            ? 'bg-[#11171D] text-[#FDE910] border-[#11171D] shadow-sm'
                                                            : 'bg-[#FBFBFA] text-[#11171D] border-stone-200/80'
                                                    }`}
                                                >
                                                    <span className={`text-[9px] font-black tracking-wider ${isSelected ? 'text-[#FDE910]/80' : 'text-stone-400'}`}>
                                                        {wd.dayLabel}
                                                    </span>
                                                    <span className="text-xs font-black font-display">{wd.dayNum}</span>
                                                    <span className={`size-1.5 rounded-full ${wd.hasEvents ? (isSelected ? 'bg-[#FDE910]' : 'bg-emerald-500') : 'bg-transparent'}`} />
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <div className="space-y-3 pt-1">
                                        {dayReservations.length > 0 ? (
                                            dayReservations.map((res) => {
                                                const space = spaces.find(s => s.id === res.space_id);
                                                const member = members.find(m => m.id === res.member_id);
                                                const start = new Date(res.start_time);
                                                const end = new Date(res.end_time);
                                                const isPending = res.status === 'pending';
                                                const isCancelled = res.status === 'cancelled';

                                                return (
                                                    <div
                                                        key={res.id}
                                                        onClick={() => {
                                                            setSelectedReservation(res);
                                                            setIsDetailModalOpen(true);
                                                        }}
                                                        className={`p-4 rounded-2xl bg-[#FBFBFA] border border-stone-200/80 border-l-4 active:scale-[0.99] transition-all cursor-pointer space-y-2 ${
                                                            isPending ? 'border-l-amber-500' : isCancelled ? 'border-l-rose-500' : 'border-l-[#11171D]'
                                                        }`}
                                                    >
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="font-mono text-[11px] font-bold text-[#11171D] bg-white border border-stone-200/80 px-2.5 py-1 rounded-lg">
                                                                {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} — {end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                            </span>
                                                            <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                                                isPending ? 'bg-amber-50 text-amber-700' : isCancelled ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                                                            }`}>
                                                                {isPending ? 'Pendiente' : isCancelled ? 'Anulada' : 'Confirmada'}
                                                            </span>
                                                        </div>
                                                        <p className="text-sm font-black text-[#11171D] leading-tight">
                                                            {space?.name || 'Espacio'}
                                                        </p>
                                                        <p className="text-xs font-medium text-stone-500 truncate">
                                                            {member?.name || member?.email || 'Cliente'} • <span className="font-mono text-[10px]">#{res.reference_code}</span>
                                                        </p>
                                                    </div>
                                                );
                                            })
                                        ) : (
                                            <div className="py-10 px-4 rounded-2xl bg-[#FBFBFA] border border-dashed border-stone-200 text-center space-y-3">
                                                <p className="text-xs font-bold text-stone-400 uppercase tracking-wider">
                                                    Sin reservas para este día
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setNewReservation(prev => ({ ...prev, date: selectedMobileDate }));
                                                        setIsBookingModalOpen(true);
                                                    }}
                                                    className="px-4 py-2.5 rounded-xl bg-[#11171D] text-[#FDE910] text-[10px] font-black uppercase tracking-wider border-none cursor-pointer"
                                                >
                                                    + Programar este día
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </>
                            );
                        })()}
                    </div>

                    {/* Desktop FullCalendar (>= 768px) */}
                    <div className="hidden md:block bg-white border border-stone-200/80 rounded-2xl sm:rounded-3xl shadow-sm group/calendar fc-theme-custom min-h-[500px] sm:min-h-[820px] overflow-x-auto relative">
                    <div className="p-1 sm:p-6 lg:p-10">
                        <div className="absolute inset-0 bg-[radial-gradient(var(--on-surface)_0.5px,transparent_0.5px)] [background-size:24px_24px] opacity-[0.03] pointer-events-none rounded-[2rem]"></div>
                        <FullCalendar
                            ref={calendarRef}
                            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, listPlugin]}
                            initialView={typeof window !== 'undefined' && window.innerWidth < 768 ? 'listWeek' : 'timeGridWeek'}
                            events={events}
                            editable={true}
                            selectable={false}
                            selectMirror={true}
                            dayMaxEvents={true}
                            navLinks={true}
                            navLinkDayClick={(date) => {
                                const dateStr = date.toISOString().split('T')[0];
                                setNewReservation({
                                    ...newReservation,
                                    date: dateStr,
                                    startTime: '09:00',
                                    endTime: '10:00'
                                });
                                setIsBookingModalOpen(true);
                            }}
                            headerToolbar={{
                                left: 'prev,next today',
                                center: 'title',
                                right: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek'
                            }}
                            eventClick={(info) => {
                                setSelectedReservation(info.event.extendedProps as Reservation);
                                setIsDetailModalOpen(true);
                            }}
                            eventDrop={handleEventChange}
                            eventResize={handleEventChange}
                            dragRevertDuration={0}
                            eventDragMinDistance={5}
                            height="auto"
                            slotMinTime="07:00:00"
                            slotMaxTime="22:00:00"
                            allDaySlot={false}
                            eventTimeFormat={{
                                hour: '2-digit',
                                minute: '2-digit',
                                meridiem: false,
                                hour12: false
                            }}
                            eventDisplay="block"
                            eventContent={(eventInfo) => {
                                const status = eventInfo.event.extendedProps?.status || 'confirmed';
                                const isPending = status === 'pending';
                                const isCancelled = status === 'cancelled';
                                const isConfirmed = !isPending && !isCancelled;
                                
                                const spaceName = eventInfo.event.extendedProps?.spaceName || 'Espacio';
                                const memberName = eventInfo.event.extendedProps?.memberName || '';

                                const cardBg = isConfirmed 
                                    ? 'bg-[#11171D] text-white border-l-[3.5px] border-l-[#FDE910]'
                                    : isPending 
                                    ? 'bg-[#D97706] text-white border-l-[3.5px] border-l-[#FDE68A]'
                                    : 'bg-[#DC2626] text-white border-l-[3.5px] border-l-rose-200';

                                const badgeStyle = isConfirmed
                                    ? 'bg-[#FDE910] text-[#11171D]'
                                    : 'bg-white/25 text-white';

                                const statusText = isConfirmed ? 'CONFIRMADA' : isPending ? 'PENDIENTE' : 'ANULADA';

                                return (
                                    <div className={`w-full h-full p-2 rounded-xl flex flex-col justify-between overflow-hidden shadow-md transition-all hover:scale-[1.01] hover:shadow-lg cursor-pointer select-none ${cardBg}`}>
                                        <div className="flex items-center justify-between gap-1.5 leading-none">
                                            <span className="text-[10px] font-black uppercase tracking-tight truncate font-display">
                                                {spaceName}
                                            </span>
                                            <span className={`text-[7px] font-black uppercase px-1.5 py-0.5 rounded-full tracking-wider shrink-0 ${badgeStyle}`}>
                                                {statusText}
                                            </span>
                                        </div>
                                        {memberName && (
                                            <div className="text-[8px] font-bold text-white/85 truncate leading-tight mt-1">
                                                {memberName}
                                            </div>
                                        )}
                                        <div className="text-[8px] font-mono font-bold tracking-tight mt-1 text-[#FDE910] flex items-center gap-1 opacity-90">
                                            <span>⏱ {eventInfo.timeText}</span>
                                        </div>
                                    </div>
                                );
                            }}
                        />
                    </div>
                </div>
                </>
            ) : (
                <div className="bg-white border border-stone-200/80 rounded-2xl sm:rounded-3xl shadow-sm overflow-hidden animate-slide">
                    <div className="p-5 sm:p-8 border-b border-stone-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
                        <div className="flex items-center gap-4">
                            <div className="size-12 sm:size-14 rounded-2xl bg-[#11171D] flex items-center justify-center text-[#FDE910] shadow-md shrink-0">
                                <Icon name="inventory_2" className="!text-2xl" />
                            </div>
                            <div>
                                <h2 className="text-xl sm:text-2xl font-black text-[#11171D] tracking-tight uppercase font-display leading-none">
                                    Bitácora de Operaciones
                                </h2>
                                <p className="text-[10px] font-bold text-stone-400 uppercase tracking-[0.2em] mt-1">
                                    {filteredReservations.length} Registros Activos
                                </p>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 p-1.5 bg-[#FBFBFA] border border-stone-200/80 rounded-2xl w-full lg:w-auto">
                            {['all', 'confirmed', 'pending', 'cancelled'].map(status => (
                                <button
                                    key={status}
                                    type="button"
                                    onClick={() => setFilterStatus(status)}
                                    className={`px-3 sm:px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border-none cursor-pointer ${filterStatus === status ? 'bg-[#11171D] text-[#FDE910] shadow-sm' : 'bg-transparent text-stone-500 hover:text-[#11171D]'}`}
                                >
                                    {status === 'all' ? 'Todas' : status === 'confirmed' ? 'Confirmadas' : status === 'pending' ? 'Pendientes' : 'Canceladas'}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Mobile Cards (< 768px) */}
                    <div className="md:hidden p-4 space-y-3">
                        {filteredReservations.map((res, i) => {
                            const space = spaces.find(s => s.id === res.space_id);
                            const member = members.find(m => m.id === res.member_id);
                            const startTime = new Date(res.start_time);
                            const endTime = new Date(res.end_time);

                            return (
                                <div
                                    key={res.id}
                                    onClick={() => {
                                        setSelectedReservation(res);
                                        setIsDetailModalOpen(true);
                                    }}
                                    className="p-4 rounded-2xl bg-[#FBFBFA] border border-stone-200/80 active:scale-[0.99] transition-all cursor-pointer space-y-3"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-mono text-[11px] font-bold text-[#11171D] bg-white border border-stone-200/80 px-2.5 py-1 rounded-lg">
                                            {startTime.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }).toUpperCase()} • {startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                        <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider shrink-0 ${
                                            res.status === 'confirmed'
                                                ? 'bg-emerald-50 text-emerald-700'
                                                : res.status === 'pending'
                                                    ? 'bg-amber-50 text-amber-700'
                                                    : 'bg-rose-50 text-rose-700'
                                        }`}>
                                            {res.status === 'confirmed' ? 'Validada' : res.status === 'pending' ? 'Pendiente' : res.status === 'completed' ? 'Completada' : 'Anulada'}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="size-10 rounded-xl overflow-hidden bg-stone-200 shrink-0">
                                            <img src={getNanoBananaAvatar(i)} className="w-full h-full object-cover" alt="" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm font-black text-[#11171D] truncate">{space?.name || 'Espacio no Definido'}</p>
                                            <p className="text-xs font-medium text-stone-500 truncate">{member?.name || 'Cliente Anónimo'} • <span className="font-mono text-[10px]">#{res.reference_code}</span></p>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Desktop Table (>= 768px) */}
                    <div className="hidden md:block overflow-x-auto no-scrollbar">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-[#FBFBFA] text-[10px] uppercase font-black tracking-[0.2em] text-stone-400 border-b border-stone-200/80">
                                    <th className="px-8 py-5">Cliente / Identidad</th>
                                    <th className="px-8 py-5">Activo / Espacio</th>
                                    <th className="px-8 py-5">Cronograma</th>
                                    <th className="px-8 py-5 text-right">Estado Actual</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                                {filteredReservations.map((res, i) => {
                                    const space = spaces.find(s => s.id === res.space_id);
                                    const member = members.find(m => m.id === res.member_id);
                                    const startTime = new Date(res.start_time);
                                    const endTime = new Date(res.end_time);

                                    return (
                                        <tr
                                            key={res.id}
                                            className="hover:bg-[#FBFBFA] transition-colors group cursor-pointer"
                                            onClick={() => {
                                                setSelectedReservation(res);
                                                setIsDetailModalOpen(true);
                                            }}
                                        >
                                            <td className="px-8 py-5">
                                                <div className="flex items-center gap-4">
                                                    <div className="size-11 rounded-xl overflow-hidden bg-stone-100 flex items-center justify-center border border-stone-200/60 shrink-0">
                                                        <img src={getNanoBananaAvatar(i)} className="w-full h-full object-cover" alt="" />
                                                    </div>
                                                    <div className="space-y-0.5 min-w-0">
                                                        <p className="font-bold text-sm text-[#11171D] tracking-tight truncate">{member?.name || 'Cliente Anónimo'}</p>
                                                        <p className="text-[10px] font-mono font-bold text-stone-400 uppercase">#REF: {res.reference_code}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-8 py-5">
                                                <span className="text-sm font-bold text-[#11171D] tracking-tight">{space?.name || 'Espacio no Definido'}</span>
                                            </td>
                                            <td className="px-8 py-5">
                                                <div className="space-y-0.5">
                                                    <p className="text-xs font-bold text-[#11171D] uppercase">
                                                        {startTime.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()}
                                                    </p>
                                                    <p className="text-[11px] font-mono font-medium text-stone-500 flex items-center gap-1.5">
                                                        <Icon name="schedule" className="!text-xs" />
                                                        {startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} — {endTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </p>
                                                </div>
                                            </td>
                                            <td className="px-8 py-5 text-right">
                                                <span className={`px-3.5 py-1.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                                    res.status === 'confirmed'
                                                        ? 'bg-emerald-50 text-emerald-700'
                                                        : res.status === 'pending'
                                                            ? 'bg-amber-50 text-amber-700'
                                                            : 'bg-rose-50 text-rose-700'
                                                }`}>
                                                    {res.status === 'confirmed' ? 'Validada' : res.status === 'pending' ? 'Pendiente' : res.status === 'completed' ? 'Completada' : 'Anulada'}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Manual Booking Modal */}
            {isBookingModalOpen && (() => {
                const selectedSpace = spaces.find(s => s.id === newReservation.spaceId) || spaces[0];
                const hourlyRate = selectedSpace ? selectedSpace.price : 45;
                
                // Calculate duration and prices
                const [startH, startM] = newReservation.startTime.split(':').map(Number);
                const [endH, endM] = newReservation.endTime.split(':').map(Number);
                const durationMinutes = (endH * 60 + endM) - (startH * 60 + startM);
                const durationHours = durationMinutes > 0 ? durationMinutes / 60 : 1;
                
                const itbmsRate = Number(tenant?.settings?.billing?.itbmsRate ?? 7);
                const subtotal = hourlyRate * durationHours;
                const tax = subtotal * (itbmsRate / 100);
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
                        <div className="modal-container max-w-5xl !rounded-[2rem] sm:!rounded-[2.5rem] !overflow-y-auto md:!overflow-hidden flex flex-col md:flex-row bg-white border border-slate-200 shadow-2xl relative">
                            {/* Mobile Floating Close Button (always visible top-right) */}
                            <button
                                type="button"
                                onClick={() => setIsBookingModalOpen(false)}
                                aria-label="Cerrar modal"
                                className="md:hidden absolute top-4 right-4 z-30 size-9 rounded-full bg-white/95 text-[#11171D] shadow-lg border border-stone-200 flex items-center justify-center cursor-pointer"
                            >
                                <Icon name="close" className="!text-lg" />
                            </button>
                            
                            {/* Left Pane - Space Details */}
                            <div className="w-full md:w-[55%] p-5 sm:p-6 md:p-8 space-y-5 sm:space-y-6 flex flex-col justify-between bg-slate-50/50 md:border-r border-slate-100 shrink-0">
                                {/* Image Header with Badge & Title Overlay */}
                                <div className="relative rounded-2xl overflow-hidden h-44 sm:h-60 shadow-md bg-slate-900 group">
                                    <img 
                                        alt={selectedSpace?.name || "Space Preview"} 
                                        className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500" 
                                        src={selectedSpace?.images?.[0] || "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=800"} 
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-[#11171D]/90 via-[#11171D]/30 to-transparent flex flex-col justify-end p-6">
                                        <div className="flex items-center gap-2 mb-2">
                                            <span className="bg-[#FDE910] text-[#11171D] text-[9px] font-black uppercase px-2.5 py-1 rounded-full shadow-sm tracking-widest">
                                                MMG Tower • Costa del Este
                                            </span>
                                            <span className="bg-white/20 backdrop-blur-md text-white text-[9px] font-black uppercase px-2.5 py-1 rounded-full tracking-widest">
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
                                    <div className="bg-white border border-slate-200/80 p-3.5 rounded-2xl flex items-center gap-3 shadow-sm">
                                        <div className="size-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-800">
                                            <Icon name="groups" className="!text-lg" />
                                        </div>
                                        <div>
                                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Capacidad</p>
                                            <p className="text-xs font-black text-[#11171D] uppercase tracking-tight">{selectedSpace?.capacity || 12} Pers.</p>
                                        </div>
                                    </div>
                                    {/* Precio */}
                                    <div className="bg-white border border-slate-200/80 p-3.5 rounded-2xl flex items-center gap-3 shadow-sm">
                                        <div className="size-9 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
                                            <Icon name="payments" className="!text-lg" />
                                        </div>
                                        <div>
                                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Tarifa</p>
                                            <p className="text-xs font-black text-[#11171D] uppercase tracking-tight">${hourlyRate}/hr</p>
                                        </div>
                                    </div>
                                    {/* Ubicación */}
                                    <div className="bg-white border border-slate-200/80 p-3.5 rounded-2xl flex items-center gap-3 shadow-sm">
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
                                        className="modal-close-btn hidden md:flex"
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
                                        <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200/70 space-y-1.5 text-xs">
                                            <div className="flex justify-between text-stone-600 font-bold uppercase tracking-wider text-[11px]">
                                                <span>Subtotal ({durationHours} hrs × ${hourlyRate})</span>
                                                <span className="text-[#11171D] font-mono font-bold tabular-nums">${subtotal.toFixed(2)}</span>
                                            </div>
                                            <div className="flex justify-between text-stone-600 font-bold uppercase tracking-wider text-[11px]">
                                                <span>ITBMS ({itbmsRate}%)</span>
                                                <span className="text-[#11171D] font-mono font-bold tabular-nums">${tax.toFixed(2)}</span>
                                            </div>
                                            <div className="flex justify-between items-baseline pt-1.5 border-t border-stone-200">
                                                <span className="text-xs font-black text-[#11171D] uppercase font-display">Total Liquidado</span>
                                                <span className="text-lg font-black text-[#11171D] font-mono tabular-nums">${total.toFixed(2)}</span>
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

            {/* Detail Modal - Dossier Corporativo Buró */}
            {isDetailModalOpen && selectedReservation && (() => {
                const space = spaces.find(s => s.id === selectedReservation.space_id);
                const member = members.find(m => m.id === selectedReservation.member_id);
                const isCancelled = selectedReservation.status === 'cancelled';
                const isConfirmed = selectedReservation.status === 'confirmed';
                
                return (
                    <div className="modal-backdrop" role="dialog" aria-modal="true">
                        <div className="modal-container max-w-lg !rounded-[2.5rem] bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col">
                            
                            {/* Left/Top: Space Image Banner */}
                            <div className="p-6 pb-0">
                                <div className="w-full h-48 rounded-2xl overflow-hidden relative bg-[#11171D] group shadow-inner">
                                    <img 
                                        src={space?.images?.[0] || "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=800"} 
                                        className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500"
                                        alt={space?.name}
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-[#11171D]/90 via-transparent to-transparent flex items-end justify-between p-4">
                                        <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 shadow-md ${
                                            isConfirmed 
                                                ? 'bg-[#11171D] text-[#FDE910] border border-[#FDE910]/40' 
                                                : isCancelled
                                                ? 'bg-rose-600 text-white'
                                                : 'bg-amber-500 text-white'
                                        }`}>
                                            <Icon name={isConfirmed ? 'verified' : isCancelled ? 'cancel' : 'pending'} className="text-[14px]" />
                                            {isConfirmed ? 'Validada en Firme' : isCancelled ? 'Anulada' : 'En Espera'}
                                        </span>
                                        <span className="text-[9px] font-mono font-bold text-white/80 bg-black/40 backdrop-blur-md px-2.5 py-1 rounded-full uppercase">
                                            REF: {selectedReservation.reference_code}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            
                            {/* Details Content */}
                            <div className="p-6 flex flex-col gap-5">
                                
                                {/* Header */}
                                <div className="flex justify-between items-start">
                                    <div>
                                        <span className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 font-display">Dossier de Operación</span>
                                        <h2 className="text-2xl font-black text-[#11171D] uppercase tracking-tight font-display mt-0.5">{space?.name || 'Espacio'}</h2>
                                        <p className="text-[11px] font-bold text-slate-400 flex items-center gap-1 uppercase tracking-wider mt-0.5">
                                            <Icon name="location_on" className="text-[14px] text-amber-500" />
                                            MMG Tower • Costa del Este, Piso 4
                                        </p>
                                    </div>
                                    <button onClick={() => setIsDetailModalOpen(false)} className="modal-close-btn">
                                        <Icon name="close" className="!text-lg" />
                                    </button>
                                </div>
                                
                                {/* Primary Details Box */}
                                <div className="grid grid-cols-2 gap-3 p-4 bg-slate-50 border border-slate-100 rounded-2xl">
                                    <div>
                                        <p className="text-[8px] uppercase tracking-widest text-slate-400 font-black mb-1">Fecha & Horario</p>
                                        <p className="text-xs font-black text-[#11171D] uppercase tracking-tight">
                                            {new Date(selectedReservation.start_time).toLocaleDateString('es-ES', { month: 'short', day: 'numeric', year: 'numeric' })}
                                        </p>
                                        <p className="text-[10px] text-slate-600 font-mono font-bold uppercase mt-0.5">
                                            {new Date(selectedReservation.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })} - {new Date(selectedReservation.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[8px] uppercase tracking-widest text-slate-400 font-black mb-1">Inversión Estimada</p>
                                        <p className="text-xs font-black text-[#11171D] uppercase tracking-tight">${space?.price || 45}.00 / hr</p>
                                        <p className="text-[10px] text-emerald-600 font-black uppercase tracking-wider mt-0.5 flex items-center gap-1">
                                            <Icon name="check_circle" className="!text-xs" /> Sincronizado
                                        </p>
                                    </div>
                                </div>
                                
                                {/* Host / Member Info */}
                                <div className="flex items-center gap-3.5 p-3.5 bg-white border border-slate-200/80 rounded-2xl shadow-xs">
                                    <div className="size-10 rounded-full bg-slate-100 overflow-hidden shadow-xs flex items-center justify-center shrink-0 border border-slate-200">
                                        <img className="w-full h-full object-cover" src={getNanoBananaAvatar(0)} alt="Avatar" />
                                    </div>
                                    <div className="overflow-hidden">
                                        <p className="text-[8px] text-slate-400 uppercase font-black tracking-widest leading-none mb-1">Titular Corporativo</p>
                                        <p className="text-xs font-black text-[#11171D] uppercase tracking-tight truncate leading-none">{member?.name || member?.email || 'Cliente Registrado'}</p>
                                        {member?.email && <p className="text-[10px] font-bold text-slate-400 truncate mt-1 leading-none">{member.email}</p>}
                                    </div>
                                </div>
                                
                                {/* Espacio / Reassign Select */}
                                <div>
                                    <p className="text-[9px] uppercase tracking-wider text-slate-500 font-black mb-1.5">Reasignar Espacio</p>
                                    <PremiumSelect 
                                        value={selectedReservation.space_id}
                                        options={spaces.map(s => ({ value: s.id, label: `${s.name.toUpperCase()} ($${s.price}/HR)` }))}
                                        onChange={(val) => handleUpdateSpace(val)}
                                        placeholder="SELECCIONAR ESPACIO..."
                                        className="!mb-0 shadow-xs"
                                    />
                                </div>
                                
                                {/* Actions */}
                                <div className="flex gap-2.5 pt-4 border-t border-slate-100">
                                    <button 
                                        onClick={() => setIsDetailModalOpen(false)} 
                                        className="flex-[2] bg-[#11171D] text-[#FDE910] hover:bg-black py-3.5 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-md transition-all flex items-center justify-center gap-2 border-none cursor-pointer font-display"
                                    >
                                        Cerrar Dossier
                                    </button>
                                    {!isCancelled && (
                                        <button 
                                            onClick={() => handleCancelReservation(selectedReservation.id)} 
                                            className="flex-1 bg-rose-50 text-rose-600 hover:bg-rose-100 py-3.5 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5 border-none cursor-pointer font-display"
                                        >
                                            <Icon name="cancel" className="!text-sm" />
                                            Anular
                                        </button>
                                    )}
                                </div>
                                
                            </div>
                        </div>
                    </div>
                );
            })()}

            <style>{`
                .fc { font-family: 'Manrope', 'Plus Jakarta Sans', sans-serif !important; --fc-border-color: #E2E8F0 !important; }
                .fc .fc-toolbar-title { font-size: 1.25rem !important; font-weight: 900 !important; text-transform: uppercase !important; letter-spacing: -0.02em !important; color: #11171D !important; font-family: 'Manrope', sans-serif !important; }
                .fc .fc-button { background: #FFFFFF !important; border: 1px solid #E2E8F0 !important; color: #11171D !important; font-size: 11px !important; font-weight: 800 !important; border-radius: 12px !important; padding: 8px 16px !important; text-transform: uppercase !important; letter-spacing: 0.1em !important; box-shadow: 0 1px 3px rgba(0,0,0,0.04) !important; transition: all 0.2s ease !important; }
                .fc .fc-button:hover { background: #F8F8F7 !important; border-color: #CBD5E1 !important; color: #11171D !important; }
                .fc .fc-button-active, .fc .fc-button-primary:not(:disabled).fc-button-active { background: #11171D !important; color: #FDE910 !important; border-color: #11171D !important; font-weight: 900 !important; box-shadow: 0 4px 12px rgba(17, 23, 29, 0.2) !important; }
                
                /* Column Headers (Sun, Mon, Tue...) - 100% High Contrast */
                .fc .fc-col-header-cell { padding: 12px 0 !important; background-color: #F8F8F7 !important; border-bottom: 2px solid #E2E8F0 !important; }
                .fc .fc-col-header-cell-cushion, .fc a.fc-col-header-cell-cushion { font-size: 11px !important; font-weight: 800 !important; text-transform: uppercase !important; letter-spacing: 0.15em !important; color: #11171D !important; text-decoration: none !important; }
                
                /* Day numbers in Month/Day grids */
                .fc .fc-daygrid-day-number, .fc a.fc-daygrid-day-number { font-size: 13px !important; font-weight: 800 !important; color: #11171D !important; text-decoration: none !important; padding: 8px 10px !important; }
                .fc .fc-day-other .fc-daygrid-day-number, .fc .fc-day-other a.fc-daygrid-day-number { color: #94A3B8 !important; opacity: 0.6 !important; }
                .fc .fc-day-today { background-color: rgba(253, 233, 16, 0.08) !important; }
                .fc .fc-day-today .fc-daygrid-day-number, .fc .fc-day-today a.fc-daygrid-day-number { background-color: #11171D !important; color: #FDE910 !important; border-radius: 8px !important; padding: 2px 8px !important; margin: 4px !important; display: inline-block !important; }

                /* Time slot labels */
                .fc .fc-timegrid-slot-label-cushion, .fc .fc-timegrid-axis-cbox { font-size: 11px !important; font-weight: 700 !important; color: #11171D !important; font-family: 'JetBrains Mono', monospace !important; }
                .fc-timegrid-slot { height: 50px !important; border-bottom: 1px solid #F1F1F0 !important; }
                .fc-theme-custom .fc-scrollgrid { border-radius: 24px !important; overflow: hidden !important; border: 1px solid #E2E8F0 !important; background: #FFFFFF !important; box-shadow: 0 4px 16px rgba(0,0,0,0.03) !important; }

                /* Event Cards in All Views: High Contrast, Solid Colors, No White Artifacts */
                .fc-event { 
                    border: none !important; 
                    background: transparent !important;
                    box-shadow: none !important;
                    cursor: pointer !important;
                    transition: none !important;
                }
                .fc-daygrid-event {
                    margin: 2px 4px !important;
                    border-radius: 12px !important;
                    background: transparent !important;
                }
                .fc-daygrid-event-dot {
                    display: none !important;
                }
                .fc-event-main {
                    padding: 0 !important;
                    color: inherit !important;
                    height: 100% !important;
                }
                .fc-timegrid-event {
                    border-radius: 12px !important;
                    overflow: hidden !important;
                    background: transparent !important;
                    box-shadow: 0 4px 14px rgba(17, 23, 29, 0.12) !important;
                }
                .fc-timegrid-event-harness {
                    margin: 0 2px !important;
                }
                .fc-event:hover { transform: scale(1.02); z-index: 50 !important; transition: transform 0.2s ease !important; }
                .fc-event-dragging { transform: none !important; opacity: 0.8 !important; }

                /* FIX DEFINITIVO PARA DESFASE FANTASMA (OFFSET FIX) */
                .fc-event-mirror {
                    position: fixed !important;
                    z-index: 999999 !important;
                    pointer-events: none !important;
                    opacity: 0.8 !important;
                    margin: 0 !important;
                    transition: none !important;
                    will-change: top, left;
                }
                
                /* Neutralizar CUALQUIER contenedor que cree un nuevo contexto de coordenadas */
                body.fc-unselectable .card-workspace,
                body.fc-unselectable .space-y-12,
                body.fc-unselectable main,
                body.fc-unselectable .relative,
                body.fc-unselectable [class*="Transition"] > div {
                    transform: none !important;
                    perspective: none !important;
                    transition: none !important;
                    position: static !important; /* IMPORTANTE: Rompe el contexto relative */
                }

                /* Asegurar que el calendario mismo mantenga su estructura pero no atrape el mirror */
                .fc-view-harness {
                    position: static !important;
                }

                .fc-event-dragging {
                    opacity: 0.3 !important;
                }
            `}</style>
        </div>
    );
};

export default ManageReservations;

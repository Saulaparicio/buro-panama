import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabase';
import { Member, Quote, Reservation } from '../types';
import { useTranslation } from 'react-i18next';
import { useTenant } from '../contexts/TenantContext';
import { Icon } from '../components/ui/Icon';
import { LabeledProgressIndicator } from '../components/ui/LabeledProgressIndicator';

const Home: React.FC = () => {
    const { t } = useTranslation();
    const { tenant } = useTenant();
    const [profile, setProfile] = useState<Member | null>(null);
    const [pendingQuotes, setPendingQuotes] = useState<Quote[]>([]);
    const [upcomingReservations, setUpcomingReservations] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'upcoming' | 'recent'>('upcoming');

    useEffect(() => {
        fetchDashboardData();
    }, [tenant]);

    const fetchDashboardData = async () => {
        if (!tenant) {
            setLoading(false);
            return;
        }
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                // Fetch profile
                const { data: profileData } = await supabase
                    .from('profiles')
                    .select('*')
                    .eq('id', user.id)
                    .single();
                setProfile(profileData);

                if (profileData) {
                    // Fetch pending quotes
                    const { data: quotesData } = await supabase
                        .from('quotes')
                        .select('*')
                        .eq('tenant_id', tenant.id)
                        .or(`client_name.ilike.%${profileData.name}%,client_email.eq.${user.email}`)
                        .eq('status', 'sent');
                    setPendingQuotes(quotesData || []);

                    // Fetch upcoming user reservations
                    const { data: resData } = await supabase
                        .from('reservations')
                        .select('*, spaces(name, type, images)')
                        .eq('member_id', user.id)
                        .order('start_time', { ascending: true })
                        .limit(4);
                    setUpcomingReservations(resData || []);
                }
            }
        } catch (err) {
            console.error('Error loading dashboard data:', err);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-[60vh] flex flex-col items-center justify-center gap-6">
                <LabeledProgressIndicator labels={['Sincronizando espacio de trabajo...', 'Obteniendo reservas y saldo...']} intervalMs={800} />
            </div>
        );
    }

    const todayFormatted = new Intl.DateTimeFormat('es-PA', { 
        weekday: 'long', 
        day: 'numeric', 
        month: 'long', 
        year: 'numeric' 
    }).format(new Date());

    const memberInitials = (profile?.name || 'Socio')
        .split(' ')
        .map(n => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

    return (
        <div className="space-y-10 max-w-[1400px] mx-auto animate-fade pb-16">
            
            {/* Top Architectural Header */}
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#11171D]/10">
                <div className="space-y-2">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#11171D]/5 text-[10px] font-black uppercase tracking-[0.25em] text-[#11171D]/60">
                        <span className="size-2 rounded-full bg-[#FDE910]" />
                        <span>BURÓ Workspace • {todayFormatted}</span>
                    </div>
                    <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tight text-[#11171D] leading-none">
                        Buen día, {profile?.name?.split(' ')[0] || 'Socio'}.
                    </h1>
                    <p className="text-xs md:text-sm font-medium text-[#11171D]/60 max-w-xl">
                        Tu atelier y salas están operativas. Gestiona tus reservas de hoy y el balance de tu membresía.
                    </p>
                </div>

                {/* Status Badges */}
                <div className="flex flex-wrap items-center gap-3">
                    <div className="px-4 py-2.5 bg-white border border-[#11171D]/15 rounded-xl flex items-center gap-3 shadow-sm">
                        <div className="size-8 rounded-lg bg-[#11171D] text-[#FDE910] flex items-center justify-center font-black text-xs">
                            <Icon name="verified" className="!text-base" />
                        </div>
                        <div>
                            <p className="text-[9px] font-black uppercase tracking-wider text-[#11171D]/40">Membresía</p>
                            <p className="text-xs font-black uppercase tracking-tight text-[#11171D]">
                                {profile?.role === 'admin' ? 'Administrador' : 'Socio Residente'}
                            </p>
                        </div>
                    </div>

                    <div className="px-4 py-2.5 bg-[#FDE910] text-[#11171D] rounded-xl flex items-center gap-3 shadow-sm border border-[#11171D]/10">
                        <div className="size-8 rounded-lg bg-[#11171D] text-[#FDE910] flex items-center justify-center font-black text-xs">
                            <Icon name="account_balance_wallet" className="!text-base" />
                        </div>
                        <div>
                            <p className="text-[9px] font-black uppercase tracking-wider text-[#11171D]/60">Créditos de Salas</p>
                            <p className="text-xs font-black uppercase tracking-tight text-[#11171D]">
                                {profile?.credits ?? 0} Disponibles
                            </p>
                        </div>
                    </div>
                </div>
            </header>

            {/* Pending Proposals Notification Bar */}
            {pendingQuotes.length > 0 && (
                <div className="p-6 bg-[#11171D] text-white rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl border border-black/10">
                    <div className="flex items-center gap-4">
                        <div className="size-12 rounded-xl bg-[#FDE910] text-[#11171D] flex items-center justify-center shrink-0">
                            <Icon name="request_quote" className="!text-2xl" />
                        </div>
                        <div>
                            <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[#FDE910]">
                                Propuesta Comercial Pendiente
                            </span>
                            <h3 className="text-lg font-black uppercase tracking-tight text-white">
                                Tienes {pendingQuotes.length} propuesta{pendingQuotes.length > 1 ? 's' : ''} lista{pendingQuotes.length > 1 ? 's' : ''} para revisión
                            </h3>
                            <p className="text-xs text-white/60">
                                Revisa los detalles del servicio y acepta tu propuesta formal en línea.
                            </p>
                        </div>
                    </div>
                    <Link
                        to={`/quote/${pendingQuotes[0].id}`}
                        className="px-6 py-3 bg-[#FDE910] hover:bg-[#ffe600] text-[#11171D] rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shrink-0 shadow-md"
                    >
                        Ver Propuesta →
                    </Link>
                </div>
            )}

            {/* Main Architectural Bento Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                
                {/* Bento Left: Fast Space Booker (8 cols) */}
                <div className="lg:col-span-8 bg-white p-8 md:p-10 rounded-3xl border border-[#11171D]/10 shadow-sm flex flex-col justify-between space-y-8">
                    <div>
                        <div className="flex justify-between items-center mb-6">
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#11171D]/40">
                                    Reserva Inmediata
                                </span>
                                <h2 className="text-2xl md:text-3xl font-black uppercase tracking-tight text-[#11171D]">
                                    ¿Dónde deseas trabajar hoy?
                                </h2>
                            </div>
                            <Link 
                                to="/reservations" 
                                className="hidden sm:flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#11171D] hover:underline"
                            >
                                <span>Ver Catálogo</span>
                                <Icon name="arrow_forward" className="!text-sm" />
                            </Link>
                        </div>

                        {/* Quick Preset Selectors */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <Link 
                                to="/reservations"
                                className="p-5 rounded-2xl bg-[#FBFBFA] border border-[#11171D]/10 hover:border-[#11171D] hover:bg-white transition-all duration-300 group flex flex-col justify-between min-h-[140px]"
                            >
                                <div className="flex justify-between items-start">
                                    <div className="size-10 rounded-xl bg-[#11171D] text-[#FDE910] flex items-center justify-center group-hover:scale-105 transition-transform">
                                        <Icon name="meeting_room" className="!text-xl" />
                                    </div>
                                    <span className="text-[9px] font-black uppercase tracking-widest text-[#11171D]/40">Sala</span>
                                </div>
                                <div>
                                    <h4 className="text-sm font-black uppercase text-[#11171D] group-hover:text-black">Salas de Juntas</h4>
                                    <p className="text-[10px] text-[#11171D]/50 font-medium mt-0.5">Pantallas 4K y Shure Audio</p>
                                </div>
                            </Link>

                            <Link 
                                to="/reservations"
                                className="p-5 rounded-2xl bg-[#FBFBFA] border border-[#11171D]/10 hover:border-[#11171D] hover:bg-white transition-all duration-300 group flex flex-col justify-between min-h-[140px]"
                            >
                                <div className="flex justify-between items-start">
                                    <div className="size-10 rounded-xl bg-[#11171D] text-[#FDE910] flex items-center justify-center group-hover:scale-105 transition-transform">
                                        <Icon name="desk" className="!text-xl" />
                                    </div>
                                    <span className="text-[9px] font-black uppercase tracking-widest text-[#11171D]/40">Desk</span>
                                </div>
                                <div>
                                    <h4 className="text-sm font-black uppercase text-[#11171D] group-hover:text-black">Hot Desk</h4>
                                    <p className="text-[10px] text-[#11171D]/50 font-medium mt-0.5">Espacio de concentración libre</p>
                                </div>
                            </Link>

                            <Link 
                                to="/reservations"
                                className="p-5 rounded-2xl bg-[#FBFBFA] border border-[#11171D]/10 hover:border-[#11171D] hover:bg-white transition-all duration-300 group flex flex-col justify-between min-h-[140px]"
                            >
                                <div className="flex justify-between items-start">
                                    <div className="size-10 rounded-xl bg-[#11171D] text-[#FDE910] flex items-center justify-center group-hover:scale-105 transition-transform">
                                        <Icon name="call" className="!text-xl" />
                                    </div>
                                    <span className="text-[9px] font-black uppercase tracking-widest text-[#11171D]/40">Cabina</span>
                                </div>
                                <div>
                                    <h4 className="text-sm font-black uppercase text-[#11171D] group-hover:text-black">Booth Acústico</h4>
                                    <p className="text-[10px] text-[#11171D]/50 font-medium mt-0.5">Llamadas privadas 100% aisladas</p>
                                </div>
                            </Link>
                        </div>
                    </div>

                    {/* Operational Facilities Footer */}
                    <div className="pt-6 border-t border-[#11171D]/10 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-6 text-xs text-[#11171D]/70 font-semibold">
                            <span className="flex items-center gap-1.5">
                                <span className="size-2 rounded-full bg-emerald-500" />
                                <span>Edificio Operativo 24/7</span>
                            </span>
                            <span className="flex items-center gap-1.5">
                                <Icon name="wifi" className="!text-sm text-[#11171D]" />
                                <span>WiFi 6: BURÓ_RESIDENT</span>
                            </span>
                        </div>

                        <Link 
                            to="/reservations"
                            className="px-6 py-2.5 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                        >
                            Reservar Ahora
                        </Link>
                    </div>
                </div>

                {/* Bento Right: Digital Pass & Quick Check-in (4 cols) */}
                <div className="lg:col-span-4 bg-[#11171D] text-white p-8 rounded-3xl shadow-xl flex flex-col justify-between relative overflow-hidden group">
                    <div className="space-y-6 relative z-10">
                        <div className="flex justify-between items-center">
                            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#FDE910]">
                                Pase Digital
                            </span>
                            <span className="size-2 rounded-full bg-[#FDE910] animate-ping" />
                        </div>

                        {/* Interactive Digital Card */}
                        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 text-center space-y-4 backdrop-blur-md">
                            <div className="size-36 mx-auto bg-white p-3 rounded-2xl flex items-center justify-center shadow-inner">
                                <Icon name="qr_code_2" className="!text-[120px] text-[#11171D]" />
                            </div>
                            <div className="space-y-1">
                                <p className="text-xs font-black uppercase tracking-wider text-white">
                                    {profile?.name || 'Socio Residente'}
                                </p>
                                <p className="text-[10px] font-mono uppercase tracking-widest text-white/40">
                                    ID: {profile?.id?.slice(0, 8) || 'BURO-001'}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="pt-6 space-y-3 relative z-10">
                        <Link 
                            to="/checkin" 
                            className="w-full py-3 bg-[#FDE910] hover:bg-[#ffe600] text-[#11171D] rounded-xl text-[10px] font-black uppercase tracking-widest transition-all block text-center shadow-lg"
                        >
                            Abrir Scanner de Puerta
                        </Link>
                        <p className="text-[9px] text-center uppercase tracking-widest text-white/40 font-bold">
                            Válido en torniquetes y suites de Torre Las Américas
                        </p>
                    </div>
                </div>

            </div>

            {/* Secondary Bento Grid: Reservations & Community Feed */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                
                {/* Upcoming Schedule (7 cols) */}
                <div className="lg:col-span-7 bg-white p-8 md:p-10 rounded-3xl border border-[#11171D]/10 shadow-sm space-y-6">
                    <div className="flex justify-between items-center">
                        <div>
                            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#11171D]/40">
                                Agenda de Trabajo
                            </span>
                            <h3 className="text-2xl font-black uppercase tracking-tight text-[#11171D]">
                                Próximas Reservas
                            </h3>
                        </div>

                        <Link 
                            to="/reservations" 
                            className="text-xs font-black uppercase tracking-wider text-[#11171D] hover:underline"
                        >
                            Ver Todo
                        </Link>
                    </div>

                    {upcomingReservations.length > 0 ? (
                        <div className="space-y-3">
                            {upcomingReservations.map((res, i) => (
                                <div 
                                    key={res.id || i}
                                    className="p-4 rounded-2xl bg-[#FBFBFA] border border-[#11171D]/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:border-[#11171D] transition-colors"
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="size-12 rounded-xl bg-[#11171D] text-[#FDE910] flex flex-col items-center justify-center shrink-0">
                                            <Icon name="event" className="!text-lg" />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-black uppercase text-[#11171D]">
                                                {res.spaces?.name || 'Espacio Reservado'}
                                            </h4>
                                            <p className="text-xs text-[#11171D]/50 font-medium">
                                                {res.start_time ? new Date(res.start_time).toLocaleString('es-PA', { dateStyle: 'short', timeStyle: 'short' }) : 'Horario asignado'}
                                            </p>
                                        </div>
                                    </div>
                                    <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-[9px] font-black uppercase tracking-widest rounded-full">
                                        Confirmado
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="p-10 text-center rounded-2xl bg-[#FBFBFA] border border-dashed border-[#11171D]/20 space-y-3">
                            <div className="size-12 mx-auto rounded-full bg-[#11171D]/5 flex items-center justify-center text-[#11171D]">
                                <Icon name="event_busy" className="!text-2xl" />
                            </div>
                            <h4 className="text-sm font-black uppercase text-[#11171D]">No tienes reservas activas hoy</h4>
                            <p className="text-xs text-[#11171D]/60 max-w-sm mx-auto">
                                Reserva tu sala de reuniones o puesto de trabajo con tus créditos mensuales de socio.
                            </p>
                            <Link 
                                to="/reservations"
                                className="inline-block mt-2 px-5 py-2.5 bg-[#11171D] text-[#FDE910] rounded-xl text-[10px] font-black uppercase tracking-widest"
                            >
                                Agendar Sala
                            </Link>
                        </div>
                    )}
                </div>

                {/* Community & Events Spotlight (5 cols) */}
                <div className="lg:col-span-5 bg-white p-8 md:p-10 rounded-3xl border border-[#11171D]/10 shadow-sm flex flex-col justify-between space-y-6">
                    <div>
                        <div className="flex justify-between items-center mb-6">
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#11171D]/40">
                                    Networking & Cultura
                                </span>
                                <h3 className="text-2xl font-black uppercase tracking-tight text-[#11171D]">
                                    Comunidad BURÓ
                                </h3>
                            </div>
                            <Link 
                                to="/community" 
                                className="size-8 rounded-full bg-[#11171D]/5 hover:bg-[#11171D] hover:text-[#FDE910] flex items-center justify-center transition-colors"
                            >
                                <Icon name="arrow_forward" className="!text-sm" />
                            </Link>
                        </div>

                        {/* Event Card */}
                        <div className="p-6 rounded-2xl bg-[#11171D] text-white space-y-4">
                            <span className="px-3 py-1 bg-[#FDE910] text-[#11171D] text-[9px] font-black uppercase tracking-widest rounded-md inline-block">
                                Próximo Evento Exclusivo
                            </span>
                            <h4 className="text-lg font-black uppercase tracking-tight text-white">
                                Architectural Design & Tech Mixer
                            </h4>
                            <p className="text-xs text-white/70 leading-relaxed">
                                Encuentro mensual de fundadores, arquitectos y creativos en el Club Lounge con cata de café Geisha panameño.
                            </p>
                            <div className="flex items-center gap-4 text-xs font-semibold text-[#FDE910] pt-2">
                                <span className="flex items-center gap-1">
                                    <Icon name="calendar_today" className="!text-xs" />
                                    <span>Viernes, 6:00 PM</span>
                                </span>
                                <span className="flex items-center gap-1">
                                    <Icon name="place" className="!text-xs" />
                                    <span>Piso 15 • Lounge</span>
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="pt-4 flex items-center justify-between border-t border-[#11171D]/10">
                        <Link 
                            to="/events" 
                            className="text-xs font-black uppercase tracking-wider text-[#11171D] hover:underline"
                        >
                            Ver Calendario Completo
                        </Link>
                        <Link 
                            to="/events"
                            className="px-5 py-2.5 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                        >
                            Reservar Cupo
                        </Link>
                    </div>
                </div>

            </div>

        </div>
    );
};

export default Home;
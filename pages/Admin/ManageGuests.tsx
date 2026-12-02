import React, { useEffect, useState } from 'react';
import { supabase, sendAlertEmail } from '../../supabase';
import { Guest } from '../../types';
import { useTenant } from '../../contexts/TenantContext';
import { toast } from 'react-hot-toast';
import confetti from 'canvas-confetti';
import { Icon } from '../../components/ui/Icon';
import { LabeledProgressIndicator } from '../../components/ui/LabeledProgressIndicator';

const ManageGuests: React.FC = () => {
    const { tenant } = useTenant();
    const [guests, setGuests] = useState<Guest[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        fetchGuests();

        const channel = supabase
            .channel('guests-admin')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'guests' }, () => {
                fetchGuests();
            })
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, []);

    const fetchGuests = async () => {
        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('guests')
                .select('*, host:profiles(id, name, email)')
                .order('visit_date', { ascending: false });

            if (error) throw error;
            setGuests(data || []);
        } catch (err: any) {
            console.error('Error fetching guests:', err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateStatus = async (id: string, status: Guest['status']) => {
        try {
            const { error } = await supabase
                .from('guests')
                .update({ status })
                .eq('id', id);

            if (error) throw error;

            if (status === 'arrived') {
                confetti({
                    particleCount: 150,
                    spread: 70,
                    origin: { y: 0.6 },
                    colors: ['#FDE910', '#11171D', '#FFFFFF']
                });
                toast.success('INVITADO REGISTRADO EN RECEPCIÓN');

                const guestObj = guests.find(g => g.id === id);
                const hostEmail = (guestObj?.host as any)?.email;
                if (guestObj && hostEmail) {
                    sendAlertEmail({
                        to: hostEmail,
                        alertCategory: 'RECEPCIÓN • VISITA',
                        alertTitle: 'Tu invitado ha llegado a recepción',
                        alertMessage: `Hola ${(guestObj.host as any)?.name || 'Socio'}, te informamos que tu visitante ya se encuentra registrado en la recepción de Buró Panamá.`,
                        details: [
                            { label: 'Invitado', value: guestObj.full_name },
                            { label: 'Hora de llegada', value: new Date().toLocaleTimeString('es-PA', { hour: '2-digit', minute: '2-digit' }) },
                            { label: 'Estado', value: 'En Recepción' }
                        ],
                        tenantId: tenant?.id
                    }).catch(err => console.error('Guest arrival alert error:', err));
                }
            } else {
                toast.success(`ESTADO: ${status.toUpperCase()}`);
            }
        } catch (err: any) {
            toast.error('ERROR EN LA OPERACIÓN');
        }
    };

    const filteredGuests = guests.filter(g =>
        g.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (g.host as any)?.name?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const todayStr = new Date().toISOString().split('T')[0];
    const todayGuestsCount = guests.filter(g => g.visit_date === todayStr).length;
    const arrivedCount = guests.filter(g => g.status === 'arrived').length;
    const pendingCount = guests.filter(g => g.status === 'pending').length;

    return (
        <div className="max-w-[1600px] mx-auto space-y-6 sm:space-y-8 animate-fade pb-20 px-1 sm:px-4 md:px-6">
            {/* Executive Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
                <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.22em] text-stone-400 mb-1">
                        RECEPCIÓN • CONTROL DE ACCESOS
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-black text-[#11171D] tracking-tight uppercase font-display">
                        INVITADOS & VISITAS
                    </h1>
                    <p className="text-xs text-stone-500 mt-1 font-semibold">
                        Bitácora de visitantes anunciados, check-in en recepción y anfitriones ({filteredGuests.length} registros)
                    </p>
                </div>

                <button 
                    type="button"
                    onClick={fetchGuests}
                    className="w-full sm:w-auto px-5 py-3 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-2xl text-xs font-black uppercase tracking-[0.15em] transition-all flex items-center justify-center gap-2 shadow-md border-none cursor-pointer"
                >
                    <Icon name="refresh" className={`!text-base ${loading ? 'animate-spin' : ''}`} />
                    Actualizar Bitácora
                </button>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
                {[
                    { label: 'Visitas Hoy', value: todayGuestsCount, icon: 'today', badge: 'Programadas hoy', colorClass: 'bg-blue-600 shadow-blue-600/20 border-blue-400/20' },
                    { label: 'En el Cowork', value: arrivedCount, icon: 'how_to_reg', badge: 'En sede ahora', colorClass: 'bg-emerald-500 shadow-emerald-500/20 border-emerald-400/20' },
                    { label: 'Pendientes', value: pendingCount, icon: 'schedule', badge: 'Por llegar', colorClass: 'bg-amber-500 shadow-amber-500/20 border-amber-400/20' },
                    { label: 'Total Bitácora', value: guests.length, icon: 'security', badge: 'Histórico', colorClass: 'bg-indigo-600 shadow-indigo-600/20 border-indigo-400/20' },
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

            {/* Search Section */}
            <div className="relative group">
                <Icon name="search" className="absolute left-5 top-1/2 -translate-y-1/2 text-stone-400 group-focus-within:text-[#11171D] transition-colors !text-lg" />
                <input
                    type="text"
                    placeholder="Buscar por nombre o anfitrión..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full h-12 sm:h-14 pl-12 pr-5 bg-white border border-stone-200/80 rounded-2xl text-xs sm:text-sm font-medium focus:outline-none focus:border-[#11171D] shadow-sm transition-all text-[#11171D] placeholder:text-stone-400"
                />
            </div>

            {loading ? (
                <div className="py-48 flex flex-col items-center justify-center gap-12">
                    <LabeledProgressIndicator labels={['Sincronizando Bitácora de Acceso...', 'Obteniendo pases de acceso...']} intervalMs={1200} />
                </div>
            ) : (
                <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden animate-slide">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-slate-50/50 text-[10px] font-bold text-slate-400 tracking-widest uppercase border-b border-slate-100">
                                    <th className="px-8 py-6">Visitante</th>
                                    <th className="px-8 py-6">Anfitrión</th>
                                    <th className="px-8 py-6">Programación</th>
                                    <th className="px-8 py-6">Estado</th>
                                    <th className="px-8 py-6 text-right">Protocolo</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {filteredGuests.length > 0 ? (
                                    filteredGuests.map((guest, index) => (
                                        <tr 
                                            key={guest.id} 
                                            className="hover:bg-slate-50/50 transition-colors group"
                                        >
                                            <td className="px-8 py-6">
                                                <div className="flex items-center gap-4">
                                                    <div className="size-12 bg-stone-100 rounded-xl flex items-center justify-center text-stone-500 group-hover:bg-[#11171D] group-hover:text-[#FDE910] transition-all">
                                                        <Icon name="account_circle" className="!text-xl" />
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-bold text-slate-900 uppercase tracking-tight">{guest.full_name}</p>
                                                        <p className="text-[10px] text-slate-400 font-medium lowercase">{guest.email}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-8 py-6">
                                                <div>
                                                    <p className="text-[11px] font-bold text-slate-700 uppercase tracking-widest">{(guest.host as any)?.name || 'Anónimo'}</p>
                                                    <p className="text-[9px] font-bold text-stone-400 uppercase tracking-widest">Socio Buró</p>
                                                </div>
                                            </td>
                                            <td className="px-8 py-6">
                                                <div>
                                                    <p className="text-[11px] font-bold text-slate-900 uppercase tracking-tighter">
                                                        {guest.visit_date === new Date().toISOString().split('T')[0] ? 'Hoy, ' : ''}
                                                        {new Date(guest.visit_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).toUpperCase()}
                                                    </p>
                                                    <div className="flex items-center gap-2 text-slate-400 mt-1">
                                                        <Icon name="schedule" className="!text-xs" />
                                                        <p className="text-[10px] font-bold uppercase tracking-widest">{guest.visit_time}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-8 py-6">
                                                <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                                    guest.status === 'arrived' 
                                                        ? 'bg-[#11171D] text-[#FDE910]' 
                                                        : guest.status === 'pending' 
                                                            ? 'bg-amber-50 text-amber-700' 
                                                            : 'bg-rose-50 text-rose-600'
                                                }`}>
                                                    <div className={`size-1.5 rounded-full ${
                                                        guest.status === 'arrived' ? 'bg-[#FDE910] animate-pulse' :
                                                        guest.status === 'pending' ? 'bg-amber-500' : 'bg-rose-600'
                                                    }`}></div>
                                                    {guest.status === 'pending' ? 'Programado' :
                                                        guest.status === 'arrived' ? 'En el Cowork' :
                                                            guest.status === 'departed' ? 'Finalizado' : 'Cancelado'}
                                                </div>
                                            </td>
                                            <td className="px-8 py-6 text-right">
                                                <div className="flex items-center justify-end gap-3">
                                                    {guest.status === 'pending' && (
                                                        <button
                                                            onClick={() => handleUpdateStatus(guest.id, 'arrived')}
                                                            className="h-10 px-6 bg-slate-900 text-white rounded-lg text-[9px] font-bold uppercase tracking-widest hover:bg-black transition-all flex items-center gap-2"
                                                        >
                                                            <Icon name="verified" className="!text-base" />
                                                            Check-In
                                                        </button>
                                                    )}
                                                    {guest.status === 'arrived' && (
                                                        <button
                                                            onClick={() => handleUpdateStatus(guest.id, 'departed')}
                                                            className="h-10 px-6 bg-slate-100 text-slate-600 hover:bg-slate-200 rounded-lg text-[9px] font-bold uppercase tracking-widest transition-all"
                                                        >
                                                            Finalizar
                                                        </button>
                                                    )}
                                                    {guest.status === 'pending' && (
                                                        <button
                                                            onClick={() => handleUpdateStatus(guest.id, 'cancelled')}
                                                            className="size-10 rounded-lg bg-rose-50 text-rose-400 hover:text-rose-600 hover:bg-rose-100 transition-all flex items-center justify-center"
                                                        >
                                                            <Icon name="close" className="!text-lg" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={5} className="px-10 py-32 text-center">
                                            <div className="flex flex-col items-center gap-6 opacity-20">
                                                <Icon name="person_search" className="!text-6xl" />
                                                <div className="space-y-1">
                                                    <p className="text-sm font-bold uppercase tracking-widest">Sin registros</p>
                                                    <p className="text-[10px] font-bold uppercase tracking-widest">No hay invitados que coincidan</p>
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManageGuests;

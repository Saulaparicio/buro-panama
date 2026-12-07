import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { supabase } from '../../supabase';
import { Member, Reservation, MembershipTier, Membership } from '../../types';
import confetti from 'canvas-confetti';
import { toast } from 'react-hot-toast';
import { useTenant } from '../../contexts/TenantContext';
import { Icon } from '../../components/ui/Icon';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { LabeledProgressIndicator } from '../../components/ui/LabeledProgressIndicator';

interface ExtendedMembership extends Membership {
    tier: MembershipTier;
}

const MemberDetail: React.FC = () => {
    const confirmAction = useConfirm();
    const { tenant } = useTenant();
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    
    const [member, setMember] = useState<Member | null>(null);
    const [reservations, setReservations] = useState<Reservation[]>([]);
    const [membership, setMembership] = useState<ExtendedMembership | null>(null);
    const [tiers, setTiers] = useState<MembershipTier[]>([]);
    const [loading, setLoading] = useState(true);

    // Profile Edit State
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({
        name: '',
        email: '',
        phone: '',
        company: '',
        role: '',
        pushNotifications: true,
        weeklySummary: false,
    });
    const [saving, setSaving] = useState(false);

    // Plan Modal State
    const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
    const [selectedTierId, setSelectedTierId] = useState<string>('');
    const [updatingPlan, setUpdatingPlan] = useState(false);

    useEffect(() => {
        if (id) {
            fetchMemberData();
            fetchTiers();
        }
    }, [id]);

    const fetchTiers = async () => {
        if (!tenant?.id) return;
        try {
            const { data } = await supabase
                .from('membership_tiers')
                .select('*')
                .eq('tenant_id', tenant.id)
                .eq('is_active', true);
            if (data) setTiers(data);
        } catch (err) {
            console.error('Error loading tiers:', err);
        }
    };

    const fetchMemberData = async () => {
        try {
            setLoading(true);
            const { data: profile, error: profileError } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', id)
                .single();

            if (profileError) throw profileError;
            setMember(profile);

            // Extract settings
            const settings = profile.settings || {};
            setEditForm({
                name: profile.name || '',
                email: profile.email || '',
                phone: profile.phone || '',
                company: profile.company || '',
                role: profile.role || '',
                pushNotifications: settings.notifications?.push !== false,
                weeklySummary: settings.notifications?.weekly === true,
            });

            // Get reservations with space detail
            const { data: res, error: resError } = await supabase
                .from('reservations')
                .select('*, space:spaces(*)')
                .eq('member_id', id)
                .order('start_time', { ascending: false })
                .limit(5);

            if (!resError && res) setReservations(res);

            // Get membership
            const { data: mem, error: memError } = await supabase
                .from('memberships')
                .select(`
                    *,
                    tier:tier_id ( * )
                `)
                .eq('profile_id', id)
                .eq('status', 'active')
                .maybeSingle();

            if (!memError) setMembership(mem as any);

        } catch (err) {
            toast.error('Error al cargar expediente.');
        } finally {
            setLoading(false);
        }
    };

    const handleSaveProfile = async () => {
        if (!id) return;
        setSaving(true);
        try {
            const { error } = await supabase
                .from('profiles')
                .update({
                    name: editForm.name,
                    email: editForm.email,
                    phone: editForm.phone,
                    company: editForm.company,
                    role: editForm.role,
                    settings: {
                        interests: member?.settings?.interests || ['Design', 'Tech'],
                        notifications: {
                            push: editForm.pushNotifications,
                            weekly: editForm.weeklySummary
                        }
                    }
                })
                .eq('id', id);

            if (error) throw error;

            confetti({
                particleCount: 150,
                spread: 70,
                origin: { y: 0.6 },
                colors: ['#3b82f6', '#11171d', '#ffffff']
            });

            setIsEditing(false);
            fetchMemberData();
            toast.success('EXPEDIENTE ACTUALIZADO');
        } catch (err: any) {
            toast.error('Error al guardar cambios.');
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteMember = async () => {
        if (!id) return;
        const ok = await confirmAction({
            title: 'Eliminar usuario permanentemente',
            message: '¿Está seguro de eliminar permanentemente este usuario de la plataforma y de Supabase Auth? Esta acción no se puede deshacer.',
            confirmLabel: 'Eliminar usuario',
            variant: 'danger',
        });
        if (!ok) return;
        setSaving(true);
        try {
            const { error: rpcError } = await supabase.rpc('admin_delete_user', {
                target_user_id: id
            });

            if (rpcError) {
                const isMissingRpc = rpcError.code === 'PGRST202' || rpcError.code === '42883' || rpcError.message?.includes('admin_delete_user');
                if (!isMissingRpc) throw rpcError;

                const { error, count } = await supabase
                    .from('profiles')
                    .delete({ count: 'exact' })
                    .eq('id', id);
                if (error) throw error;
                if (!count) {
                    throw new Error('No se pudo eliminar el perfil en Supabase (falta ejecutar la migración supabase/03_admin_delete_user.sql).');
                }
            }

            toast.success('Usuario eliminado exitosamente');
            navigate('/admin/members');
        } catch (err: any) {
            toast.error('Error al eliminar usuario: ' + err.message);
        } finally {
            setSaving(false);
        }
    };

    const handleUpdatePlan = async () => {
        if (!selectedTierId || !id) return;
        setUpdatingPlan(true);
        try {
            if (membership) {
                const { error } = await supabase
                    .from('memberships')
                    .update({ tier_id: selectedTierId })
                    .eq('id', membership.id);
                if (error) throw error;
            } else {
                const { error } = await supabase
                    .from('memberships')
                    .insert([{
                        profile_id: id,
                        tier_id: selectedTierId,
                        start_date: new Date().toISOString(),
                        status: 'active',
                        tenant_id: tenant?.id
                    }]);
                if (error) throw error;
            }

            confetti({
                particleCount: 100,
                spread: 60,
                origin: { y: 0.7 },
                colors: ['#3b82f6', '#11171D']
            });

            setIsPlanModalOpen(false);
            fetchMemberData();
            toast.success('NIVEL DE ACCESO ACTUALIZADO');
        } catch (err: any) {
            toast.error('Error al modificar membresía.');
        } finally {
            setUpdatingPlan(false);
        }
    };

    if (loading) return (
        <div className="py-48 flex flex-col items-center justify-center gap-12">
            <LabeledProgressIndicator labels={['Sincronizando Expediente Digital...', 'Buscando datos del miembro...']} intervalMs={1200} />
        </div>
    );

    if (!member) return (
        <div className="py-24 text-center bg-white border border-stone-200/80 rounded-3xl shadow-sm space-y-6">
            <div className="size-16 bg-stone-100 rounded-2xl flex items-center justify-center mx-auto text-stone-400">
                <Icon name="person_off" className="!text-3xl" />
            </div>
            <h3 className="text-xl text-[#11171D] font-black uppercase tracking-tight font-display">Expediente No Localizado</h3>
        </div>
    );

    const displayName = member.name || 'CLIENTE BURÓ';
    const memberTags = member.settings?.interests || ['Filtro HEPA', 'Doble Monitor', 'Luz Natural', 'Silencio'];

    return (
        <div className="max-w-[1600px] mx-auto space-y-12 animate-fade pb-32 px-6 md:px-12">
            {/* Header / Navigation */}
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.25em] text-[#F59E0B] mb-2">
                <Link to="/admin/members" className="hover:text-black transition-colors">Clientes</Link>
                <Icon name="chevron_right" className="!text-[10px] text-slate-400" />
                <span className="text-slate-400">Expediente de Miembro</span>
            </div>

            {/* CoWork Manager Profile Dashboard Layout */}
            <div className="bg-white p-8 sm:p-12 rounded-[2.5rem] border border-slate-200/80 shadow-sm space-y-12">
                {/* 1. Header & Top Profile Card */}
                <div className="flex flex-col lg:flex-row items-center justify-between gap-8 pb-8 border-b border-slate-100">
                    <div className="flex flex-col sm:flex-row items-center gap-6">
                        <div className="relative size-32 rounded-3xl overflow-hidden border-2 border-slate-200 shadow-md shrink-0 bg-slate-100">
                            <img
                                src={member.image || `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${member.id}`}
                                alt={displayName}
                                className="w-full h-full object-cover"
                            />
                            <div 
                                onClick={() => setIsEditing(true)}
                                className="absolute bottom-2 right-2 size-8 bg-[#11171D] text-[#FDE910] rounded-full flex items-center justify-center shadow-md cursor-pointer hover:scale-105 transition-all"
                                title="Cambiar foto de perfil"
                            >
                                <Icon name="photo_camera" className="!text-sm" />
                            </div>
                        </div>

                        <div className="space-y-3 text-center sm:text-left">
                            <h2 className="text-4xl font-black text-slate-950 tracking-tight leading-none uppercase font-display">
                                {displayName}
                            </h2>
                            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
                                <span className="px-3.5 py-1 bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-[10px] font-black tracking-widest uppercase font-mono">
                                    {membership?.tier?.name || 'Plan Premium Buró'}
                                </span>
                                <span className="flex items-center gap-1 text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">
                                    <Icon name="location_on" className="!text-sm text-amber-500" />
                                    Casco Antiguo / Costa del Este, Panamá
                                </span>
                            </div>
                        </div>
                    </div>

                    <button 
                        onClick={() => setIsEditing(true)}
                        className="h-14 px-8 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-3 shadow-lg border-none cursor-pointer font-display"
                    >
                        <Icon name="edit" className="!text-lg text-[#FDE910]" />
                        Editar Perfil
                    </button>
                </div>

                {/* 2. KPI Cards Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-slate-50/70 p-8 rounded-3xl border border-slate-200/70 shadow-xs flex items-center gap-6">
                        <div className="size-14 bg-amber-50 text-amber-700 rounded-2xl flex items-center justify-center shadow-xs">
                            <Icon name="calendar_today" className="!text-2xl" />
                        </div>
                        <div>
                            <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1">RESERVAS ACTIVAS</p>
                            <p className="text-3xl font-black text-slate-900 leading-none font-display font-mono">12</p>
                        </div>
                    </div>

                    <div className="bg-slate-50/70 p-8 rounded-3xl border border-slate-200/70 shadow-xs flex items-center gap-6">
                        <div className="size-14 bg-emerald-50 text-emerald-700 rounded-2xl flex items-center justify-center shadow-xs">
                            <Icon name="schedule" className="!text-2xl" />
                        </div>
                        <div>
                            <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1">TOTAL HORAS</p>
                            <p className="text-3xl font-black text-slate-900 leading-none font-display font-mono">148h</p>
                        </div>
                    </div>

                    <div className="bg-slate-50/70 p-8 rounded-3xl border border-slate-200/70 shadow-xs flex items-center gap-6">
                        <div className="size-14 bg-slate-200/80 text-[#11171D] rounded-2xl flex items-center justify-center shadow-xs">
                            <Icon name="workspace_premium" className="!text-2xl" />
                        </div>
                        <div>
                            <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1">PUNTOS COMMUNITY</p>
                            <p className="text-3xl font-black text-slate-900 leading-none font-display font-mono">2,450</p>
                        </div>
                    </div>
                </div>

                {/* 3. Main Split Layout */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Left Column: Personal Info & Bookings History */}
                    <div className="lg:col-span-8 space-y-8">
                        {/* Personal Information */}
                        <div className="bg-white p-10 rounded-[2.5rem] border border-slate-200/80 shadow-xs space-y-8">
                            <div className="border-b border-slate-100 pb-4">
                                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#F59E0B] block mb-1">
                                    DATOS GENERALES
                                </span>
                                <h3 className="text-xl font-black text-slate-900 tracking-tight uppercase font-display">
                                    Información Personal
                                </h3>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                <div className="space-y-1">
                                    <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Correo Electrónico</p>
                                    <p className="text-sm font-semibold text-slate-800 lowercase">{member.email}</p>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Teléfono</p>
                                    <p className="text-sm font-semibold text-slate-800 font-mono">{member.phone || '+507 6123-4567'}</p>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Empresa / Razón Social</p>
                                    <p className="text-sm font-semibold text-slate-800">{member.company || 'Proton Creative Agency'}</p>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Cargo / Posición</p>
                                    <p className="text-sm font-semibold text-slate-800">{member.role || 'Senior Art Director'}</p>
                                </div>
                            </div>
                        </div>

                        {/* Booking History */}
                        <div className="bg-white p-10 rounded-[2.5rem] border border-slate-200/80 shadow-xs space-y-8">
                            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                                <div>
                                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#F59E0B] block mb-1">
                                        REGISTRO OPERATIVO
                                    </span>
                                    <h3 className="text-xl font-black text-slate-900 tracking-tight uppercase font-display">
                                        Historial de Reservas
                                    </h3>
                                </div>
                                <Link to="/admin/reservations" className="text-xs font-bold text-slate-800 hover:text-black uppercase tracking-wider flex items-center gap-1">
                                    Ver todo <Icon name="arrow_forward" className="!text-sm" />
                                </Link>
                            </div>

                            <div className="space-y-4">
                                {reservations.length > 0 ? reservations.map((res: any) => (
                                    <div key={res.id} className="flex gap-4 items-center justify-between p-4 bg-slate-50/80 rounded-2xl border border-slate-200/60">
                                        <div className="flex items-center gap-4">
                                            <div className="size-12 rounded-xl overflow-hidden bg-slate-200 shrink-0">
                                                <img 
                                                    src={(res.space?.images && res.space.images[0]) || 'https://picsum.photos/seed/space/100'} 
                                                    alt={res.space?.name} 
                                                    className="w-full h-full object-cover"
                                                />
                                            </div>
                                            <div>
                                                <p className="text-sm font-bold text-slate-900 uppercase tracking-tight">
                                                    {res.space?.name || 'Sala de Conferencias B-04'}
                                                </p>
                                                <p className="text-[10px] font-medium text-slate-400">
                                                    {new Date(res.start_time).toLocaleDateString('es-PA', { day: 'numeric', month: 'long', year: 'numeric' })} · {new Date(res.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {new Date(res.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </p>
                                            </div>
                                        </div>
                                        <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200/60 rounded-lg text-[9px] font-bold uppercase tracking-widest">
                                            {res.status === 'completed' ? 'Completado' : 'Confirmado'}
                                        </span>
                                    </div>
                                )) : (
                                    <div className="py-8 text-center text-slate-400 space-y-4">
                                        <Icon name="desk" className="!text-4xl opacity-30" />
                                        <p className="text-xs font-bold uppercase tracking-widest opacity-40">No hay reservas recientes</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Plan & Settings */}
                    <div className="lg:col-span-4 space-y-8">
                        {/* Membership & Billing in Buró Carbón & Amarillo */}
                        <div className="bg-[#11171D] text-white p-10 rounded-[2.5rem] shadow-xl border border-slate-800 space-y-6 relative overflow-hidden group">
                            <div className="absolute top-0 right-0 w-36 h-36 bg-[#FDE910]/10 rounded-full translate-x-8 -translate-y-8 group-hover:scale-150 transition-all duration-1000"></div>
                            
                            <div className="space-y-1 relative z-10">
                                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#FDE910] block mb-2">
                                    MEMBRESÍA & FACTURACIÓN
                                </span>
                                <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold">Plan Corporativo Actual</p>
                                <p className="text-3xl font-black uppercase tracking-tight text-white font-display">
                                    {membership?.tier?.name || 'Plan Flex Buró'}
                                </p>
                                <p className="text-xs text-slate-400 font-mono mt-1">Renovación programada: 15 de cada mes</p>
                            </div>

                            <button 
                                onClick={() => {
                                    setSelectedTierId(membership?.tier_id || tiers[0]?.id);
                                    setIsPlanModalOpen(true);
                                }}
                                className="w-full py-4 bg-[#FDE910] hover:bg-yellow-400 text-[#11171D] font-black text-xs uppercase tracking-wider rounded-xl shadow-lg relative z-10 border-none cursor-pointer font-display transition-all"
                            >
                                Gestionar Suscripción
                            </button>
                        </div>

                        {/* Preferences */}
                        <div className="bg-white p-10 rounded-[2.5rem] border border-slate-200/80 shadow-xs space-y-8">
                            <div className="border-b border-slate-100 pb-4">
                                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#F59E0B] block mb-1">
                                    CONFIGURACIÓN
                                </span>
                                <h3 className="text-xl font-black text-slate-900 tracking-tight uppercase font-display">
                                    Preferencias
                                </h3>
                            </div>

                            <div className="space-y-6">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-bold text-slate-700">Notificaciones Push</p>
                                        <p className="text-[10px] text-slate-400">Alertas en tiempo real sobre reservas</p>
                                    </div>
                                    <div className={`w-11 h-6 rounded-full p-0.5 transition-all ${editForm.pushNotifications ? 'bg-[#11171D]' : 'bg-slate-200'}`}>
                                        <div className={`size-5 bg-white rounded-full transition-all shadow-sm ${editForm.pushNotifications ? 'translate-x-5' : ''}`}></div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-bold text-slate-700">Resumen Semanal</p>
                                        <p className="text-[10px] text-slate-400">Resumen ejecutivo por correo</p>
                                    </div>
                                    <div className={`w-11 h-6 rounded-full p-0.5 transition-all ${editForm.weeklySummary ? 'bg-[#11171D]' : 'bg-slate-200'}`}>
                                        <div className={`size-5 bg-white rounded-full transition-all shadow-sm ${editForm.weeklySummary ? 'translate-x-5' : ''}`}></div>
                                    </div>
                                </div>

                                <div className="space-y-3 pt-4 border-t border-slate-100">
                                    <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Intereses de Espacio</p>
                                    <div className="flex flex-wrap gap-2">
                                        {memberTags.map((tag: string) => (
                                            <span key={tag} className="px-3 py-1 bg-slate-100 text-slate-700 rounded-lg text-[10px] font-bold uppercase tracking-wider">
                                                {tag}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Edit User Modal (Rediseñado Stitch) */}
            {isEditing && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 animate-fade">
                    <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setIsEditing(false)}></div>
                    <div className="relative w-full max-w-2xl bg-white rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col border border-slate-200/80 max-h-[92vh]">
                        {/* Modal Header */}
                        <header className="p-8 sm:p-10 border-b border-slate-100 flex justify-between items-start shrink-0 bg-slate-50/50">
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <span className="w-2 h-2 rounded-full bg-[#F59E0B]"></span>
                                    <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#11171D]">Edición de Cliente</p>
                                </div>
                                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight leading-none uppercase font-display">
                                    Editar Perfil
                                </h3>
                                <p className="text-xs text-slate-400 font-medium mt-1">
                                    Actualice la información y preferencias operativas de <strong className="text-slate-700">{displayName}</strong>.
                                </p>
                            </div>
                            <button 
                                onClick={() => setIsEditing(false)}
                                aria-label="Cerrar modal"
                                className="modal-close-btn size-10 rounded-2xl bg-white border border-slate-200 hover:bg-[#11171D] text-slate-500 hover:text-[#FDE910] flex items-center justify-center transition-all cursor-pointer shadow-xs"
                            >
                                <Icon name="close" className="!text-lg" />
                            </button>
                        </header>

                        {/* Modal Body */}
                        <div className="p-8 sm:p-10 overflow-y-auto no-scrollbar space-y-8 flex-1">
                            {/* Profile Picture with Edit Icon */}
                            <div className="flex justify-center">
                                <div className="relative size-28 rounded-3xl overflow-hidden border-2 border-slate-200 shadow-lg bg-slate-100 group">
                                    <img
                                        src={member.image || `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${member.id}`}
                                        alt={displayName}
                                        className="w-full h-full object-cover"
                                    />
                                    <div className="absolute inset-0 bg-[#11171D]/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                                        <div className="size-9 bg-[#11171D] rounded-full flex items-center justify-center text-[#FDE910] shadow-md border border-[#FDE910]/40">
                                            <Icon name="edit" className="!text-sm" />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Section: Personal Information */}
                            <div className="space-y-6">
                                <div className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#11171D]"></span>
                                    <p className="text-[10px] font-black text-[#11171D] uppercase tracking-[0.25em]">Información Personal</p>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Nombre Completo</label>
                                        <input 
                                            type="text" 
                                            value={editForm.name}
                                            onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                                            className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white focus:bg-white focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D] text-sm font-medium transition-all"
                                            placeholder="Ej. Juan Pérez"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Correo Electrónico</label>
                                        <input 
                                            type="email" 
                                            value={editForm.email}
                                            onChange={e => setEditForm({ ...editForm, email: e.target.value })}
                                            className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white focus:bg-white focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D] text-sm font-medium transition-all"
                                            placeholder="correo@ejemplo.com"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Teléfono de Contacto</label>
                                        <input 
                                            type="text" 
                                            value={editForm.phone}
                                            onChange={e => setEditForm({ ...editForm, phone: e.target.value })}
                                            className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white focus:bg-white focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D] text-sm font-medium transition-all"
                                            placeholder="+507 6000-0000"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Empresa / Organización</label>
                                        <input 
                                            type="text" 
                                            value={editForm.company}
                                            onChange={e => setEditForm({ ...editForm, company: e.target.value })}
                                            className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white focus:bg-white focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D] text-sm font-medium transition-all"
                                            placeholder="Empresa S.A."
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Cargo / Rol Operativo</label>
                                    <input 
                                        type="text" 
                                        value={editForm.role}
                                        onChange={e => setEditForm({ ...editForm, role: e.target.value })}
                                        className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white focus:bg-white focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D] text-sm font-medium transition-all"
                                        placeholder="Ej. Director Creativo / Socio"
                                    />
                                </div>
                            </div>

                            {/* Section: Preferences */}
                            <div className="space-y-6 pt-6 border-t border-slate-100">
                                <div className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#11171D]"></span>
                                    <p className="text-[10px] font-black text-[#11171D] uppercase tracking-[0.25em]">Preferencias de Comunicación</p>
                                </div>

                                <div className="space-y-3">
                                    <div className="flex items-center justify-between p-4 bg-slate-50/80 hover:bg-slate-50 rounded-2xl border border-slate-200/80 transition-all">
                                        <div>
                                            <p className="text-xs font-black text-slate-800">Notificaciones Push</p>
                                            <p className="text-[11px] text-slate-400">Alertas en tiempo real sobre confirmación de reservas y accesos.</p>
                                        </div>
                                        <button 
                                            type="button"
                                            onClick={() => setEditForm({ ...editForm, pushNotifications: !editForm.pushNotifications })}
                                            className={`w-12 h-6 rounded-full p-1 transition-all border-none cursor-pointer ${editForm.pushNotifications ? 'bg-[#11171D]' : 'bg-slate-200'}`}
                                        >
                                            <div className={`size-4 bg-white rounded-full transition-transform shadow-xs ${editForm.pushNotifications ? 'translate-x-6' : ''}`}></div>
                                        </button>
                                    </div>

                                    <div className="flex items-center justify-between p-4 bg-slate-50/80 hover:bg-slate-50 rounded-2xl border border-slate-200/80 transition-all">
                                        <div>
                                            <p className="text-xs font-black text-slate-800">Resumen Semanal</p>
                                            <p className="text-[11px] text-slate-400">Informe ejecutivo consolidado de consumo de espacios y créditos.</p>
                                        </div>
                                        <button 
                                            type="button"
                                            onClick={() => setEditForm({ ...editForm, weeklySummary: !editForm.weeklySummary })}
                                            className={`w-12 h-6 rounded-full p-1 transition-all border-none cursor-pointer ${editForm.weeklySummary ? 'bg-[#11171D]' : 'bg-slate-200'}`}
                                        >
                                            <div className={`size-4 bg-white rounded-full transition-transform shadow-xs ${editForm.weeklySummary ? 'translate-x-6' : ''}`}></div>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <footer className="p-6 sm:p-8 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-50/50 shrink-0">
                            <button
                                type="button"
                                onClick={handleDeleteMember}
                                className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 px-4 py-2.5 rounded-xl transition-colors border-none cursor-pointer"
                            >
                                <Icon name="delete" className="!text-base" />
                                Eliminar Usuario
                            </button>

                            <div className="flex items-center gap-3 w-full sm:w-auto">
                                <button
                                    type="button"
                                    onClick={() => setIsEditing(false)}
                                    className="flex-1 sm:flex-initial h-12 px-6 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl text-xs font-black uppercase tracking-widest text-slate-600 transition-all cursor-pointer shadow-xs"
                                >
                                    Descartar
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSaveProfile}
                                    disabled={saving}
                                    className="flex-1 sm:flex-initial h-12 px-7 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-xs font-black font-display uppercase tracking-widest shadow-md hover:shadow-xl transition-all flex items-center justify-center gap-2 border-none cursor-pointer"
                                >
                                    {saving ? (
                                        <div className="size-5 border-2 border-[#FDE910] border-t-transparent rounded-full animate-spin"></div>
                                    ) : (
                                        <>
                                            <span>Guardar Cambios</span>
                                            <Icon name="check" className="!text-base" />
                                        </>
                                    )}
                                </button>
                            </div>
                        </footer>
                    </div>
                </div>
            )}

            {/* Plan Assignment Modal Overhaul */}
            {isPlanModalOpen && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 animate-fade">
                    <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setIsPlanModalOpen(false)}></div>
                    <div className="relative w-full max-w-xl bg-white rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col border border-slate-200/80">
                        <header className="p-8 sm:p-10 border-b border-slate-100 flex justify-between items-center shrink-0 bg-slate-50/50">
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <span className="w-2 h-2 rounded-full bg-[#F59E0B]"></span>
                                    <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#11171D]">Curaduría de Membresías</p>
                                </div>
                                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight leading-none uppercase font-display">
                                    {membership ? 'Evolución de Plan' : 'Asignación de Membresía'}
                                </h3>
                            </div>
                            <button 
                                onClick={() => setIsPlanModalOpen(false)} 
                                aria-label="Cerrar modal"
                                className="modal-close-btn size-10 rounded-2xl bg-white border border-slate-200 hover:bg-[#11171D] text-slate-500 hover:text-[#FDE910] flex items-center justify-center transition-all cursor-pointer shadow-xs"
                            >
                                <Icon name="close" className="!text-lg" />
                            </button>
                        </header>

                        <div className="p-8 sm:p-10 space-y-4 max-h-[50vh] overflow-y-auto no-scrollbar">
                            {tiers.map(tier => {
                                const isSelected = selectedTierId === tier.id;
                                return (
                                    <button
                                        key={tier.id}
                                        onClick={() => setSelectedTierId(tier.id)}
                                        className={`w-full flex items-center justify-between p-6 rounded-2xl border-2 transition-all text-left relative overflow-hidden cursor-pointer ${
                                            isSelected 
                                                ? 'bg-[#11171D] border-[#11171D] text-white shadow-xl ring-2 ring-[#FDE910]/40' 
                                                : 'bg-slate-50 border-slate-200/80 hover:border-slate-300 hover:bg-white text-slate-900'
                                        }`}
                                    >
                                        <div>
                                            <p className="text-lg font-black tracking-wide uppercase font-display">{tier.name}</p>
                                            <p className={`text-[10px] font-bold uppercase tracking-wider mt-0.5 ${isSelected ? 'text-[#FDE910]' : 'text-slate-400'}`}>
                                                {tier.billing_cycle}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <span className={`text-2xl font-black font-display ${isSelected ? 'text-[#FDE910]' : 'text-slate-900'}`}>
                                                ${tier.price}
                                            </span>
                                            <p className={`text-[10px] font-bold uppercase ${isSelected ? 'text-slate-300' : 'text-slate-400'}`}>/ período</p>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        <footer className="p-8 sm:p-10 border-t border-slate-100 flex flex-col gap-3 bg-slate-50/50 shrink-0">
                            <button
                                onClick={handleUpdatePlan}
                                disabled={updatingPlan}
                                className="w-full h-14 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-2xl font-black font-display uppercase text-xs tracking-widest shadow-xl flex items-center justify-center gap-2 border-none cursor-pointer transition-all"
                            >
                                {updatingPlan ? (
                                    <div className="size-6 border-2 border-[#FDE910] border-t-transparent rounded-full animate-spin"></div>
                                ) : (
                                    <>
                                        <span>Confirmar Membresía</span>
                                        <Icon name="bolt" className="!text-lg" />
                                    </>
                                )}
                            </button>
                        </footer>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MemberDetail;

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../supabase';
import { Member, MembershipTier } from '../../types';
import confetti from 'canvas-confetti';
import { toast } from 'react-hot-toast';
import { useTenant } from '../../contexts/TenantContext';
import { Icon } from '../../components/ui/Icon';
import { LabeledProgressIndicator } from '../../components/ui/LabeledProgressIndicator';

const ManageMembers: React.FC = () => {
    const { tenant } = useTenant();
    const navigate = useNavigate();
    const [members, setMembers] = useState<Member[]>([]);
    const [tiers, setTiers] = useState<MembershipTier[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterRole, setFilterRole] = useState('all');
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [adding, setAdding] = useState(false);

    // Form states matching Screenshot 3
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        company: '',
        role: 'member', // Designation / Role
    });
    const [activeAccount, setActiveAccount] = useState(true);
    const [selectedPlanId, setSelectedPlanId] = useState('');
    const [permissions, setPermissions] = useState({
        booking: true,
        guest: false
    });
    const [tags, setTags] = useState<string[]>(['Design', 'Tech']);
    const [newTagInput, setNewTagInput] = useState('');
    const [customAvatarUrl, setCustomAvatarUrl] = useState('');

    useEffect(() => {
        if (tenant?.id) {
            fetchMembers();
            fetchTiers();
        }
    }, [tenant?.id]);

    const getNanoBananaAvatar = (index: string | number) => {
        return `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${index}&backgroundColor=b6e3f4,c0aede,d1d4f9`;
    };

    const fetchTiers = async () => {
        if (!tenant?.id) return;
        try {
            const { data } = await supabase
                .from('membership_tiers')
                .select('*')
                .eq('tenant_id', tenant.id)
                .eq('is_active', true);
            if (data) {
                setTiers(data);
                if (data.length > 0) setSelectedPlanId(data[0].id);
            }
        } catch (err) {
            console.error('Error fetching tiers:', err);
        }
    };

    const handleAddMember = async (e: React.FormEvent) => {
        e.preventDefault();
        setAdding(true);
        try {
            // 1. Insert Profile
            const { data: newProfile, error: insertError } = await supabase
                .from('profiles')
                .insert([
                    {
                        name: formData.name,
                        email: formData.email,
                        phone: formData.phone,
                        company: formData.company,
                        role: formData.role,
                        status: activeAccount ? 'active' : 'inactive',
                        credits: 100, // Default signup credits
                        image: customAvatarUrl || getNanoBananaAvatar(formData.name),
                        tenant_id: tenant?.id,
                        settings: {
                            interests: tags,
                            permissions: {
                                booking: permissions.booking,
                                guest: permissions.guest
                            }
                        }
                    }
                ])
                .select()
                .single();

            if (insertError) throw insertError;

            // 2. Insert Membership if plan selected
            if (selectedPlanId && newProfile) {
                const { error: memError } = await supabase
                    .from('memberships')
                    .insert([{
                        profile_id: newProfile.id,
                        tier_id: selectedPlanId,
                        start_date: new Date().toISOString(),
                        status: 'active',
                        tenant_id: tenant?.id
                    }]);
                if (memError) throw memError;
            }

            confetti({
                particleCount: 150,
                spread: 70,
                origin: { y: 0.6 },
                colors: ['#3b82f6', '#1e293b', '#ffffff']
            });

            toast.success('SOCIO CREADO EXITOSAMENTE');
            setIsAddModalOpen(false);
            
            // Reset
            setFormData({
                name: '',
                email: '',
                phone: '',
                company: '',
                role: 'member',
            });
            setActiveAccount(true);
            setPermissions({ booking: true, guest: false });
            setTags(['Design', 'Tech']);
            setCustomAvatarUrl('');
            
            fetchMembers();
        } catch (err: any) {
            console.error('Error saving member:', err);
            toast.error(err.message || 'ERROR EN EL REGISTRO');
        } finally {
            setAdding(false);
        }
    };

    const fetchMembers = async () => {
        if (!tenant?.id) return;
        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('tenant_id', tenant.id)
                .order('name', { ascending: true });

            if (error) throw error;
            setMembers(data || []);
        } catch (err) {
            console.error('Error loading members:', err);
            toast.error('Error al cargar la red de miembros.');
        } finally {
            setLoading(false);
        }
    };

    const handleAddTag = () => {
        if (newTagInput.trim() && !tags.includes(newTagInput.trim())) {
            setTags([...tags, newTagInput.trim()]);
            setNewTagInput('');
        }
    };

    const handleRemoveTag = (tagToRemove: string) => {
        setTags(tags.filter(t => t !== tagToRemove));
    };

    const filteredMembers = members.filter(member => {
        const matchesSearch =
            (member.name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
            (member.email?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
            (member.company?.toLowerCase() || '').includes(searchTerm.toLowerCase());

        const matchesRole = filterRole === 'all' || member.role === filterRole;

        return matchesSearch && matchesRole;
    });

    const activeCount = members.filter(m => m.status === 'active').length;
    const totalCredits = members.reduce((sum, m) => sum + (Number(m.credits) || 0), 0);
    const adminCount = members.filter(m => m.role === 'admin' || m.role === 'staff').length;

    return (
        <div className="space-y-6 sm:space-y-8 animate-fade pb-12 max-w-[1600px] mx-auto px-1 sm:px-4 md:px-6">
            {/* Executive Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
                <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.22em] text-stone-400 mb-1">
                        COMUNIDAD • DIRECTORIO DE RESIDENTES
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-black text-[#11171D] tracking-tight uppercase font-display">
                        MIEMBROS & SOCIOS
                    </h1>
                    <p className="text-xs text-stone-500 mt-1 font-semibold">
                        Gestión de membresías activas, saldos de créditos y acceso por sede ({filteredMembers.length} identidades)
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="flex bg-white p-1 rounded-xl border border-stone-200/80 shadow-sm self-start sm:self-auto">
                        <button
                            type="button"
                            onClick={() => setViewMode('grid')}
                            className={`px-3.5 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border-none cursor-pointer ${viewMode === 'grid' ? 'bg-[#11171D] text-[#FDE910]' : 'bg-transparent text-stone-500 hover:text-[#11171D]'}`}
                        >
                            <Icon name="grid_view" className="!text-sm" />
                            Retícula
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('list')}
                            className={`px-3.5 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border-none cursor-pointer ${viewMode === 'list' ? 'bg-[#11171D] text-[#FDE910]' : 'bg-transparent text-stone-500 hover:text-[#11171D]'}`}
                        >
                            <Icon name="format_list_bulleted" className="!text-sm" />
                            Lista
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={() => setIsAddModalOpen(true)}
                        className="w-full sm:w-auto px-5 py-3 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-2xl text-xs font-black uppercase tracking-[0.15em] transition-all flex items-center justify-center gap-2 shadow-md border-none cursor-pointer"
                    >
                        <Icon name="person_add" className="!text-base" />
                        Nuevo Miembro
                    </button>
                </div>
            </div>

            {/* KPI Strip (2x2 on mobile, 4-col on desktop) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
                {[
                    { label: 'Total Miembros', value: members.length, icon: 'groups', badge: 'Registrados', colorClass: 'bg-blue-600 shadow-blue-600/20 border-blue-400/20' },
                    { label: 'Membresías Activas', value: activeCount, icon: 'verified', badge: `${members.length ? Math.round((activeCount / members.length) * 100) : 0}% activos`, colorClass: 'bg-emerald-500 shadow-emerald-500/20 border-emerald-400/20' },
                    { label: 'Créditos Totales', value: totalCredits, icon: 'bolt', badge: 'Saldo disponible', colorClass: 'bg-indigo-600 shadow-indigo-600/20 border-indigo-400/20' },
                    { label: 'Staff & Admins', value: adminCount, icon: 'admin_panel_settings', badge: 'Autorizados', colorClass: 'bg-amber-500 shadow-amber-500/20 border-amber-400/20' },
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

            {/* Search & Filters Area */}
            <section className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-stone-200/80 shadow-sm">
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 sm:gap-4">
                    <div className="flex-1 relative w-full">
                        <Icon name="search" className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 !text-lg pointer-events-none" />
                        <input
                            type="text"
                            placeholder="Buscar por nombre, correo o empresa..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full h-11 sm:h-12 pl-11 pr-4 bg-[#FBFBFA] border border-stone-200/80 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-[#11171D] focus:bg-white transition-all text-[#11171D] placeholder:text-stone-400"
                        />
                    </div>

                    <div className="flex p-1 bg-[#FBFBFA] rounded-xl border border-stone-200/80 w-full md:w-auto">
                        {['all', 'admin', 'member'].map(role => (
                            <button
                                key={role}
                                type="button"
                                onClick={() => setFilterRole(role)}
                                className={`flex-1 md:flex-none px-4 sm:px-5 h-9 sm:h-10 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer border-none ${filterRole === role
                                    ? 'bg-[#11171D] text-[#FDE910] shadow-sm'
                                    : 'bg-transparent text-stone-500 hover:text-[#11171D]'
                                    }`}
                            >
                                {role === 'all' ? 'Todos' : role === 'admin' ? 'Admins' : 'Miembros'}
                            </button>
                        ))}
                    </div>
                </div>
            </section>

            {/* Community Collective Display */}
            {loading ? (
                <div className="py-48 flex flex-col items-center justify-center gap-12">
                    <LabeledProgressIndicator labels={['Sincronizando Identidades...', 'Buscando miembros...', 'Actualizando directorio...']} intervalMs={1200} />
                </div>
            ) : filteredMembers.length === 0 ? (
                <div className="py-48 text-center bg-white rounded-[2rem] border-dashed border-2 border-slate-100 flex flex-col items-center justify-center gap-8">
                    <Icon name="person_search" className="!text-8xl font-thin text-slate-100" />
                    <div className="space-y-2">
                        <p className="text-2xl font-bold text-slate-300">Sin Coincidencias</p>
                        <p className="text-xs text-slate-300 font-medium">Prueba con otros términos de búsqueda</p>
                    </div>
                </div>
            ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8 animate-fade">
                    {filteredMembers.map((member) => {
                        const isAdmin = member.role?.toLowerCase().includes('admin');
                        const isPremium = member.role?.toLowerCase().includes('premium') || member.role?.toLowerCase().includes('director') || member.role?.toLowerCase().includes('lead');
                        
                        return (
                            <div
                                key={member.id}
                                onClick={() => navigate(`/admin/members/${member.id}`)}
                                className="group bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-500 cursor-pointer relative overflow-hidden"
                            >
                                <div className="absolute top-0 right-0 w-32 h-32 bg-slate-50 rounded-full -translate-y-16 translate-x-16 opacity-0 group-hover:opacity-100 transition-all duration-700"></div>
                                
                                <div className="flex justify-between items-start mb-8 relative z-10">
                                    <div className="size-20 bg-slate-50 rounded-2xl overflow-hidden border-2 border-white shadow-md transition-all duration-500">
                                        <img
                                            src={member.image || getNanoBananaAvatar(member.id)}
                                            alt={member.name}
                                            className="w-full h-full object-cover transition-all duration-700 group-hover:scale-110"
                                        />
                                    </div>

                                    <div className={`px-3 py-1 rounded-full text-[9px] font-black tracking-wider uppercase ${
                                        isAdmin ? 'bg-[#11171D] text-[#FDE910]' : 
                                        isPremium ? 'bg-emerald-50 text-emerald-600' : 
                                        'bg-stone-100 text-stone-600'
                                    }`}>
                                        {isAdmin ? 'Admin' : isPremium ? 'Premium' : 'Miembro'}
                                    </div>
                                </div>

                                <div className="space-y-1 mb-6 relative z-10">
                                    <h3 className="text-lg font-black text-[#11171D] tracking-tight font-display truncate">
                                        {member.name}
                                    </h3>
                                    <p className="text-xs text-slate-400 font-medium truncate">
                                        {member.email}
                                    </p>
                                </div>

                                <div className="space-y-4 relative z-10">
                                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100/50">
                                        <Icon name="corporate_fare" className="!text-lg text-slate-400" />
                                        <span className="text-[11px] font-bold text-slate-500 truncate uppercase tracking-tight">
                                            {member.company || 'Buró Panamá'}
                                        </span>
                                    </div>
                                    
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className={`size-2 rounded-full ${member.status === 'active' ? 'bg-emerald-500' : 'bg-slate-300'}`}></div>
                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                                {member.status === 'active' ? 'Activo' : 'Inactivo'}
                                            </span>
                                        </div>
                                        <Icon name="arrow_forward_ios" className="text-slate-300 group-hover:text-indigo-500 transition-colors" />
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden animate-fade">
                    <div className="overflow-x-auto no-scrollbar">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 text-[10px] uppercase font-bold tracking-widest text-slate-400 border-b border-slate-100">
                                    <th className="px-10 py-6">Cliente</th>
                                    <th className="px-10 py-6">Empresa</th>
                                    <th className="px-10 py-6">Rol</th>
                                    <th className="px-10 py-6">Estado</th>
                                    <th className="px-10 py-6 text-right">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {filteredMembers.map(member => (
                                    <tr
                                        key={member.id}
                                        className="hover:bg-slate-50/50 transition-all duration-300 cursor-pointer group"
                                        onClick={() => navigate(`/admin/members/${member.id}`)}
                                    >
                                        <td className="px-10 py-6">
                                            <div className="flex items-center gap-4">
                                                <div className="size-12 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shadow-sm">
                                                    <img
                                                        src={member.image || getNanoBananaAvatar(member.id)}
                                                        alt=""
                                                        className="w-full h-full object-cover transition-all group-hover:scale-110"
                                                    />
                                                </div>
                                                <div>
                                                    <p className="text-sm font-bold text-[#11171D] transition-colors">{member.name}</p>
                                                    <p className="text-[11px] text-slate-400 font-medium">{member.email}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-10 py-6">
                                            <span className="text-xs font-bold text-slate-500 uppercase tracking-tight">{member.company || 'Independiente'}</span>
                                        </td>
                                        <td className="px-10 py-6">
                                            <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                                member.role === 'admin' ? 'bg-[#11171D] text-[#FDE910]' : 
                                                'bg-stone-100 text-stone-600'
                                            }`}>
                                                {member.role || 'Miembro'}
                                            </span>
                                        </td>
                                        <td className="px-10 py-6">
                                            <div className="flex items-center gap-2">
                                                <div className={`size-1.5 rounded-full ${member.status === 'active' ? 'bg-emerald-500' : 'bg-slate-300'}`}></div>
                                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{member.status === 'active' ? 'Activo' : 'Inactivo'}</span>
                                            </div>
                                        </td>
                                        <td className="px-10 py-6 text-right">
                                            <button className="h-10 w-10 flex items-center justify-center rounded-xl hover:bg-white hover:shadow-md transition-all text-slate-300 hover:text-indigo-600">
                                                <Icon name="chevron_right" className="!text-xl" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Modal: Nuevo Socio Buró Panamá */}
            {isAddModalOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="create-member-title"
                    className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 animate-fade"
                >
                    <div className="absolute inset-0 bg-[#11171D]/50 backdrop-blur-sm" onClick={() => setIsAddModalOpen(false)}></div>
                    <form
                        onSubmit={handleAddMember}
                        className="relative w-full max-w-5xl bg-white rounded-2xl overflow-hidden shadow-2xl flex flex-col md:flex-row border border-stone-200 max-h-[90vh]"
                    >
                        {/* Columna Izquierda: Datos del Socio */}
                        <div className="flex-1 p-6 sm:p-10 overflow-y-auto no-scrollbar space-y-6">
                            <div className="flex justify-between items-start gap-4">
                                <div>
                                    <h3 id="create-member-title" className="text-2xl sm:text-3xl font-black text-[#11171D] tracking-tight leading-none mb-2 font-display">
                                        Nuevo Socio
                                    </h3>
                                    <p className="text-xs text-stone-600 font-medium">
                                        Registra un nuevo miembro en el ecosistema de Buró Panamá.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    aria-label="Cerrar modal"
                                    onClick={() => setIsAddModalOpen(false)}
                                    className="md:hidden size-11 rounded-full hover:bg-stone-100 flex items-center justify-center text-stone-600 border-none bg-transparent cursor-pointer shrink-0"
                                >
                                    <Icon name="close" />
                                </button>
                            </div>

                            {/* Avatar Preview */}
                            <div className="flex items-center gap-5 p-4 rounded-2xl bg-stone-50 border border-stone-200/80">
                                <div className="size-16 rounded-full border-2 border-dashed border-stone-300 flex flex-col items-center justify-center bg-white text-stone-500 overflow-hidden shrink-0">
                                    {customAvatarUrl ? (
                                        <img src={customAvatarUrl} alt="Vista previa de avatar" className="size-full object-cover" />
                                    ) : (
                                        <Icon name="person" className="!text-2xl" />
                                    )}
                                </div>
                                <div className="space-y-1">
                                    <p className="text-xs font-bold text-[#11171D]">Avatar del Perfil</p>
                                    <p className="text-xs text-stone-600 leading-normal">Opcional: genera un avatar ilustrado para identificar al socio.</p>
                                    <button
                                        type="button"
                                        onClick={() => setCustomAvatarUrl(`https://api.dicebear.com/7.x/adventurer/svg?seed=${Math.random()}`)}
                                        className="text-xs font-bold text-[#11171D] underline hover:opacity-75 border-none bg-transparent p-0 cursor-pointer"
                                    >
                                        Generar avatar aleatorio
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-5">
                                <div className="space-y-1.5">
                                    <label htmlFor="member-full-name" className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                                        Nombre Completo *
                                    </label>
                                    <input
                                        id="member-full-name"
                                        type="text"
                                        required
                                        placeholder="Ej. Julián Mendoza"
                                        value={formData.name}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                        className="w-full h-12 px-4 rounded-xl border border-stone-200 focus:border-[#11171D] text-sm text-[#11171D]"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label htmlFor="member-email" className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                                        Correo Electrónico *
                                    </label>
                                    <input
                                        id="member-email"
                                        type="email"
                                        required
                                        placeholder="julian@empresa.com"
                                        value={formData.email}
                                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                                        className="w-full h-12 px-4 rounded-xl border border-stone-200 focus:border-[#11171D] text-sm text-[#11171D]"
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label htmlFor="member-phone" className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                                            Teléfono
                                        </label>
                                        <input
                                            id="member-phone"
                                            type="text"
                                            placeholder="+507 6000-0000"
                                            value={formData.phone}
                                            onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                            className="w-full h-12 px-4 rounded-xl border border-stone-200 focus:border-[#11171D] text-sm text-[#11171D]"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label htmlFor="member-company" className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                                            Empresa
                                        </label>
                                        <input
                                            id="member-company"
                                            type="text"
                                            placeholder="Nombre de la empresa"
                                            value={formData.company}
                                            onChange={e => setFormData({ ...formData, company: e.target.value })}
                                            className="w-full h-12 px-4 rounded-xl border border-stone-200 focus:border-[#11171D] text-sm text-[#11171D]"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label htmlFor="member-role" className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                                        Cargo / Posición
                                    </label>
                                    <input
                                        id="member-role"
                                        type="text"
                                        placeholder="Director Creativo"
                                        value={formData.role}
                                        onChange={e => setFormData({ ...formData, role: e.target.value })}
                                        className="w-full h-12 px-4 rounded-xl border border-stone-200 focus:border-[#11171D] text-sm text-[#11171D]"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Columna Derecha: Plan y Permisos */}
                        <div className="w-full md:w-[400px] bg-stone-50 border-t md:border-t-0 md:border-l border-stone-200/80 p-6 sm:p-10 overflow-y-auto no-scrollbar space-y-6 flex flex-col justify-between">
                            <button
                                type="button"
                                aria-label="Cerrar modal"
                                onClick={() => setIsAddModalOpen(false)}
                                className="hidden md:flex size-11 rounded-full hover:bg-stone-200 items-center justify-center text-stone-600 self-end transition-all border-none bg-transparent cursor-pointer"
                            >
                                <Icon name="close" />
                            </button>

                            <div className="space-y-6">
                                {/* Cuenta Activa */}
                                <div className="flex items-center justify-between p-4 bg-white rounded-2xl border border-stone-200/80 shadow-sm">
                                    <div>
                                        <p className="text-xs font-bold text-[#11171D]">Cuenta Activa</p>
                                        <p className="text-xs text-stone-600">Habilita el acceso inmediato al portal.</p>
                                    </div>
                                    <button
                                        type="button"
                                        role="switch"
                                        aria-checked={activeAccount}
                                        aria-label="Activar cuenta inmediatamente"
                                        onClick={() => setActiveAccount(!activeAccount)}
                                        className={`w-12 h-6 rounded-full p-1 transition-all border-none cursor-pointer ${activeAccount ? 'bg-[#11171D]' : 'bg-stone-300'}`}
                                    >
                                        <div className={`size-4 rounded-full transition-transform ${activeAccount ? 'translate-x-6 bg-[#FDE910]' : 'bg-white'}`}></div>
                                    </button>
                                </div>

                                {/* Plan de Membresía */}
                                <div className="space-y-1.5">
                                    <label htmlFor="member-plan" className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                                        Plan de Membresía
                                    </label>
                                    <select
                                        id="member-plan"
                                        value={selectedPlanId}
                                        onChange={e => setSelectedPlanId(e.target.value)}
                                        className="w-full h-12 px-4 bg-white rounded-xl border border-stone-200 focus:border-[#11171D] text-sm text-[#11171D] cursor-pointer"
                                    >
                                        <option value="">Sin Plan (Invitado)</option>
                                        {tiers.map(tier => (
                                            <option key={tier.id} value={tier.id}>{tier.name} — ${tier.price}/mes</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Permisos */}
                                <div className="space-y-3">
                                    <span className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">Permisos y Acceso</span>

                                    <label htmlFor="perm-booking" className="flex items-start gap-3.5 p-4 bg-white rounded-2xl border border-stone-200/80 shadow-sm cursor-pointer">
                                        <input
                                            id="perm-booking"
                                            type="checkbox"
                                            checked={permissions.booking}
                                            onChange={e => setPermissions({ ...permissions, booking: e.target.checked })}
                                            className="size-5 rounded border-stone-300 accent-[#11171D] mt-0.5"
                                        />
                                        <div>
                                            <p className="text-xs font-bold text-[#11171D]">Reserva de Salas</p>
                                            <p className="text-xs text-stone-600">Permite reservar salas y espacios compartidos.</p>
                                        </div>
                                    </label>

                                    <label htmlFor="perm-guest" className="flex items-start gap-3.5 p-4 bg-white rounded-2xl border border-stone-200/80 shadow-sm cursor-pointer">
                                        <input
                                            id="perm-guest"
                                            type="checkbox"
                                            checked={permissions.guest}
                                            onChange={e => setPermissions({ ...permissions, guest: e.target.checked })}
                                            className="size-5 rounded border-stone-300 accent-[#11171D] mt-0.5"
                                        />
                                        <div>
                                            <p className="text-xs font-bold text-[#11171D]">Registro de Invitados</p>
                                            <p className="text-xs text-stone-600">Permite invitar visitantes externos a sede.</p>
                                        </div>
                                    </label>
                                </div>

                                {/* Etiquetas */}
                                <div className="space-y-3">
                                    <label htmlFor="member-tag-input" className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                                        Intereses / Etiquetas
                                    </label>
                                    <div className="flex flex-wrap gap-2">
                                        {tags.map(tag => (
                                            <span key={tag} className="flex items-center gap-1.5 pl-3 pr-1.5 py-1 bg-stone-200/80 text-[#11171D] rounded-lg text-xs font-bold uppercase tracking-wide">
                                                {tag}
                                                <button
                                                    type="button"
                                                    aria-label={`Quitar etiqueta ${tag}`}
                                                    onClick={() => handleRemoveTag(tag)}
                                                    className="size-6 hover:bg-stone-300 rounded-full flex items-center justify-center border-none bg-transparent cursor-pointer text-stone-700"
                                                >
                                                    <Icon name="close" className="!text-xs" />
                                                </button>
                                            </span>
                                        ))}
                                    </div>
                                    <div className="flex gap-2">
                                        <input
                                            id="member-tag-input"
                                            type="text"
                                            placeholder="Agregar etiqueta..."
                                            value={newTagInput}
                                            onChange={e => setNewTagInput(e.target.value)}
                                            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddTag(); } }}
                                            className="flex-1 h-10 px-3 rounded-xl border border-stone-200 text-xs text-[#11171D] focus:border-[#11171D]"
                                        />
                                        <button
                                            type="button"
                                            onClick={handleAddTag}
                                            className="h-10 px-4 bg-[#11171D] hover:bg-stone-800 text-white text-xs font-bold uppercase tracking-wider rounded-xl border-none cursor-pointer"
                                        >
                                            + Añadir
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Botones de Acción */}
                            <div className="flex items-center gap-3 pt-6">
                                <button
                                    type="button"
                                    onClick={() => setIsAddModalOpen(false)}
                                    className="flex-1 h-12 bg-stone-200 text-stone-700 hover:bg-stone-300 rounded-xl text-xs font-bold uppercase tracking-widest transition-all border-none cursor-pointer"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={adding}
                                    className="flex-1 h-12 bg-[#11171D] hover:bg-stone-800 text-[#FDE910] rounded-xl text-xs font-black uppercase tracking-widest transition-all shadow-md flex items-center justify-center gap-2 border-none cursor-pointer disabled:opacity-50"
                                >
                                    {adding ? (
                                        <div className="size-5 border-2 border-[#FDE910] border-t-transparent rounded-full animate-spin"></div>
                                    ) : (
                                        <>
                                            <span>Crear Socio</span>
                                            <Icon name="arrow_forward" className="!text-sm" />
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
};

export default ManageMembers;

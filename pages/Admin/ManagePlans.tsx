import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabase';
import { MembershipTier } from '../../types';
import confetti from 'canvas-confetti';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-hot-toast';
import PremiumSelect from '../../components/ui/PremiumSelect';
import { useTenant } from '../../contexts/TenantContext';
import { Icon } from '../../components/ui/Icon';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { LabeledProgressIndicator } from '../../components/ui/LabeledProgressIndicator';

const ManagePlans: React.FC = () => {
    const confirmAction = useConfirm();
    const { t } = useTranslation();
    const { tenant } = useTenant();
    const [tiers, setTiers] = useState<MembershipTier[]>([]);
    const [loading, setLoading] = useState(true);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingTier, setEditingTier] = useState<Partial<MembershipTier> | null>(null);
    const [formLoading, setFormLoading] = useState(false);
    const [newFeature, setNewFeature] = useState('');

    useEffect(() => {
        if (tenant?.id) {
            fetchTiers();
        }
    }, [tenant?.id]);

    const fetchTiers = async () => {
        if (!tenant?.id) return;

        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('membership_tiers')
                .select('*')
                .eq('tenant_id', tenant.id)
                .order('price', { ascending: true });

            if (error) throw error;
            setTiers(data || []);
        } catch (err: any) {
            console.error('Error fetching tiers:', err);
            toast.error('Error al cargar estructuras de membresía del tenant.');
        } finally {
            setLoading(false);
        }
    };

    const handleOpenForm = (tier?: MembershipTier) => {
        setEditingTier(tier || {
            name: '',
            description: '',
            price: 0,
            billing_cycle: 'monthly',
            features: [],
            is_active: true,
            monthly_credits: 0,
            hot_desk_days: 0,
            private_desk_days: 0,
            parking_days: 0,
            meeting_room_hours: 0,
            is_popular: false,
            highlighted: false
        });
        setIsFormOpen(true);
    };

    const handleCloseForm = () => {
        setIsFormOpen(false);
        setEditingTier(null);
        setNewFeature('');
    };

    const handleAddFeature = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newFeature.trim() || !editingTier) return;
        const currentFeatures = editingTier.features || [];
        setEditingTier({ ...editingTier, features: [...currentFeatures, newFeature.trim()] });
        setNewFeature('');
    };

    const removeFeature = (index: number) => {
        if (!editingTier) return;
        const currentFeatures = editingTier.features || [];
        setEditingTier({ ...editingTier, features: currentFeatures.filter((_, i) => i !== index) });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingTier) return;
        setFormLoading(true);
        try {
            if (editingTier.id) {
                const { error } = await supabase.from('membership_tiers').update(editingTier).eq('id', editingTier.id);
                if (error) throw error;
                toast.success('ESTRUCTURA ACTUALIZADA');
            } else {
                const { error } = await supabase.from('membership_tiers').insert([{ ...editingTier, tenant_id: tenant?.id }]);
                if (error) throw error;
                toast.success('NUEVA COMPOSICIÓN REGISTRADA');
            }

            confetti({
                particleCount: 150,
                spread: 70,
                origin: { y: 0.6 },
                colors: ['#FDE910', '#11171D', '#FFFFFF']
            });

            await fetchTiers();
            handleCloseForm();
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setFormLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        const ok = await confirmAction({
            title: 'Eliminar plan',
            message: '¿Confirma la eliminación permanente de esta membresía/plan?',
            confirmLabel: 'Eliminar plan',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            const { error } = await supabase.from('membership_tiers').delete().eq('id', id);
            if (error) throw error;
            setTiers(prev => prev.filter(t => t.id !== id));
            toast.success('ESTRUCTURA ELIMINADA');
        } catch (err: any) {
            toast.error('Error al eliminar recurso analógico.');
        }
    };

    const getCycleLabel = (cycle: string) => {
        switch (cycle) {
            case 'monthly': return 'MENSUAL';
            case 'annual': return 'ANUAL';
            case 'daily': return 'DIARIO';
            default: return cycle.toUpperCase();
        }
    };
    const getPlanColor = (name: string = '') => {
        const n = name.toLowerCase();
        if (n.includes('premium')) return { bg: 'bg-[#11171D]', text: 'text-white', accent: 'text-[#FDE910]', border: 'border-white/10' };
        if (n.includes('plus')) return { bg: 'bg-[#A855F7]', text: 'text-white', accent: 'text-white/80', border: 'border-white/20' };
        if (n.includes('básico') || n.includes('basic')) return { bg: 'bg-[#4ADE80]', text: 'text-white', accent: 'text-white/80', border: 'border-white/20' };
        if (n.includes('flex')) return { bg: 'bg-[#2563EB]', text: 'text-white', accent: 'text-white/80', border: 'border-white/20' };
        return { bg: 'bg-[#FB923C]', text: 'text-white', accent: 'text-white/80', border: 'border-white/20' }; // Default Orange
    };

    return (
        <div className="max-w-[1600px] mx-auto space-y-6 sm:space-y-8 animate-fade pb-12 px-1 sm:px-4 md:px-6">
            {/* Executive Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
                <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.22em] text-stone-400 mb-1">
                        COMERCIAL • ARQUITECTURA DE MEMBRESÍAS
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-black text-[#11171D] tracking-tight uppercase font-display">
                        PLANES & MEMBRESÍAS
                    </h1>
                    <p className="text-xs text-stone-500 mt-1 font-semibold">
                        Configuración de tarifas mensuales, créditos incluidos y beneficios por nivel ({tiers.length} estructuras)
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => handleOpenForm()}
                    className="w-full sm:w-auto px-5 py-3 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-2xl text-xs font-black uppercase tracking-[0.15em] transition-all flex items-center justify-center gap-2 shadow-md border-none cursor-pointer"
                >
                    <Icon name="add" className="!text-base" />
                    Nuevo Plan
                </button>
            </div>

            {/* KPI Strip (2x2 on mobile, 4-col on desktop) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
                {[
                    { label: 'Planes Activos', value: tiers.length, icon: 'card_membership', badge: 'Catálogo vigente', colorClass: 'bg-blue-600 shadow-blue-600/20 border-blue-400/20' },
                    { label: 'Plan Estrella', value: tiers.filter(t => t.name.toLowerCase().includes('premium') || t.name.toLowerCase().includes('pro')).length || 1, icon: 'star', badge: 'Alta conversión', colorClass: 'bg-emerald-500 shadow-emerald-500/20 border-emerald-400/20' },
                    { label: 'Precio Base', value: tiers.length ? `$${Math.min(...tiers.map(t => Number(t.price) || 0))}` : '$0', icon: 'payments', badge: 'Mensualidad mín.', colorClass: 'bg-indigo-600 shadow-indigo-600/20 border-indigo-400/20' },
                    { label: 'Créditos Máx.', value: tiers.length ? Math.max(...tiers.map(t => Number(t.monthly_credits) || 0)) : 0, icon: 'bolt', badge: 'Horas/mes', colorClass: 'bg-amber-500 shadow-amber-500/20 border-amber-400/20' },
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
            <LabeledProgressIndicator labels={['Sincronizando Estructuras de Membresía...', 'Verificando beneficios...', 'Cargando planes...']} intervalMs={1200} />
        </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {tiers.map((tier, idx) => {
                        const isPremium = tier.name.toLowerCase().includes('premium');
                        
                        let cardStyle = {
                            bg: 'bg-white',
                            text: 'text-[#11171D]',
                            accent: 'text-amber-500',
                            badge: 'bg-amber-50 text-amber-900 border border-amber-200/60',
                            pattern: 'opacity-5',
                            border: 'border-slate-200/80 shadow-md',
                            btnBg: 'bg-[#11171D] text-[#FDE910] hover:bg-black',
                            deleteBtn: 'bg-slate-100 text-slate-500 hover:bg-rose-50 hover:text-rose-600'
                        };

                        if (isPremium) {
                            cardStyle = {
                                bg: 'bg-[#11171D]',
                                text: 'text-white',
                                accent: 'text-[#FDE910]',
                                badge: 'bg-white/10 text-[#FDE910] border border-white/10',
                                pattern: 'opacity-20',
                                border: 'border-white/10 shadow-2xl ring-2 ring-[#FDE910]/40',
                                btnBg: 'bg-[#FDE910] text-[#11171D] hover:bg-white',
                                deleteBtn: 'bg-white/10 text-white/60 hover:bg-rose-500 hover:text-white'
                            };
                        }

                        return (
                            <div 
                                key={tier.id} 
                                className={`group relative ${cardStyle.bg} p-6 rounded-[2.5rem] border ${cardStyle.border} hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-500 overflow-hidden flex flex-col min-h-[580px]`}
                            >
                                {/* Architectural Wave Pattern Background */}
                                <div className={`absolute inset-0 pointer-events-none ${cardStyle.pattern} transition-transform duration-[2000ms] group-hover:scale-110`}>
                                    <svg width="100%" height="100%" viewBox="0 0 400 600" xmlns="http://www.w3.org/2000/svg">
                                        <g fill="none" stroke="currentColor" strokeWidth="0.5">
                                            <path d="M-50 100 Q100 50 200 150 T450 100" />
                                            <path d="M-50 150 Q100 100 200 200 T450 150" />
                                            <path d="M-50 200 Q100 150 200 250 T450 200" />
                                            <path d="M-50 250 Q100 200 200 300 T450 250" />
                                            <path d="M-50 300 Q100 250 200 350 T450 300" />
                                            <path d="M-50 350 Q100 300 200 400 T450 350" />
                                            <path d="M-50 400 Q100 350 200 450 T450 400" />
                                        </g>
                                    </svg>
                                </div>

                                <div className="relative z-10 flex-1 flex flex-col">
                                    <header className="flex justify-between items-start mb-6">
                                        <div className="space-y-1 flex-1 min-w-0 pr-2">
                                            <div className="flex items-center justify-between gap-2">
                                                <p className={`text-[9px] font-black uppercase tracking-[0.3em] ${cardStyle.accent}`}>Membresía Buró</p>
                                                {tier.is_popular && (
                                                    <div className="px-3 py-1 bg-black text-[#FDE910] rounded-full text-[8px] font-black uppercase tracking-widest shadow-xl flex items-center gap-1 border border-[#FDE910]/40 shrink-0">
                                                        <Icon name="verified" className="!text-[10px] text-[#FDE910]" />
                                                        MÁS POPULAR
                                                    </div>
                                                )}
                                            </div>
                                            <h3 className={`text-2xl font-black ${cardStyle.text} tracking-tighter leading-tight mt-1`}>{tier.name}</h3>
                                            <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[8px] font-bold uppercase tracking-widest mt-2 ${cardStyle.badge}`}>
                                                <span className={`size-1.5 rounded-full ${tier.is_active ? 'bg-emerald-400' : 'bg-rose-400'} animate-pulse`}></span>
                                                {tier.is_active ? 'Operativo' : 'Pausado'}
                                            </div>
                                        </div>
                                        {!tier.is_popular && (
                                            <div className="size-11 bg-slate-100 rounded-xl flex items-center justify-center text-slate-700 border border-slate-200/50 shadow-inner shrink-0">
                                                <Icon name="workspace_premium" className="!text-xl" />
                                            </div>
                                        )}
                                    </header>

                                    <div className="mb-4">
                                        <div className="flex items-baseline gap-1">
                                            <span className={`text-xl font-black ${cardStyle.accent}`}>$</span>
                                            <span className={`text-5xl font-black ${cardStyle.text} tracking-tighter`}>{tier.price}</span>
                                            <span className={`text-[10px] font-bold ${isPremium ? 'text-white/60' : 'text-slate-400'} uppercase tracking-widest ml-1`}>/ {getCycleLabel(tier.billing_cycle)}</span>
                                        </div>
                                    </div>

                                    <p className={`text-xs ${cardStyle.text} font-medium leading-relaxed opacity-75 mb-4 line-clamp-2`}>
                                        "{tier.description}"
                                    </p>

                                    {/* Operational Quotas Table-like Matrix */}
                                    <div className="my-3 space-y-2">
                                        <p className={`text-[9px] font-black uppercase tracking-[0.25em] ${isPremium ? 'text-white/40' : 'text-slate-400'}`}>
                                            Cuotas Incluidas
                                        </p>
                                        <div className="grid grid-cols-2 gap-2">
                                            <div className={`p-2.5 rounded-2xl ${isPremium ? 'bg-white/5 border border-white/10' : 'bg-slate-50 border border-slate-100'} flex flex-col justify-center`}>
                                                <span className={`text-[8px] font-black uppercase tracking-wider ${isPremium ? 'text-white/50' : 'text-slate-400'}`}>No Asignado</span>
                                                <span className={`text-xs font-black mt-0.5 ${isPremium ? 'text-white' : 'text-slate-900'}`}>{tier.hot_desk_days || 0} días/mes</span>
                                            </div>
                                            <div className={`p-2.5 rounded-2xl ${isPremium ? 'bg-white/5 border border-white/10' : 'bg-slate-50 border border-slate-100'} flex flex-col justify-center`}>
                                                <span className={`text-[8px] font-black uppercase tracking-wider ${isPremium ? 'text-white/50' : 'text-slate-400'}`}>Privado</span>
                                                <span className={`text-xs font-black mt-0.5 ${isPremium ? 'text-white' : 'text-slate-900'}`}>{tier.private_desk_days || 0} días/mes</span>
                                            </div>
                                            <div className={`p-2.5 rounded-2xl ${isPremium ? 'bg-white/5 border border-white/10' : 'bg-slate-50 border border-slate-100'} flex flex-col justify-center`}>
                                                <span className={`text-[8px] font-black uppercase tracking-wider ${isPremium ? 'text-white/50' : 'text-slate-400'}`}>Parking</span>
                                                <span className={`text-xs font-black mt-0.5 ${isPremium ? 'text-white' : 'text-slate-900'}`}>{tier.parking_days || 0} días/mes</span>
                                            </div>
                                            <div className={`p-2.5 rounded-2xl ${isPremium ? 'bg-white/5 border border-white/10' : 'bg-slate-50 border border-slate-100'} flex flex-col justify-center`}>
                                                <span className={`text-[8px] font-black uppercase tracking-wider ${isPremium ? 'text-white/50' : 'text-slate-400'}`}>Sala Reunión</span>
                                                <span className={`text-xs font-black mt-0.5 ${isPremium ? 'text-white' : 'text-slate-900'}`}>{tier.meeting_room_hours || 0} hrs/mes</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Additional Perks */}
                                    <div className="space-y-2.5 flex-1 mt-2">
                                        <p className={`text-[9px] font-black uppercase tracking-[0.25em] ${isPremium ? 'text-white/40' : 'text-slate-400'}`}>Beneficios Extra</p>
                                        <div className="h-px bg-current opacity-10 mb-2"></div>
                                        <ul className="space-y-2">
                                            {tier.features?.filter(f => !f.includes('días de') && !f.includes('día de') && !f.includes('horas de') && !f.includes('hora de')).slice(0, 2).map((feat, i) => (
                                                <li key={i} className={`flex items-center gap-2 text-[11px] font-bold ${isPremium ? 'text-white/80' : 'text-slate-700'}`}>
                                                    <Icon name="verified" className={`!text-sm ${isPremium ? 'text-[#FDE910]' : 'text-amber-500'}`} />
                                                    <span className="line-clamp-1">{feat}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>

                                    <footer className="pt-6 mt-4 border-t ${isPremium ? 'border-white/10' : 'border-slate-100'} flex items-center gap-3">
                                        <button
                                            onClick={() => handleOpenForm(tier)}
                                            className={`flex-1 h-13 ${cardStyle.btnBg} rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:scale-[1.02] active:scale-95 transition-all shadow-xl flex items-center justify-center gap-2.5`}
                                        >
                                            Editar
                                            <Icon name="edit_note" className="!text-xl" />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(tier.id)}
                                            className={`size-13 ${cardStyle.deleteBtn} rounded-2xl transition-all flex items-center justify-center border border-slate-200/50 shadow-sm`}
                                        >
                                            <Icon name="delete" className="!text-xl" />
                                        </button>
                                    </footer>
                                </div>
                            </div>
                        );
                    })}

                    <button
                        onClick={() => handleOpenForm()}
                        className="bg-white border-2 border-dashed border-slate-200 rounded-[3rem] hover:border-indigo-500 hover:bg-indigo-50/10 transition-all flex flex-col items-center justify-center gap-8 group min-h-[550px] shadow-sm"
                    >
                        <div className="size-20 bg-slate-50 text-slate-300 rounded-[2rem] flex items-center justify-center group-hover:scale-110 group-hover:text-indigo-500 group-hover:bg-white transition-all shadow-inner">
                            <Icon name="architecture" className="!text-4xl font-light" />
                        </div>
                        <div className="text-center space-y-2">
                            <p className="text-sm font-black uppercase tracking-[0.3em] text-slate-900 group-hover:text-indigo-600">Nuevo Plan</p>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest opacity-40">Componer oferta</p>
                        </div>
                    </button>
                </div>
            )}

            {/* Plan Form Modal Overhaul (Stitch Design System) */}
            {isFormOpen && editingTier && (
                <div className="modal-backdrop" role="dialog" aria-modal="true">
                    <div className="modal-container max-w-4xl !rounded-[2.5rem] bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col animate-fade">
                        {/* Modal Header */}
                        <div className="p-8 pb-6 border-b border-slate-100 flex items-start justify-between bg-slate-50/50">
                            <div>
                                <span className="text-[9px] font-black uppercase tracking-[0.25em] text-amber-500 font-display">
                                    Curaduría de Membresías • Buró Panamá
                                </span>
                                <h3 className="text-2xl font-black text-[#11171D] uppercase tracking-tight font-display mt-0.5">
                                    {editingTier.id ? 'Redefinir Plan' : 'Nuevo Plan Corporativo'}
                                </h3>
                                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                                    Configura tarifas, horas de salas y privilegios exclusivos.
                                </p>
                            </div>
                            <button 
                                onClick={handleCloseForm} 
                                className="modal-close-btn"
                                title="Cerrar modal"
                                aria-label="Cerrar"
                            >
                                <Icon name="close" className="!text-lg text-slate-700" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-8 space-y-8 max-h-[75vh] overflow-y-auto">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                {/* Left Column: Commercial Settings */}
                                <div className="space-y-5">
                                    <div>
                                        <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5">
                                            Denominación del Tier
                                        </label>
                                        <input
                                            required
                                            type="text"
                                            value={editingTier.name || ''}
                                            onChange={e => setEditingTier({ ...editingTier, name: e.target.value })}
                                            className="w-full border border-slate-200 rounded-xl p-3.5 text-sm font-black uppercase tracking-wider text-[#11171D] bg-slate-50/50 focus:bg-white focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D] transition-all"
                                            placeholder="EJ. ATELIER DEDICADO"
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5">
                                                Costo Base (USD)
                                            </label>
                                            <div className="relative flex items-center has-currency-left">
                                                <span className="absolute left-3.5 text-xs font-black text-slate-400 pointer-events-none select-none z-10">$</span>
                                                <input
                                                    required
                                                    type="number"
                                                    value={editingTier.price || 0}
                                                    onChange={e => setEditingTier({ ...editingTier, price: +e.target.value })}
                                                    className="has-currency-left w-full border border-slate-200 rounded-xl py-3 pr-4 text-sm font-black text-[#11171D] bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D] transition-all"
                                                    style={{ paddingLeft: '2.5rem' }}
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5">
                                                Ciclo Facturación
                                            </label>
                                            <select
                                                value={editingTier.billing_cycle || 'monthly'}
                                                onChange={e => setEditingTier({ ...editingTier, billing_cycle: e.target.value as any })}
                                                className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-black uppercase tracking-wider text-[#11171D] bg-slate-50/50 focus:bg-white focus:border-[#11171D] transition-all"
                                            >
                                                <option value="daily">DIARIO</option>
                                                <option value="monthly">MENSUAL</option>
                                                <option value="annual">ANUAL</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5">
                                            Narrativa de Valor
                                        </label>
                                        <textarea
                                            rows={3}
                                            value={editingTier.description || ''}
                                            onChange={e => setEditingTier({ ...editingTier, description: e.target.value })}
                                            className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-medium text-slate-700 bg-slate-50/50 focus:bg-white focus:border-[#11171D] transition-all resize-none"
                                            placeholder="Describe el perfil y propuesta de valor de esta membresía..."
                                        />
                                    </div>

                                    <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-around">
                                        <label className="flex items-center gap-3 cursor-pointer select-none">
                                            <input 
                                                type="checkbox" 
                                                checked={editingTier.is_active} 
                                                onChange={e => setEditingTier({ ...editingTier, is_active: e.target.checked })} 
                                                className="size-4 accent-[#11171D] rounded"
                                            />
                                            <span className="text-[10px] uppercase font-black tracking-widest text-[#11171D]">Activo</span>
                                        </label>

                                        <label className="flex items-center gap-3 cursor-pointer select-none">
                                            <input 
                                                type="checkbox" 
                                                checked={editingTier.is_popular} 
                                                onChange={e => setEditingTier({ ...editingTier, is_popular: e.target.checked })} 
                                                className="size-4 accent-amber-500 rounded"
                                            />
                                            <span className="text-[10px] uppercase font-black tracking-widest text-amber-600">Recomendado</span>
                                        </label>
                                    </div>
                                </div>

                                {/* Right Column: Operational Specs & Features */}
                                <div className="space-y-5">
                                    <div>
                                        <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500 mb-2 font-display">
                                            Prerrogativas Operativas (Cuotas Mensuales)
                                        </p>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="p-3 bg-slate-50 border border-slate-100 rounded-2xl">
                                                <label className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">
                                                    Escritorio No Asignado
                                                </label>
                                                <div className="flex items-center gap-1.5">
                                                    <input 
                                                        type="number" 
                                                        value={editingTier.hot_desk_days ?? 0} 
                                                        onChange={e => setEditingTier({...editingTier, hot_desk_days: +e.target.value})} 
                                                        className="w-full text-center font-black text-sm text-[#11171D] bg-white border border-slate-200 rounded-xl py-1.5"
                                                    />
                                                    <span className="text-[9px] font-bold text-slate-400 shrink-0">días</span>
                                                </div>
                                            </div>

                                            <div className="p-3 bg-slate-50 border border-slate-100 rounded-2xl">
                                                <label className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">
                                                    Escritorio Privado
                                                </label>
                                                <div className="flex items-center gap-1.5">
                                                    <input 
                                                        type="number" 
                                                        value={editingTier.private_desk_days ?? 0} 
                                                        onChange={e => setEditingTier({...editingTier, private_desk_days: +e.target.value})} 
                                                        className="w-full text-center font-black text-sm text-[#11171D] bg-white border border-slate-200 rounded-xl py-1.5"
                                                    />
                                                    <span className="text-[9px] font-bold text-slate-400 shrink-0">días</span>
                                                </div>
                                            </div>

                                            <div className="p-3 bg-slate-50 border border-slate-100 rounded-2xl">
                                                <label className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">
                                                    Estacionamiento
                                                </label>
                                                <div className="flex items-center gap-1.5">
                                                    <input 
                                                        type="number" 
                                                        value={editingTier.parking_days ?? 0} 
                                                        onChange={e => setEditingTier({...editingTier, parking_days: +e.target.value})} 
                                                        className="w-full text-center font-black text-sm text-[#11171D] bg-white border border-slate-200 rounded-xl py-1.5"
                                                    />
                                                    <span className="text-[9px] font-bold text-slate-400 shrink-0">días</span>
                                                </div>
                                            </div>

                                            <div className="p-3 bg-slate-50 border border-slate-100 rounded-2xl">
                                                <label className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">
                                                    Sala de Reunión
                                                </label>
                                                <div className="flex items-center gap-1.5">
                                                    <input 
                                                        type="number" 
                                                        value={editingTier.meeting_room_hours ?? 0} 
                                                        onChange={e => setEditingTier({...editingTier, meeting_room_hours: +e.target.value})} 
                                                        className="w-full text-center font-black text-sm text-[#11171D] bg-white border border-slate-200 rounded-xl py-1.5"
                                                    />
                                                    <span className="text-[9px] font-bold text-slate-400 shrink-0">horas</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <div className="flex items-center justify-between mb-2">
                                            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500 font-display">
                                                Beneficios & Features
                                            </p>
                                            <span className="text-[9px] text-slate-400 font-bold">
                                                {(editingTier.features || []).length} agregados
                                            </span>
                                        </div>
                                        
                                        <div className="flex gap-2 mb-3">
                                            <input
                                                value={newFeature}
                                                onChange={e => setNewFeature(e.target.value)}
                                                onKeyDown={e => e.key === 'Enter' && handleAddFeature(e)}
                                                className="flex-1 border border-slate-200 rounded-xl p-3 text-xs bg-slate-50/50 font-bold text-slate-900 focus:bg-white focus:border-[#11171D]"
                                                placeholder="Ej. Acceso 24/7, Fibra Óptica, Café..."
                                            />
                                            <button 
                                                type="button" 
                                                onClick={handleAddFeature} 
                                                disabled={!newFeature.trim()} 
                                                className="px-4 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl font-black text-xs transition-all disabled:opacity-30 border-none cursor-pointer flex items-center gap-1 shrink-0"
                                            >
                                                <Icon name="add" className="!text-base" />
                                                Añadir
                                            </button>
                                        </div>

                                        <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto p-1">
                                            {(editingTier.features || []).map((feat, i) => (
                                                <div key={i} className="bg-slate-100 border border-slate-200/80 pl-3 pr-1 py-1 rounded-full flex items-center gap-2 group hover:bg-slate-200/60 transition-all">
                                                    <span className="text-[10px] font-bold text-slate-800 tracking-tight">{feat}</span>
                                                    <button 
                                                        type="button" 
                                                        onClick={() => removeFeature(i)} 
                                                        className="size-5 bg-slate-300/60 hover:bg-rose-500 hover:text-white rounded-full flex items-center justify-center transition-colors border-none cursor-pointer text-slate-600"
                                                    >
                                                        <Icon name="close" className="!text-[10px]" />
                                                    </button>
                                                </div>
                                            ))}
                                            {(!editingTier.features || editingTier.features.length === 0) && (
                                                <p className="text-[10px] text-slate-400 italic py-2">No hay beneficios agregados aún.</p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Modal Footer with Clear Actions */}
                            <div className="pt-6 border-t border-slate-100 flex items-center justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={handleCloseForm}
                                    className="px-6 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-black text-xs uppercase tracking-widest transition-all border-none cursor-pointer"
                                >
                                    Descartar
                                </button>
                                <button
                                    type="submit"
                                    disabled={formLoading}
                                    className="px-8 py-3.5 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl font-black text-xs uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 border-none cursor-pointer transition-all font-display"
                                >
                                    {formLoading ? (
                                        <div className="size-4 border-2 border-[#FDE910]/30 border-t-[#FDE910] rounded-full animate-spin"></div>
                                    ) : (
                                        <>
                                            <Icon name="check_circle" className="!text-base" />
                                            <span>{editingTier.id ? 'Guardar Estructura' : 'Componer Plan'}</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManagePlans;

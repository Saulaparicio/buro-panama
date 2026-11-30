import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabase';
import { MembershipTier } from '../../types';
import confetti from 'canvas-confetti';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-hot-toast';
import PremiumSelect from '../../components/ui/PremiumSelect';
import { useTenant } from '../../contexts/TenantContext';
import { Icon } from '../../components/ui/Icon';
import { LabeledProgressIndicator } from '../../components/ui/LabeledProgressIndicator';

const ManagePlans: React.FC = () => {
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
        if (!confirm('¿CONFIRMA LA ELIMINACIÓN DE ESTA ESTRUCTURA?')) return;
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
        <div className="max-w-[1600px] mx-auto space-y-12 animate-fade pb-32 px-6 md:px-12">
            {/* SaaS Actions Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-8 mb-10">
                <div className="flex items-center gap-6">
                    <div className="flex bg-white p-1.5 rounded-xl border border-slate-100 shadow-sm">
                        <div className="px-6 py-2 rounded-lg text-xs font-bold uppercase tracking-widest bg-slate-900 text-white shadow-lg flex items-center gap-2">
                            <Icon name="card_membership" className="!text-lg" />
                            Planes
                        </div>
                    </div>
                    
                    <div className="h-8 w-[1px] bg-slate-200 hidden md:block"></div>
                    
                    <p className="text-sm text-slate-400 font-medium hidden md:block">
                        {tiers.length} estructuras registradas
                    </p>
                </div>

                <div className="flex items-center gap-4">
                    <button
                        onClick={() => handleOpenForm()}
                        className="px-6 py-3 bg-slate-900 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-black transition-all flex items-center gap-3 shadow-lg shadow-slate-200 border-none cursor-pointer"
                    >
                        <Icon name="architecture" className="!text-lg" />
                        Nuevo Plan
                    </button>
                </div>
            </div>

            {loading ? (
        <div className="py-48 flex flex-col items-center justify-center gap-12">
            <LabeledProgressIndicator labels={['Sincronizando Estructuras de Membresía...', 'Verificando beneficios...', 'Cargando planes...']} intervalMs={1200} />
        </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {tiers.map((tier, idx) => {
                        const isPremium = tier.name.toLowerCase().includes('premium');
                        
                        // Map styles based on name or index if needed, but follow the user's specific request for Premium
                        let cardStyle = {
                            bg: 'bg-white',
                            text: 'text-slate-900',
                            accent: 'text-indigo-600',
                            badge: 'bg-slate-100 text-slate-600',
                            pattern: 'opacity-10',
                            border: 'border-slate-100'
                        };

                        if (isPremium) {
                            cardStyle = {
                                bg: 'bg-[#11171D]', // Deep Charcoal/Black
                                text: 'text-white', // Silver-like on black
                                accent: 'text-slate-300',
                                badge: 'bg-white/10 text-slate-300',
                                pattern: 'opacity-20',
                                border: 'border-white/10'
                            };
                        } else {
                            // Cycle through colors from the image: Green, Orange, Blue, Purple
                            const colors = [
                                { bg: 'bg-[#4ADE80]', text: 'text-white', accent: 'text-white/80', badge: 'bg-white/20 text-white', pattern: 'opacity-30', border: 'border-white/20' }, // Green
                                { bg: 'bg-[#FB923C]', text: 'text-white', accent: 'text-white/80', badge: 'bg-white/20 text-white', pattern: 'opacity-30', border: 'border-white/20' }, // Orange
                                { bg: 'bg-[#2563EB]', text: 'text-white', accent: 'text-white/80', badge: 'bg-white/20 text-white', pattern: 'opacity-30', border: 'border-white/20' }, // Blue
                                { bg: 'bg-[#A855F7]', text: 'text-white', accent: 'text-white/80', badge: 'bg-white/20 text-white', pattern: 'opacity-30', border: 'border-white/20' }  // Purple
                            ];
                            cardStyle = colors[idx % colors.length];
                        }

                        return (
                            <div 
                                key={tier.id} 
                                className={`group relative ${cardStyle.bg} p-6 rounded-[3rem] border ${cardStyle.border} shadow-xl hover:shadow-2xl hover:-translate-y-2 transition-all duration-700 overflow-hidden flex flex-col min-h-[550px]`}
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

                                {/* Plan Identifier Badge */}
                                {tier.is_popular && (
                                    <div className="absolute top-6 right-6 px-4 py-1.5 bg-black/30 backdrop-blur-md text-white rounded-full text-[8px] font-black uppercase tracking-[0.2em] shadow-lg z-20 border border-white/10">
                                        RECOMENDADO
                                    </div>
                                )}

                                <div className="relative z-10 flex-1 flex flex-col">
                                    <header className="flex justify-between items-start mb-8">
                                        <div className="space-y-1">
                                            <p className={`text-[9px] font-black uppercase tracking-[0.3em] ${cardStyle.accent} opacity-60`}>Membership Tier</p>
                                            <h3 className={`text-2xl font-black ${cardStyle.text} tracking-tighter leading-tight`}>{tier.name}</h3>
                                            <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[8px] font-bold uppercase tracking-widest mt-2 ${cardStyle.badge}`}>
                                                <span className={`size-1.5 rounded-full ${tier.is_active ? 'bg-emerald-400' : 'bg-rose-400'} animate-pulse`}></span>
                                                {tier.is_active ? 'Operativo' : 'Pausado'}
                                            </div>
                                        </div>
                                        <div className="size-12 bg-white/10 backdrop-blur-lg rounded-xl flex items-center justify-center border border-white/10 text-white shadow-inner">
                                            <Icon name="workspace_premium" className="!text-2xl" />
                                        </div>
                                    </header>

                                    <div className="mb-8">
                                        <div className="flex items-baseline gap-0.5">
                                            <span className={`text-base font-bold ${cardStyle.accent}`}>$</span>
                                            <span className={`text-5xl font-black ${cardStyle.text} tracking-tighter`}>{tier.price}</span>
                                            <span className={`text-[10px] font-bold ${cardStyle.accent} uppercase tracking-widest ml-1.5`}>/ {getCycleLabel(tier.billing_cycle)}</span>
                                        </div>
                                    </div>

                                    <p className={`text-sm ${cardStyle.text} font-medium leading-relaxed opacity-70 mb-8`}>
                                        "{tier.description}"
                                    </p>

                                    <div className="space-y-4 flex-1">
                                        <p className={`text-[9px] font-black ${cardStyle.text} uppercase tracking-[0.3em] opacity-40`}>Included Perks</p>
                                        <div className="h-px bg-current opacity-10 mb-4"></div>
                                        <ul className="space-y-3">
                                            {tier.features?.slice(0, 4).map((feat, i) => (
                                                <li key={i} className={`flex items-center gap-3 text-[11px] font-bold ${cardStyle.text} opacity-80`}>
                                                    <Icon name="verified" className="!text-base opacity-60" />
                                                    <span className="line-clamp-1">{feat}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>

                                    <footer className="pt-8 mt-6 flex items-center gap-3">
                                        <button
                                            onClick={() => handleOpenForm(tier)}
                                            className="flex-1 h-14 bg-[#11171D] text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:scale-[1.02] active:scale-95 transition-all shadow-xl flex items-center justify-center gap-3"
                                        >
                                            Editar
                                            <Icon name="edit_note" className="!text-xl" />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(tier.id)}
                                            className={`size-14 ${isPremium ? 'bg-white/10' : 'bg-white/20'} text-white hover:bg-rose-500 hover:text-white rounded-2xl transition-all flex items-center justify-center backdrop-blur-md border border-white/10 shadow-lg`}
                                        >
                                            <Icon name="delete" className="!text-2xl" />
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
                                            Prerrogativas Operativas
                                        </p>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-2xl">
                                                <label className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">
                                                    Créditos / Mes
                                                </label>
                                                <input 
                                                    type="number" 
                                                    value={editingTier.monthly_credits || 0} 
                                                    onChange={e => setEditingTier({...editingTier, monthly_credits: +e.target.value})} 
                                                    className="w-full text-center font-black text-base text-[#11171D] bg-white border border-slate-200 rounded-xl py-2"
                                                />
                                            </div>

                                            <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-2xl">
                                                <label className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">
                                                    Salas de Juntas (Hrs)
                                                </label>
                                                <input 
                                                    type="number" 
                                                    value={editingTier.meeting_room_hours || 0} 
                                                    onChange={e => setEditingTier({...editingTier, meeting_room_hours: +e.target.value})} 
                                                    className="w-full text-center font-black text-base text-[#11171D] bg-white border border-slate-200 rounded-xl py-2"
                                                />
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

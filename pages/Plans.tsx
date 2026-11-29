import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { MembershipTier } from '../types';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import confetti from 'canvas-confetti';
import { Icon } from '../components/ui/Icon';
import { LabeledProgressIndicator } from '../components/ui/LabeledProgressIndicator';

const Plans: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [tiers, setTiers] = useState<MembershipTier[]>([]);
  const [currentMembership, setCurrentMembership] = useState<any>(null);
  const [selectedTier, setSelectedTier] = useState<string | null>(null);

  useEffect(() => {
    fetchTiers();
  }, []);

  const fetchTiers = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      
      const [tiersRes, membershipRes] = await Promise.all([
        supabase.from('membership_tiers').select('*').order('price', { ascending: true }),
        user ? supabase.from('memberships').select('*, tier:membership_tiers(*)').eq('profile_id', user.id).eq('status', 'active').maybeSingle() : Promise.resolve({ data: null })
      ]);

      if (tiersRes.error) throw tiersRes.error;
      
      setTiers(tiersRes.data || []);
      setCurrentMembership(membershipRes?.data);
    } catch (err: any) {
      toast.error('Error al cargar planes: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubscribe = async (tierId: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate('/login');
      return;
    }

    try {
      setSelectedTier(tierId);
      
      const { error } = await supabase
        .from('memberships')
        .upsert({
          profile_id: user.id,
          tier_id: tierId,
          status: 'active',
          start_date: new Date().toISOString(),
          next_billing: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
        });

      if (error) throw error;

      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#FDE910', '#11171D', '#FFFFFF', '#10B981']
      });

      toast.success('Membresía activada con éxito');
      fetchTiers();
    } catch (err: any) {
      toast.error('Error: ' + err.message);
    } finally {
      setSelectedTier(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <LabeledProgressIndicator labels={['Sincronizando planes y membresías...']} intervalMs={1500} />
      </div>
    );
  }

  return (
    <div className="space-y-12 animate-fade pb-24 max-w-7xl mx-auto">
      {/* Editorial Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="size-10 bg-[#11171D] text-[#FDE910] rounded-xl flex items-center justify-center shadow-md">
              <Icon name="workspace_premium" className="!text-xl" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-[0.25em] text-stone-400">Atelier & Membresías</span>
              <h1 className="text-xl md:text-2xl font-black tracking-tight text-[#11171D] uppercase leading-none">Planes de Membresía</h1>
            </div>
          </div>
          <p className="text-xs md:text-sm font-medium text-stone-500 leading-relaxed max-w-xl">
            Privilegios curatoriales, créditos mensuales de reservas y acceso a toda la infraestructura de Buró Panamá.
          </p>
        </div>
      </header>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {tiers.map((tier, idx) => {
          const name = tier.name.toLowerCase();
          const isCurrent = currentMembership?.tier_id === tier.id;
          const isFeatured = name.includes('premium') || name.includes('plus') || idx === tiers.length - 1;

          return (
            <div 
              key={tier.id}
              className={`rounded-3xl p-6 md:p-8 flex flex-col justify-between transition-all duration-300 relative overflow-hidden ${
                isFeatured
                  ? 'bg-[#11171D] text-white shadow-xl hover:-translate-y-1.5 border border-white/10'
                  : 'bg-white text-stone-900 shadow-sm hover:shadow-md hover:-translate-y-1 border border-stone-200/90'
              }`}
            >
              {isFeatured && (
                <div className="absolute top-0 right-0 bg-[#FDE910] text-[#11171D] text-[9px] font-black uppercase tracking-widest px-4 py-1.5 rounded-bl-xl shadow-sm">
                  Recomendado
                </div>
              )}

              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg ${
                      isFeatured ? 'bg-white/10 text-stone-300' : 'bg-stone-100 text-stone-600'
                    }`}>
                      Nivel 0{(idx + 1)}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-500 flex items-center gap-1 bg-emerald-500/10 px-2.5 py-0.5 rounded-full">
                        <Icon name="verified" className="!text-xs" />
                        Plan Actual
                      </span>
                    )}
                  </div>
                  <h3 className={`text-2xl font-black uppercase tracking-tight ${isFeatured ? 'text-white' : 'text-stone-900'}`}>
                    {tier.name}
                  </h3>
                </div>

                <div className="pt-2">
                  <div className="flex items-baseline gap-1">
                    <span className={`text-lg font-bold ${isFeatured ? 'text-stone-400' : 'text-stone-500'}`}>$</span>
                    <span className={`text-5xl font-black tracking-tight leading-none ${isFeatured ? 'text-white' : 'text-stone-900'}`}>
                      {tier.price}
                    </span>
                    <span className={`text-xs font-bold uppercase tracking-wider ${isFeatured ? 'text-stone-400' : 'text-stone-500'}`}>
                      / mes
                    </span>
                  </div>
                </div>

                <div className={`p-3 rounded-xl border flex items-center gap-2.5 ${
                  isFeatured 
                    ? 'bg-white/5 border-white/10 text-stone-200' 
                    : 'bg-stone-50 border-stone-200/80 text-stone-700'
                }`}>
                  <Icon name="token" className={`!text-lg ${isFeatured ? 'text-[#FDE910]' : 'text-stone-900'}`} />
                  <span className="text-xs font-black uppercase tracking-wider">
                    {tier.monthly_credits} Créditos mensuales
                  </span>
                </div>

                <div className="space-y-3 pt-2">
                  <span className={`text-[10px] font-bold uppercase tracking-wider block ${isFeatured ? 'text-stone-400' : 'text-stone-400'}`}>
                    Privilegios incluidos
                  </span>
                  <ul className="space-y-2.5">
                    {(tier.features || [
                      'Acceso al Workspace y Salas',
                      'Wifi corporativo de alta velocidad',
                      'Cabinas telefónicas privadas',
                      'Gestión de correspondencia y recepción',
                      'Descuento en eventos y catering'
                    ]).slice(0, 5).map((feat, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-xs font-medium leading-tight">
                        <Icon name="check" className={`!text-base shrink-0 mt-0.5 ${isFeatured ? 'text-[#FDE910]' : 'text-[#11171D]'}`} />
                        <span className={isFeatured ? 'text-stone-300' : 'text-stone-600'}>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-8">
                <button
                  onClick={() => handleSubscribe(tier.id)}
                  disabled={isCurrent || selectedTier === tier.id}
                  className={`w-full py-3.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-300 shadow-md ${
                    isCurrent
                      ? isFeatured
                        ? 'bg-white/10 text-stone-400 cursor-default'
                        : 'bg-stone-100 text-stone-400 cursor-default'
                      : isFeatured
                        ? 'bg-[#FDE910] text-[#11171D] hover:bg-yellow-300 font-black'
                        : 'bg-[#11171D] text-white hover:bg-black'
                  }`}
                >
                  {isCurrent ? 'Tu Plan Actual' : selectedTier === tier.id ? 'Activando...' : 'Seleccionar Plan'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Global Benefits Footer */}
      <div className="mt-20 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 border-t border-stone-200 pt-12">
        {[
          { icon: 'architecture', title: 'Diseño Premial', desc: 'Espacios curados con arquitectura de vanguardia y ergonomía ejecutiva.' },
          { icon: 'groups_3', title: 'Red de Alto Impacto', desc: 'Comunidad selecta de fundadores, directores y profesionales líderes.' },
          { icon: 'verified_user', title: 'Seguridad Integral', desc: 'Acceso seguro, vigilancia presencial y confidencialidad garantizada.' },
          { icon: 'speed', title: 'Alta Conectividad', desc: 'Fibra simétrica redundante de latencia cero y soporte técnico in situ.' }
        ].map((item, idx) => (
          <div key={idx} className="bg-white p-6 rounded-2xl border border-stone-200/80 shadow-sm space-y-3">
            <div className="size-10 rounded-xl bg-stone-100 flex items-center justify-center text-[#11171D]">
              <Icon name={item.icon} className="!text-xl" />
            </div>
            <h4 className="text-sm font-bold uppercase tracking-tight text-stone-900">{item.title}</h4>
            <p className="text-xs text-stone-500 leading-relaxed font-medium">{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Plans;

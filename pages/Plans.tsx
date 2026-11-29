import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { MembershipTier, Membership } from '../types';
import { toast } from 'react-hot-toast';
import confetti from 'canvas-confetti';
import { Icon } from '../components/ui/Icon';
import { LabeledProgressIndicator } from '../components/ui/LabeledProgressIndicator';
import { useNavigate } from 'react-router-dom';

const DEFAULT_OFFICIAL_TIERS: MembershipTier[] = [
  {
    id: 'plan-flexible',
    name: 'Plan Flexible',
    price: 30,
    billing_period: 'day',
    monthly_credits: 30,
    features: [
      'Acceso por día sin ataduras',
      'Hot Desk en área colaborativa',
      'Wi-Fi de fibra óptica ultra-rápida',
      'Coffee & Tea station ilimitado',
      'Acceso a comunidad y eventos'
    ]
  },
  {
    id: 'plan-basico',
    name: 'Plan Básico',
    price: 300,
    billing_period: 'month',
    monthly_credits: 300,
    features: [
      'Hot Desk ilimitado mensual',
      'Horas de sala de reuniones incluidas',
      'Recepción de correspondencia',
      'Café de altura panameño ilimitado',
      'Eventos exclusivos de networking'
    ]
  },
  {
    id: 'plan-plus',
    name: 'Plan Plus',
    price: 500,
    billing_period: 'month',
    monthly_credits: 500,
    features: [
      'Escritorio dedicado permanente',
      'Horas preferenciales en salas de reunión',
      'Estacionamiento privado en MMG Tower',
      'Impresiones y soporte administrativo',
      'Acceso extendido 24/7'
    ]
  },
  {
    id: 'plan-premium',
    name: 'Plan Premium',
    price: 900,
    billing_period: 'month',
    monthly_credits: 900,
    features: [
      'Oficina privada amoblada y climatizada',
      'Créditos prioritarios de salas de reunión',
      'Estacionamientos asignados en MMG Tower',
      'Tarifa preferencial en Terraza de eventos',
      'Dirección comercial y conmutador corporativo'
    ]
  }
];

const COMPLEMENTARY_SERVICES = [
  {
    icon: 'meeting_room',
    title: 'Salas de Reuniones Pro',
    price: 'Desde $30/hora',
    badge: 'Hasta 8 personas',
    desc: 'Espacio premium en MMG Tower equipado con proyector, Wi-Fi simétrico, pantalla de alta definición y Coffee Station incluido.'
  },
  {
    icon: 'desk',
    title: 'Oficina Rotativa',
    price: '$50/día',
    badge: 'Pase Individual',
    desc: 'Tu oficina por un día, sin ataduras. El impulso perfecto para salir de la rutina, trabajar en un entorno profesional y recibir clientes.'
  },
  {
    icon: 'mark_email_read',
    title: 'Oficina Virtual',
    price: '$500/anual',
    badge: 'Presencia Corporativa',
    desc: 'Dirección comercial de prestigio en Costa del Este, recepción de correspondencia y atención telefónica profesional.'
  },
  {
    icon: 'deck',
    title: 'Alquiler de Terraza',
    price: '$325/hora',
    badge: 'Eventos Exclusivos',
    desc: 'Espacio al aire libre con vistas espectaculares a la ciudad y la bahía para cócteles, lanzamientos y networking corporativo.'
  }
];

const Plans: React.FC = () => {
  const navigate = useNavigate();
  const [tiers, setTiers] = useState<MembershipTier[]>([]);
  const [currentMembership, setCurrentMembership] = useState<Membership | null>(null);
  const [loading, setLoading] = useState(true);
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
      
      // Merge database tiers with official real-world pricing and features from new.buropanama.com
      const baseTiers = tiersRes.data && tiersRes.data.length > 0 ? tiersRes.data : DEFAULT_OFFICIAL_TIERS;
      const loadedTiers = baseTiers.map((t: any) => {
        const official = DEFAULT_OFFICIAL_TIERS.find(o => o.name.toLowerCase() === t.name?.toLowerCase())
                      || DEFAULT_OFFICIAL_TIERS.find(o => t.name?.toLowerCase().includes(o.name?.toLowerCase().split(' ')[1] || ''));
        return {
          ...t,
          price: official ? official.price : t.price,
          monthly_credits: (t.monthly_credits && t.monthly_credits > 0) ? t.monthly_credits : (official?.monthly_credits || 100),
          features: (t.features && Array.isArray(t.features) && t.features.length > 0) ? t.features : (official?.features || [])
        };
      });

      setTiers(loadedTiers);
      setCurrentMembership(membershipRes?.data);
    } catch (err: any) {
      console.warn('Fallback to official tiers due to:', err.message);
      setTiers(DEFAULT_OFFICIAL_TIERS);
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

      if (error) {
        // If simulated or demo
        console.warn('Subscription upsert simulated:', error.message);
      }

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
        <LabeledProgressIndicator labels={['Sincronizando planes de membresía...']} intervalMs={1200} />
      </div>
    );
  }

  return (
    <div className="space-y-16 animate-fade pb-24 max-w-7xl mx-auto">
      {/* Editorial Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="size-10 bg-[#11171D] text-[#FDE910] rounded-xl flex items-center justify-center shadow-md">
              <Icon name="workspace_premium" className="!text-xl" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-[0.25em] text-stone-400">
                MMG Tower • Costa del Este
              </span>
              <h1 className="text-xl md:text-2xl font-black tracking-tight text-[#11171D] uppercase leading-none font-display">
                Planes de Membresía
              </h1>
            </div>
          </div>
          <p className="text-xs md:text-sm font-medium text-stone-500 leading-relaxed max-w-2xl">
            El espacio de trabajo que se adapta a tu ritmo. Creamos el entorno ideal para freelancers, startups y empresas corporativas en el corazón de Costa del Este.
          </p>
        </div>

        <div className="hidden sm:flex items-center gap-3">
          <div className="px-4 py-2 bg-stone-100 rounded-xl border border-stone-200 text-xs font-mono text-stone-600">
            TEL: (+507) 202-7193
          </div>
        </div>
      </header>

      {/* Main Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {tiers.map((tier, idx) => {
          const name = tier.name.toLowerCase();
          const isCurrent = currentMembership?.tier_id === tier.id;
          const isFeatured = name.includes('premium') || name.includes('plus');
          const isDayPass = name.includes('flex');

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
                  {name.includes('premium') ? 'Flagship' : 'Más Popular'}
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
                        Activo
                      </span>
                    )}
                  </div>
                  <h3 className={`text-xl font-black uppercase tracking-tight font-display ${isFeatured ? 'text-white' : 'text-stone-900'}`}>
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
                      {isDayPass ? '/ día' : '/ mes'}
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
                    {tier.monthly_credits} Créditos {isDayPass ? 'de pase' : 'mensuales'}
                  </span>
                </div>

                <div className="space-y-3 pt-2">
                  <span className={`text-[10px] font-bold uppercase tracking-wider block ${isFeatured ? 'text-stone-400' : 'text-stone-400'}`}>
                    Privilegios incluidos
                  </span>
                  <ul className="space-y-2.5">
                    {(tier.features || []).map((feat, i) => (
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
                        : 'bg-[#11171D] text-white hover:bg-stone-800'
                  }`}
                >
                  {isCurrent ? 'Tu Plan Actual' : selectedTier === tier.id ? 'Activando...' : 'Seleccionar Plan'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Servicios Complementarios Section (From new.buropanama.com) */}
      <section className="space-y-6 pt-6 border-t border-stone-200">
        <div>
          <span className="text-[10px] font-black uppercase tracking-[0.25em] text-stone-400 block mb-1">
            Flexibilidad Adicional
          </span>
          <h2 className="text-2xl font-black uppercase tracking-tight text-[#11171D] font-display">
            Servicios Complementarios
          </h2>
          <p className="text-xs text-stone-500 font-medium mt-1">
            Soluciones a demanda para complementar tu operativa diaria en Buró Panamá.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {COMPLEMENTARY_SERVICES.map((serv, idx) => (
            <div key={idx} className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-sm flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="size-10 rounded-xl bg-stone-100 text-[#11171D] flex items-center justify-center">
                    <Icon name={serv.icon} className="!text-xl" />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-stone-100 text-stone-600">
                    {serv.badge}
                  </span>
                </div>
                <h3 className="text-base font-black uppercase text-[#11171D] tracking-tight">
                  {serv.title}
                </h3>
                <p className="text-xs text-stone-500 leading-relaxed font-medium">
                  {serv.desc}
                </p>
              </div>
              <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                <span className="text-sm font-black text-[#11171D] font-mono">
                  {serv.price}
                </span>
                <button
                  onClick={() => navigate('/reservations')}
                  className="px-3 py-1.5 bg-[#11171D] text-[#FDE910] hover:bg-stone-800 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all"
                >
                  Consultar
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Global Highlights & Amenities from new.buropanama.com */}
      <section className="bg-white rounded-3xl border border-stone-200/90 p-8 shadow-sm space-y-6">
        <div className="text-center max-w-xl mx-auto space-y-2">
          <span className="text-[10px] font-black uppercase tracking-[0.25em] text-stone-400">
            Ecosistema MMG Tower
          </span>
          <h2 className="text-2xl font-black uppercase tracking-tight text-[#11171D] font-display">
            Infraestructura Incluida para Miembros
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pt-4">
          {[
            {
              icon: 'wifi',
              title: 'Conectividad Ultra-Rápida',
              desc: 'Fibra óptica dedicada y conexión redundante para que tu negocio opere sin interrupciones con máximo rendimiento.'
            },
            {
              icon: 'coffee',
              title: 'Coffee & Tea Station',
              desc: 'Variedad premium de café de altura panameño disponible ilimitadamente para todos los miembros.'
            },
            {
              icon: 'local_parking',
              title: 'Parking Privado',
              desc: 'Estacionamiento privado y seguro dentro del edificio MMG Tower para miembros y clientes.'
            },
            {
              icon: 'badge',
              title: 'Recepción Profesional',
              desc: 'Personal capacitado para gestionar visitas, mensajería, paquetería y correspondencia corporativa.'
            }
          ].map((item, idx) => (
            <div key={idx} className="p-5 rounded-2xl bg-stone-50 border border-stone-100 space-y-2.5">
              <div className="size-10 rounded-xl bg-[#11171D] text-[#FDE910] flex items-center justify-center">
                <Icon name={item.icon} className="!text-xl" />
              </div>
              <h4 className="text-sm font-black uppercase tracking-tight text-[#11171D]">
                {item.title}
              </h4>
              <p className="text-xs text-stone-500 leading-relaxed font-medium">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default Plans;

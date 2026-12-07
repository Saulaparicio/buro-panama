import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Icon } from '../components/ui/Icon';

type LegalKey = 'privacy' | 'terms' | 'security' | null;

export function LandingPageAlt() {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  const [activeSpaceTab, setActiveSpaceTab] = useState<'all' | 'offices' | 'desks' | 'boardrooms'>('all');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<LegalKey>(null);

  useEffect(() => {
    if (!mobileNavOpen && !legalModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileNavOpen(false);
        setLegalModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen, legalModal]);

  const spaces = isEn
    ? [
        {
          id: 'suite-01',
          category: 'offices',
          title: 'Private Executive Suite',
          subtitle: '4 to 12 seats',
          description:
            'Turnkey offices with Scandinavian architectural finishes, diffused natural light, studio-grade acoustics, and biometric access.',
          specs: ['Herman Miller ergonomics', '48 dB acoustic isolation', 'Dedicated fiber line', 'Independent climate'],
          image: 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&q=80&w=900',
          tag: 'LIMITED AVAILABILITY',
        },
        {
          id: 'desk-01',
          category: 'desks',
          title: 'Dedicated Atelier Desk',
          subtitle: 'Permanent Individual Desk',
          description:
            'Solid oak workstation with acoustic privacy panel, integrated power/USB-C hub, and high-performance ergonomic seating.',
          specs: ['24/7 assigned desk', 'Personal locker', '10 room credits / mo', 'Business address'],
          image: 'https://images.unsplash.com/photo-1527192491265-7e15c55b1ed2?auto=format&fit=crop&q=80&w=900',
          tag: 'RESIDENT PLAN',
        },
        {
          id: 'board-01',
          category: 'boardrooms',
          title: 'Executive Boardroom',
          subtitle: 'Up to 18 Executive Seats',
          description:
            'High-hierarchy boardroom with an 85" interactive 4K display, Shure array microphones, and private hospitality service.',
          specs: ['4K AI video conferencing', 'Smart privacy glass', 'Specialty coffee & catering', 'Digital whiteboard'],
          image: 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&q=80&w=900',
          tag: 'HOURLY BOOKING',
        },
        {
          id: 'lounge-01',
          category: 'desks',
          title: 'Flex Desk & Executive Lounge',
          subtitle: 'Flexible Membership',
          description:
            'Open access to curated worktables, private phone booths, and our Panamanian Geisha specialty coffee bar.',
          specs: ['Business hours access', 'Acoustic phone booths', 'Low-latency Wi-Fi 6E', 'Curated community'],
          image: 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&q=80&w=900',
          tag: 'FULL FLEXIBILITY',
        },
      ]
    : [
        {
          id: 'suite-01',
          category: 'offices',
          title: 'Suite Ejecutiva Privada',
          subtitle: 'Capacidad de 4 a 12 personas',
          description:
            'Oficinas amobladas con acabados arquitectónicos, luz natural difusa, insonorización grado estudio y control biométrico.',
          specs: ['Mobiliario ergonómico', 'Aislamiento acústico 48 dB', 'Fibra óptica dedicada', 'Clima independiente'],
          image: 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&q=80&w=900',
          tag: 'DISPONIBILIDAD LIMITADA',
        },
        {
          id: 'desk-01',
          category: 'desks',
          title: 'Escritorio Dedicado Atelier',
          subtitle: 'Puesto Fijo Individual',
          description:
            'Mesa de trabajo de roble con panel acústico divisor, tomas integradas y silla ergonómica de alto rendimiento.',
          specs: ['Escritorio asignado 24/7', 'Casillero con clave', '10 créditos de salas/mes', 'Dirección comercial'],
          image: 'https://images.unsplash.com/photo-1527192491265-7e15c55b1ed2?auto=format&fit=crop&q=80&w=900',
          tag: 'PLAN RESIDENTE',
        },
        {
          id: 'board-01',
          category: 'boardrooms',
          title: 'Sala de Consejo Directiva',
          subtitle: 'Hasta 18 plazas ejecutivas',
          description:
            'Sala de juntas de alta jerarquía con pantalla 4K interactiva de 85", micrófonos perimetrales y hospitalidad privada.',
          specs: ['Videoconferencia 4K', 'Cristal de privacidad', 'Café de autor y catering', 'Pizarra táctil'],
          image: 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&q=80&w=900',
          tag: 'RESERVABLE POR HORA',
        },
        {
          id: 'lounge-01',
          category: 'desks',
          title: 'Puesto Flexible & Club Lounge',
          subtitle: 'Membresía Flexible',
          description:
            'Acceso a áreas de trabajo compartido, cabinas acústicas de llamada y nuestra barra de café Geisha panameño.',
          specs: ['Acceso en horario hábil', 'Cabinas acústicas privadas', 'Wi-Fi 6E de baja latencia', 'Comunidad curada'],
          image: 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&q=80&w=900',
          tag: 'FLEXIBILIDAD TOTAL',
        },
      ];

  const filteredSpaces =
    activeSpaceTab === 'all' ? spaces : spaces.filter((s) => s.category === activeSpaceTab);

  const plans = isEn
    ? [
        {
          slug: 'atelier-flex',
          name: 'Atelier Flex',
          tier: 'FLEXIBLE',
          price: '$180',
          period: '/ mo',
          description: 'For founders and independent leaders seeking versatility without compromising aesthetics.',
          features: [
            'Access to Flex Desks & Executive Lounge',
            'Redundant 10 Gbps symmetrical Wi-Fi 6E',
            'Private acoustic booths for calls',
            'Complimentary Geisha specialty coffee',
          ],
          cta: 'Choose Flex',
          highlighted: false,
        },
        {
          slug: 'resident-studio',
          name: 'Resident Studio',
          tier: 'RECOMMENDED',
          price: '$320',
          period: '/ mo',
          description: 'Your permanent desk with personal locker and monthly credits for executive boardrooms.',
          features: [
            '24/7 dedicated desk with locker',
            '15 monthly credits for boardrooms',
            'Business address & mail handling',
            'Up to 4 registered daily guests',
          ],
          cta: 'Reserve Dedicated Desk',
          highlighted: true,
        },
        {
          slug: 'corporate-suite',
          name: 'Corporate Suite',
          tier: 'PRIVATE',
          price: '$650',
          period: '/ seat / mo',
          description: 'Fully soundproofed private office suite for teams requiring complete corporate privacy.',
          features: [
            'Private suites for 4 to 20 people',
            'Independent 24/7 biometric access',
            'Unlimited boardroom credits',
            'Dedicated executive reception & IT',
          ],
          cta: 'Contact Concierge',
          highlighted: false,
        },
      ]
    : [
        {
          slug: 'atelier-flex',
          name: 'Atelier Flex',
          tier: 'FLEXIBLE',
          price: '$180',
          period: '/ mes',
          description: 'Para fundadores y consultores que requieren versatilidad sin comprometer la estética.',
          features: [
            'Acceso a Puestos Flexibles y Club Lounge',
            'Wi-Fi 6E simétrico de 10 Gbps redundante',
            'Cabinas acústicas privadas para llamadas',
            'Café Geisha de especialidad incluido',
          ],
          cta: 'Elegir Flex',
          highlighted: false,
        },
        {
          slug: 'resident-studio',
          name: 'Resident Studio',
          tier: 'RECOMENDADO',
          price: '$320',
          period: '/ mes',
          description: 'Tu puesto permanente con casillero propio y créditos mensuales para salas de juntas.',
          features: [
            'Escritorio fijo reservado 24/7 con llave',
            '15 créditos mensuales para salas de juntas',
            'Dirección comercial y gestión postal',
            'Hasta 4 invitados registrados por día',
          ],
          cta: 'Reservar Puesto Fijo',
          highlighted: true,
        },
        {
          slug: 'corporate-suite',
          name: 'Corporate Suite',
          tier: 'PRIVADO',
          price: '$650',
          period: '/ puesto / mes',
          description: 'Oficina privada insonorizada para equipos que buscan privacidad corporativa total.',
          features: [
            'Módulos cerrados de 4 hasta 20 personas',
            'Acceso biométrico 24/7 independiente',
            'Créditos ilimitados en salas de juntas',
            'Recepción ejecutiva y soporte IT dedicado',
          ],
          cta: 'Contactar Conserjería',
          highlighted: false,
        },
      ];

  const pillars = [
    {
      title: t('landing_pillar_1_title'),
      desc: t('landing_pillar_1_desc'),
      icon: 'noise_control_on',
    },
    {
      title: t('landing_pillar_2_title'),
      desc: t('landing_pillar_2_desc'),
      icon: 'coffee',
    },
    {
      title: t('landing_pillar_3_title'),
      desc: t('landing_pillar_3_desc'),
      icon: 'wifi',
    },
  ];

  const legalContent: Record<Exclude<LegalKey, null>, { title: string; body: string }> = {
    privacy: {
      title: t('landing_legal_privacy'),
      body: isEn
        ? 'BURÓ Panamá protects member personal data under Panamanian Law 81 on Personal Data Protection. Information collected during registration is used strictly for workspace access, billing, and guest security.'
        : 'BURÓ Panamá protege los datos personales de sus socios conforme a la Ley 81 de Protección de Datos Personales de la República de Panamá. La información se utiliza exclusivamente para control de acceso, facturación y registro seguro de invitados.',
    },
    terms: {
      title: t('landing_legal_terms'),
      body: isEn
        ? 'Memberships operate on monthly cycles with transparent cancellation terms. Room bookings follow workspace etiquette, advance notice policies, and fair-use credit guidelines.'
        : 'Las membresías operan en ciclos mensuales claros y sin penalidades ocultas. Las reservas de salas se rigen por las políticas de cancelación anticipada y uso responsable de créditos de sede.',
    },
    security: {
      title: t('landing_legal_security'),
      body: isEn
        ? 'Our facilities feature 24/7 building security at Torre de las Américas, digital QR guest verification, isolated enterprise Wi-Fi VLANs, and encrypted Supabase authentication.'
        : 'Nuestras instalaciones cuentan con seguridad 24/7 en Torre de las Américas, verificación digital QR para invitados, redes Wi-Fi segmentadas y autenticación cifrada en Supabase.',
    },
  };

  const toggleLanguage = () => {
    i18n.changeLanguage(isEn ? 'es' : 'en');
  };

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#11171D] selection:bg-[#FDE910] selection:text-[#11171D] font-sans antialiased overflow-x-hidden">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-50 bg-[#FBFBFA]/95 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 group shrink-0">
            <div className="size-10 bg-[#11171D] text-[#FDE910] rounded-xl flex items-center justify-center font-black text-lg font-display shadow-sm">
              B
            </div>
            <div className="flex flex-col">
              <span className="text-lg font-black uppercase tracking-[-0.04em] leading-none text-[#11171D] font-display">
                BURÓ <span className="font-light text-stone-500">PANAMÁ</span>
              </span>
              <span className="text-[11px] font-bold tracking-[0.18em] text-stone-600 uppercase mt-0.5 hidden sm:block">
                Workspace &amp; Atelier
              </span>
            </div>
          </Link>

          <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-7">
            <a href="#espacios" className="text-xs font-bold uppercase tracking-wider text-stone-600 hover:text-[#11171D] transition-colors">
              {t('landing_nav_spaces')}
            </a>
            <a href="#planes" className="text-xs font-bold uppercase tracking-wider text-stone-600 hover:text-[#11171D] transition-colors">
              {t('landing_nav_plans')}
            </a>
            <a href="#experiencia" className="text-xs font-bold uppercase tracking-wider text-stone-600 hover:text-[#11171D] transition-colors">
              {t('landing_nav_experience')}
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label={isEn ? 'Cambiar a Español' : 'Switch to English'}
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl text-xs font-bold text-stone-700 hover:text-[#11171D] hover:bg-stone-100 transition-colors border-none bg-transparent cursor-pointer uppercase tracking-wider"
            >
              {isEn ? 'ES' : 'EN'}
            </button>

            <Link
              to="/login"
              className="min-h-[44px] px-3 sm:px-4 rounded-xl text-xs font-bold text-[#11171D] hover:bg-stone-100 inline-flex items-center transition-colors whitespace-nowrap"
            >
              {t('landing_member_access')}
            </Link>

            <Link
              to="/registro?intent=tour"
              className="hidden sm:inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-[#11171D] hover:bg-stone-800 text-[#FDE910] text-xs font-black uppercase tracking-wider transition-colors shadow-sm"
            >
              {t('landing_book_tour')}
            </Link>

            <button
              type="button"
              aria-label={mobileNavOpen ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              className="md:hidden size-11 rounded-xl bg-stone-100 hover:bg-stone-200 text-[#11171D] flex items-center justify-center border-none cursor-pointer"
            >
              <Icon name={mobileNavOpen ? 'close' : 'menu'} size={20} />
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menú móvil"
            className="md:hidden border-t border-stone-200 bg-white px-5 py-5 space-y-3 shadow-lg animate-fade"
          >
            <a
              href="#espacios"
              onClick={() => setMobileNavOpen(false)}
              className="block min-h-[44px] py-2.5 text-sm font-bold text-[#11171D]"
            >
              {t('landing_nav_spaces')}
            </a>
            <a
              href="#planes"
              onClick={() => setMobileNavOpen(false)}
              className="block min-h-[44px] py-2.5 text-sm font-bold text-[#11171D]"
            >
              {t('landing_nav_plans')}
            </a>
            <a
              href="#experiencia"
              onClick={() => setMobileNavOpen(false)}
              className="block min-h-[44px] py-2.5 text-sm font-bold text-[#11171D]"
            >
              {t('landing_nav_experience')}
            </a>
            <div className="pt-3 border-t border-stone-200 flex flex-col gap-2.5">
              <Link
                to="/registro?intent=tour"
                onClick={() => setMobileNavOpen(false)}
                className="min-h-[44px] rounded-xl bg-[#11171D] text-[#FDE910] text-xs font-black uppercase tracking-wider flex items-center justify-center"
              >
                {t('landing_book_tour')}
              </Link>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 lg:pt-24 pb-16 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-stone-100 border border-stone-200 text-xs font-bold text-stone-700">
                <span className="size-2 rounded-full bg-[#11171D]" aria-hidden="true" />
                <span>{t('landing_badge_city')}</span>
              </div>

              <h1 className="text-4xl sm:text-6xl font-black uppercase tracking-tight text-[#11171D] font-display leading-[0.98]">
                {t('landing_hero_title_1')}{' '}
                <span className="relative inline-block">
                  {t('landing_hero_title_2')}
                  <span className="absolute -bottom-1 left-0 w-full h-3 bg-[#FDE910] -z-10" aria-hidden="true" />
                </span>{' '}
                {t('landing_hero_title_3')}
              </h1>

              <p className="text-base sm:text-lg text-stone-600 leading-relaxed max-w-xl">
                {t('landing_hero_subtitle')}
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Link
                  to="/registro?intent=membership"
                  className="min-h-[48px] px-7 rounded-xl bg-[#11171D] hover:bg-stone-800 text-[#FDE910] text-xs font-black uppercase tracking-widest inline-flex items-center justify-center gap-2 shadow-md transition-colors"
                >
                  <span>{t('landing_cta_primary')}</span>
                  <Icon name="arrow_forward" size={16} />
                </Link>
                <a
                  href="#espacios"
                  className="min-h-[48px] px-7 rounded-xl bg-white hover:bg-stone-100 text-[#11171D] border border-stone-300 text-xs font-bold uppercase tracking-widest inline-flex items-center justify-center transition-colors"
                >
                  {t('landing_cta_secondary')}
                </a>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-stone-200">
                {[
                  { val: '10 Gbps', label: t('landing_stat_fiber') },
                  { val: '48 dB', label: t('landing_stat_acoustics') },
                  { val: '24/7', label: t('landing_stat_access') },
                  { val: 'Geisha', label: t('landing_stat_coffee') },
                ].map((stat) => (
                  <div key={stat.val}>
                    <p className="text-lg font-black text-[#11171D] font-display tabular-nums">{stat.val}</p>
                    <p className="text-xs text-stone-600 font-medium">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative rounded-2xl overflow-hidden border border-stone-200 shadow-xl bg-[#11171D] aspect-[4/3]">
                <img
                  src="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=1200"
                  alt="Espacio ejecutivo arquitectónico de BURÓ Panamá"
                  width={1200}
                  height={900}
                  fetchPriority="high"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-4 left-4 right-4 sm:right-auto bg-[#11171D]/90 text-white px-4 py-3 rounded-xl border border-white/10 backdrop-blur-sm">
                  <p className="text-xs font-bold text-[#FDE910] uppercase tracking-wider">
                    {t('landing_live_status')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pillars Section */}
        <section id="experiencia" className="bg-white border-y border-stone-200/80 py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {pillars.map((pillar) => (
              <div
                key={pillar.title}
                className="p-6 sm:p-8 rounded-2xl bg-[#FBFBFA] border border-stone-200/80 space-y-4"
              >
                <div className="size-11 rounded-xl bg-[#11171D] text-[#FDE910] flex items-center justify-center">
                  <Icon name={pillar.icon} size={20} />
                </div>
                <h2 className="text-lg font-black text-[#11171D] font-display">{pillar.title}</h2>
                <p className="text-sm text-stone-600 leading-relaxed">{pillar.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Spaces Section */}
        <section id="espacios" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <h2 className="text-3xl sm:text-4xl font-black text-[#11171D] font-display uppercase tracking-tight">
                {t('landing_spaces_title')}
              </h2>
              <p className="text-sm sm:text-base text-stone-600">{t('landing_spaces_subtitle')}</p>
            </div>

            <div
              role="tablist"
              aria-label={t('landing_nav_spaces')}
              className="flex flex-wrap gap-2"
            >
              {(
                [
                  { id: 'all', label: t('landing_filter_all') },
                  { id: 'offices', label: t('landing_filter_offices') },
                  { id: 'boardrooms', label: t('landing_filter_meetings') },
                  { id: 'desks', label: t('landing_filter_flex') },
                ] as const
              ).map((tab) => {
                const selected = activeSpaceTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveSpaceTab(tab.id)}
                    className={`min-h-[44px] px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors border cursor-pointer ${
                      selected
                        ? 'bg-[#11171D] text-[#FDE910] border-[#11171D]'
                        : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredSpaces.map((space) => (
              <article
                key={space.id}
                className="bg-white rounded-2xl border border-stone-200/80 overflow-hidden shadow-sm flex flex-col"
              >
                <div className="relative aspect-[16/10] bg-stone-200 overflow-hidden">
                  <img
                    src={space.image}
                    alt={space.title}
                    width={900}
                    height={560}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-[#11171D]/90 text-[#FDE910] text-[11px] font-bold uppercase tracking-wider">
                    {space.tag}
                  </span>
                </div>

                <div className="p-5 sm:p-7 flex-1 flex flex-col justify-between gap-6">
                  <div className="space-y-3">
                    <div>
                      <h3 className="text-xl font-black text-[#11171D] font-display">{space.title}</h3>
                      <p className="text-xs font-bold text-stone-600 uppercase tracking-wider mt-0.5">
                        {space.subtitle}
                      </p>
                    </div>
                    <p className="text-sm text-stone-600 leading-relaxed">{space.description}</p>
                    <ul className="grid grid-cols-2 gap-2 pt-2">
                      {space.specs.map((spec) => (
                        <li key={spec} className="text-xs text-stone-700 font-medium flex items-center gap-1.5">
                          <Icon name="check" size={14} className="text-[#11171D] shrink-0" />
                          <span>{spec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to={`/registro?space=${encodeURIComponent(space.id)}`}
                    className="min-h-[44px] w-full rounded-xl bg-[#11171D] hover:bg-stone-800 text-[#FDE910] text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>{t('landing_space_cta')}</span>
                    <Icon name="arrow_forward" size={16} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Pricing / Memberships Section */}
        <section id="planes" className="bg-white border-y border-stone-200/80 py-16 sm:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="space-y-2 max-w-xl">
              <h2 className="text-3xl sm:text-4xl font-black text-[#11171D] font-display uppercase tracking-tight">
                {t('landing_plans_title')}
              </h2>
              <p className="text-sm sm:text-base text-stone-600">{t('landing_plans_subtitle')}</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {plans.map((plan) => (
                <div
                  key={plan.slug}
                  className={`rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-8 border ${
                    plan.highlighted
                      ? 'bg-[#11171D] text-white border-[#11171D] shadow-xl'
                      : 'bg-[#FBFBFA] text-[#11171D] border-stone-200/90'
                  }`}
                >
                  <div className="space-y-5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xl font-black font-display">{plan.name}</h3>
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                          plan.highlighted
                            ? 'bg-[#FDE910] text-[#11171D]'
                            : 'bg-stone-200 text-stone-800'
                        }`}
                      >
                        {plan.tier}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-1.5">
                      <span className="text-4xl font-black font-display tabular-nums">{plan.price}</span>
                      <span className={`text-xs font-bold ${plan.highlighted ? 'text-white/75' : 'text-stone-600'}`}>
                        {plan.period}
                      </span>
                    </div>

                    <p className={`text-sm leading-relaxed ${plan.highlighted ? 'text-white/80' : 'text-stone-600'}`}>
                      {plan.description}
                    </p>

                    <ul className="space-y-2.5 pt-2">
                      {plan.features.map((feat) => (
                        <li
                          key={feat}
                          className={`text-xs font-medium flex items-start gap-2 ${
                            plan.highlighted ? 'text-white/90' : 'text-stone-700'
                          }`}
                        >
                          <Icon
                            name="check_circle"
                            size={16}
                            className={`shrink-0 mt-0.5 ${plan.highlighted ? 'text-[#FDE910]' : 'text-[#11171D]'}`}
                          />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to={`/registro?plan=${encodeURIComponent(plan.slug)}`}
                    className={`min-h-[48px] w-full rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-colors ${
                      plan.highlighted
                        ? 'bg-[#FDE910] hover:bg-yellow-300 text-[#11171D]'
                        : 'bg-[#11171D] hover:bg-stone-800 text-[#FDE910]'
                    }`}
                  >
                    <span>{plan.cta}</span>
                    <Icon name="arrow_forward" size={16} />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Private Tour CTA */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="bg-[#11171D] text-white rounded-2xl p-6 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8 shadow-xl">
            <div className="space-y-3 max-w-2xl">
              <h2 className="text-2xl sm:text-4xl font-black font-display uppercase tracking-tight">
                {t('landing_tour_title')}
              </h2>
              <p className="text-sm sm:text-base text-white/80 leading-relaxed">
                {t('landing_tour_desc')}
              </p>
            </div>
            <Link
              to="/registro?intent=tour"
              className="min-h-[48px] px-7 rounded-xl bg-[#FDE910] hover:bg-yellow-300 text-[#11171D] text-xs font-black uppercase tracking-widest inline-flex items-center justify-center gap-2 shrink-0 transition-colors"
            >
              <span>{t('landing_tour_cta')}</span>
              <Icon name="arrow_forward" size={16} />
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-[#11171D] text-white border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="size-9 bg-[#FDE910] text-[#11171D] rounded-xl flex items-center justify-center font-black font-display">
                  B
                </div>
                <span className="text-lg font-black uppercase tracking-tight font-display">BURÓ PANAMÁ</span>
              </div>
              <p className="text-xs text-white/75 leading-relaxed">{t('landing_footer_tagline')}</p>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-black uppercase tracking-widest text-[#FDE910]">
                {t('landing_footer_location')}
              </h3>
              <p className="text-xs text-white/80 leading-relaxed">{t('landing_footer_address')}</p>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-black uppercase tracking-widest text-[#FDE910]">
                {t('landing_footer_contact')}
              </h3>
              <p className="text-xs text-white/80 font-mono">(+507) 202-7193</p>
              <p className="text-xs text-white/80">concierge@buropanama.com</p>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-black uppercase tracking-widest text-[#FDE910]">
                {t('landing_footer_hours')}
              </h3>
              <p className="text-xs text-white/80 leading-relaxed">{t('landing_footer_hours_val')}</p>
            </div>
          </div>

          <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/75">
            <p>© {new Date().getFullYear()} BURÓ Panamá Workspace.</p>
            <div className="flex items-center gap-5">
              {(['privacy', 'terms', 'security'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLegalModal(key)}
                  className="min-h-[40px] px-2 text-xs font-semibold text-white/80 hover:text-[#FDE910] bg-transparent border-none cursor-pointer transition-colors"
                >
                  {t(`landing_legal_${key}`)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </footer>

      {/* Legal Policy Modal */}
      {legalModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 animate-fade"
        >
          <div className="absolute inset-0 bg-[#11171D]/60 backdrop-blur-sm" onClick={() => setLegalModal(null)} />
          <div className="relative w-full max-w-md bg-white rounded-2xl border border-stone-200 shadow-2xl p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id="legal-modal-title" className="text-lg font-black text-[#11171D] font-display">
                {legalContent[legalModal].title}
              </h2>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setLegalModal(null)}
                className="size-11 rounded-xl hover:bg-stone-100 text-stone-600 flex items-center justify-center border-none bg-transparent cursor-pointer"
              >
                <Icon name="close" size={18} />
              </button>
            </div>
            <p className="text-sm text-stone-600 leading-relaxed">{legalContent[legalModal].body}</p>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="min-h-[44px] px-5 rounded-xl bg-[#11171D] hover:bg-stone-800 text-[#FDE910] text-xs font-black uppercase tracking-wider border-none cursor-pointer"
              >
                {isEn ? 'Close' : 'Entendido'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default LandingPageAlt;

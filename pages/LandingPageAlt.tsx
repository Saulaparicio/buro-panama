import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Icon } from '../components/ui/Icon';

export function LandingPageAlt() {
  const { t, i18n } = useTranslation();
  const [activeSpaceTab, setActiveSpaceTab] = useState<'all' | 'offices' | 'desks' | 'boardrooms'>('all');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const spaces = [
    {
      id: 'suite-01',
      category: 'offices',
      title: 'Private Executive Suite',
      subtitle: 'Capacidad 4 a 12 personas',
      description: 'Oficinas amobladas con diseño escandinavo, luz natural difusa, insonorización grado estudio y control de acceso biométrico.',
      specs: ['Mobiliario Herman Miller', 'Aislamiento acústico 48dB', 'Línea de fibra óptica directa', 'Clima independiente'],
      image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=1200',
      tag: 'DISPONIBILIDAD LIMITADA'
    },
    {
      id: 'desk-01',
      category: 'desks',
      title: 'Dedicated Atelier Desk',
      subtitle: 'Puesto Fijo Individual',
      description: 'Mesa de trabajo de roble macizo con panel acústico divisor, tomas integradas universales y silla ergonómica de alto rendimiento.',
      specs: ['Escritorio asignado 24/7', 'Casillero con clave', '10 Créditos de salas/mes', 'Dirección comercial'],
      image: 'https://images.unsplash.com/photo-1527192491265-7e15c55b1ed2?auto=format&fit=crop&q=80&w=1200',
      tag: 'PLAN RESIDENTE'
    },
    {
      id: 'board-01',
      category: 'boardrooms',
      title: 'The Master Boardroom',
      subtitle: 'Hasta 18 Plazas Ejecutivas',
      description: 'Sala de consejo de alta jerarquía con pantalla 4K interactiva de 85", micrófonos perimetrales Shure y servicio de hospitalidad privada.',
      specs: ['Videoconferencia 4K AI', 'Muro de cristal inteligente', 'Catering y café de autor', 'Pizarra táctil'],
      image: 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&q=80&w=1200',
      tag: 'RESERVABLE POR HORA'
    },
    {
      id: 'lounge-01',
      category: 'desks',
      title: 'Hot Desk & Club Lounge',
      subtitle: 'Membresía Nómada Flexible',
      description: 'Acceso ilimitado a áreas de trabajo compartido, booths de llamada individual y nuestra barra de café de especialidad geisha.',
      specs: ['Acceso en horario hábil', 'Booths Framery acústicos', 'WiFi 6 de ultra-baja latencia', 'Comunidad curada'],
      image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=1200',
      tag: 'FLEXIBILIDAD TOTAL'
    }
  ];

  const filteredSpaces = activeSpaceTab === 'all' 
    ? spaces 
    : spaces.filter(s => s.category === activeSpaceTab);

  const plans = [
    {
      name: "Atelier Flex",
      tier: "NOMAD",
      price: "$180",
      period: "/ mes",
      description: "Para fundadores, consultores y líderes independientes que requieren versatilidad sin comprometer la estética.",
      features: [
        "Acceso a Hot Desks y Club Lounge",
        "WiFi 6 simétrico de 10 Gbps redundante",
        "Cabinas acústicas privadas para llamadas",
        "Café de especialidad y té de cortesía",
        "Eventos privados de networking mensual"
      ],
      cta: "Elegir Flex",
      highlighted: false
    },
    {
      name: "Resident Studio",
      tier: "MOST POPULAR",
      price: "$320",
      period: "/ mes",
      description: "Tu puesto permanente de concentración con casillero propio y créditos integrados para salas de reuniones ejecutivas.",
      features: [
        "Escritorio fijo reservado con llave 24/7",
        "15 Créditos mensuales para salas de juntas",
        "Domiciliación comercial y gestión postal",
        "Monitor 4K en escritorio bajo solicitud",
        "Descuento preferencial en reservas de eventos",
        "Invitados permitidos (hasta 4 diarios)"
      ],
      cta: "Reservar Puesto Fijo",
      highlighted: true
    },
    {
      name: "Corporate Suite",
      tier: "PRIVATE",
      price: "$650",
      period: "/ puesto / mes",
      description: "Oficina privada completamente insonorizada para equipos exigentes que buscan privacidad corporativa total.",
      features: [
        "Módulos cerrados de 4 hasta 20 personas",
        "Acceso biométrico 24/7 independiente",
        "Créditos ilimitados en salas de conferencias",
        "Placa corporativa en el directorio principal",
        "Servicio de recepción ejecutiva personalizada",
        "Limpieza y soporte de IT dedicado"
      ],
      cta: "Contactar Concierge",
      highlighted: false
    }
  ];

  const pillars = [
    {
      number: "01",
      title: "Arquitectura Acústica",
      desc: "Espacios calibrados a 48dB de atenuación para eliminar la fatiga sensorial y fomentar el trabajo profundo."
    },
    {
      number: "02",
      title: "Conectividad Grado Banca",
      desc: "Fibra óptica dual con failover automático, firewall perimetral y cobertura Wi-Fi 6 en cada metro cuadrado."
    },
    {
      number: "03",
      title: "Hospitalidad Ejecutiva",
      desc: "Conserjería dedicada, café de altura panameño de origen único y gestión integral de tus visitas y correspondencia."
    },
    {
      number: "04",
      title: "Ecosistema Curado",
      desc: "Una comunidad de líderes en arquitectura, tecnología, banca y derecho en un entorno de respeto y colaboración."
    }
  ];

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#11171D] selection:bg-[#FDE910] selection:text-[#11171D] font-sans antialiased overflow-x-hidden">
      
      {/* Editorial Top Navigation */}
      <header className="fixed top-0 left-0 w-full h-16 sm:h-20 z-[100] px-4 sm:px-6 md:px-14 flex items-center justify-between border-b border-[#11171D]/10 bg-[#FBFBFA]/95 backdrop-blur-2xl transition-all duration-300">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/" className="flex items-center gap-2.5 sm:gap-3.5 group min-w-0">
            <div className="size-9 sm:size-10 shrink-0 bg-[#11171D] text-[#FDE910] flex items-center justify-center font-black tracking-tighter rounded-xl group-hover:rotate-6 transition-all duration-500 shadow-md">
              B
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-base sm:text-xl font-black uppercase tracking-[-0.05em] leading-none text-[#11171D] whitespace-nowrap">
                BURÓ <span className="font-light opacity-50">PANAMÁ</span>
              </span>
              <span className="text-[8px] sm:text-[9px] font-bold tracking-[0.2em] sm:tracking-[0.25em] text-[#11171D]/60 uppercase mt-0.5 truncate">
                Workspace & Atelier
              </span>
            </div>
          </Link>
        </div>

        {/* Center Desktop Links */}
        <nav className="hidden lg:flex items-center gap-8 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#11171D]/70">
          <a href="#espacios" className="hover:text-[#11171D] transition-colors">Espacios</a>
          <a href="#filosofia" className="hover:text-[#11171D] transition-colors">Filosofía</a>
          <a href="#membresias" className="hover:text-[#11171D] transition-colors">Membresías</a>
          <a href="#contacto" className="hover:text-[#11171D] transition-colors">Ubicación</a>
        </nav>

        {/* Right CTA Cluster */}
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <button 
            onClick={() => i18n.changeLanguage(i18n.language === 'es' ? 'en' : 'es')}
            className="hidden sm:inline-block text-[10px] font-black uppercase tracking-widest text-[#11171D]/60 hover:text-[#11171D] transition-colors border-none bg-transparent cursor-pointer px-2"
          >
            {i18n.language === 'es' ? 'EN' : 'ES'}
          </button>
          
          <Link 
            to="/login" 
            className="hidden sm:inline-flex px-4 md:px-5 py-2.5 text-[11px] font-black uppercase tracking-widest text-[#11171D] hover:bg-[#11171D]/5 rounded-xl transition-all whitespace-nowrap"
          >
            Acceso Socios
          </Link>

          <Link 
            to="/registro" 
            className="px-4 sm:px-6 py-2 sm:py-2.5 bg-[#11171D] hover:bg-black text-[#FDE910] text-[10px] sm:text-[11px] font-black uppercase tracking-widest rounded-xl shadow-lg hover:shadow-xl transition-all active:scale-95 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap"
          >
            <span>Unirme</span>
            <Icon name="arrow_forward" className="!text-xs sm:!text-sm" />
          </Link>

          {/* Mobile Hamburger Menu Button */}
          <button
            type="button"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            aria-label={mobileNavOpen ? 'Cerrar menú' : 'Abrir menú'}
            className="lg:hidden size-9 sm:size-10 grid place-items-center rounded-xl border border-[#11171D]/15 bg-white text-[#11171D] cursor-pointer transition-colors hover:bg-[#11171D]/5"
          >
            <Icon name={mobileNavOpen ? 'close' : 'menu'} className="!text-lg" />
          </button>
        </div>
      </header>

      {/* Mobile Dropdown Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-x-0 top-16 sm:top-20 z-[95] lg:hidden bg-[#FBFBFA] border-b border-[#11171D]/15 shadow-2xl px-6 py-6 space-y-5 animate-fade">
          <nav className="flex flex-col gap-4 text-xs font-black uppercase tracking-[0.2em] text-[#11171D]">
            <a href="#espacios" onClick={() => setMobileNavOpen(false)} className="py-1.5 border-b border-[#11171D]/10">Espacios</a>
            <a href="#filosofia" onClick={() => setMobileNavOpen(false)} className="py-1.5 border-b border-[#11171D]/10">Filosofía</a>
            <a href="#membresias" onClick={() => setMobileNavOpen(false)} className="py-1.5 border-b border-[#11171D]/10">Membresías</a>
            <a href="#contacto" onClick={() => setMobileNavOpen(false)} className="py-1.5 border-b border-[#11171D]/10">Ubicación</a>
          </nav>
          <div className="flex items-center justify-between gap-3 pt-1">
            <Link
              to="/login"
              onClick={() => setMobileNavOpen(false)}
              className="flex-1 py-3 bg-white border border-[#11171D]/20 text-[#11171D] rounded-xl text-[11px] font-black uppercase tracking-widest text-center"
            >
              Acceso Socios
            </Link>
            <button
              type="button"
              onClick={() => {
                i18n.changeLanguage(i18n.language === 'es' ? 'en' : 'es');
                setMobileNavOpen(false);
              }}
              className="px-4 py-3 bg-[#11171D]/5 text-[#11171D] rounded-xl text-[11px] font-black uppercase tracking-widest border-none cursor-pointer"
            >
              {i18n.language === 'es' ? 'EN' : 'ES'}
            </button>
          </div>
        </div>
      )}

      {/* Main Architectural Hero */}
      <section className="relative pt-36 pb-20 md:pt-44 md:pb-28 px-6 md:px-14 max-w-[1600px] mx-auto border-b border-[#11171D]/10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          
          {/* Left Text Column */}
          <div className="lg:col-span-7 space-y-8">
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-[#11171D]/5 border border-[#11171D]/10">
              <span className="size-2 rounded-full bg-[#FDE910] animate-pulse" />
              <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#11171D]/80">
                Torre de las Américas • Ciudad de Panamá
              </span>
            </div>

            <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-[5.2rem] font-black uppercase tracking-[-0.04em] leading-[0.92] text-[#11171D]">
              Espacios de autor <br />
              <span className="font-light italic text-[#11171D]/60">para mentes</span> <br />
              <span className="relative inline-block">
                rigurosas.
                <span className="absolute -bottom-2 left-0 w-full h-3 bg-[#FDE910] -z-10 opacity-70" />
              </span>
            </h1>

            <p className="max-w-xl text-base md:text-lg text-[#11171D]/70 font-medium leading-relaxed">
              Un santuario arquitectónico de trabajo concebido en el epicentro financiero de Panamá. Donde el silencio acústico, el mobiliario ergonómico de precisión y la hospitalidad convergen para potenciar tu mayor estándar profesional.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-4">
              <Link 
                to="/registro" 
                className="px-8 py-4 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-[11px] font-black uppercase tracking-[0.2em] shadow-xl hover:shadow-2xl transition-all text-center flex items-center justify-center gap-3 group"
              >
                <span>Solicitar Membresía</span>
                <Icon name="arrow_outward" className="!text-sm group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </Link>
              <a 
                href="#espacios" 
                className="px-8 py-4 bg-white hover:bg-[#F3F3F1] border border-[#11171D]/15 text-[#11171D] rounded-xl text-[11px] font-black uppercase tracking-[0.2em] transition-all text-center"
              >
                Explorar Espacios
              </a>
            </div>

            {/* Live Metrics Grid */}
            <div className="pt-8 border-t border-[#11171D]/10 grid grid-cols-2 sm:grid-cols-4 gap-6">
              <div>
                <p className="text-3xl font-black text-[#11171D] tracking-tight">1,850 <span className="text-sm font-bold text-[#11171D]/40">m²</span></p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#11171D]/50 mt-1">Superficie Curada</p>
              </div>
              <div>
                <p className="text-3xl font-black text-[#11171D] tracking-tight">48 <span className="text-sm font-bold text-[#11171D]/40">dB</span></p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#11171D]/50 mt-1">Aislamiento Acústico</p>
              </div>
              <div>
                <p className="text-3xl font-black text-[#11171D] tracking-tight">10 <span className="text-sm font-bold text-[#11171D]/40">Gbps</span></p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#11171D]/50 mt-1">Fibra Redundante</p>
              </div>
              <div>
                <p className="text-3xl font-black text-[#11171D] tracking-tight">24/7</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#11171D]/50 mt-1">Acceso Biométrico</p>
              </div>
            </div>
          </div>

          {/* Right Visual Image Card */}
          <div className="lg:col-span-5 relative">
            <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-[#11171D]/10 aspect-[4/5] bg-slate-900 group">
              <img 
                src="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=1400" 
                alt="BURÓ Panamá Arquitectura Interior" 
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-1000 brightness-95"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#11171D]/90 via-[#11171D]/20 to-transparent" />
              
              {/* Overlaid Badges */}
              <div className="absolute top-6 right-6">
                <span className="px-3.5 py-1.5 rounded-full bg-[#11171D]/80 backdrop-blur-md text-[#FDE910] text-[9px] font-black uppercase tracking-widest border border-white/10">
                  Edición 2026
                </span>
              </div>

              <div className="absolute bottom-8 left-8 right-8 text-white space-y-2">
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#FDE910]">Atelier Corporativo</p>
                <h3 className="text-2xl font-black uppercase tracking-tight text-white">Diseño para el enfoque absoluto</h3>
                <p className="text-xs text-white/70 line-clamp-2">Luz natural calculada para evitar deslumbramiento sobre pantallas de alta definición y mobiliario certificado BIFMA.</p>
              </div>
            </div>

            {/* Architectural Floating Pill */}
            <div className="absolute -bottom-6 -left-6 bg-white p-5 rounded-2xl shadow-2xl border border-[#11171D]/10 hidden sm:flex items-center gap-4">
              <div className="size-12 bg-[#FDE910] text-[#11171D] rounded-xl flex items-center justify-center font-black">
                <Icon name="verified_user" className="!text-2xl" />
              </div>
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest text-[#11171D]/50">Estatus Operativo</p>
                <p className="text-sm font-black uppercase tracking-tight text-[#11171D]">Salas & Desks Disponibles</p>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* Philosophy Pillars Section */}
      <section id="filosofia" className="py-24 px-6 md:px-14 max-w-[1600px] mx-auto border-b border-[#11171D]/10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {pillars.map((p, idx) => (
            <div key={idx} className="p-8 bg-white rounded-2xl border border-[#11171D]/10 hover:border-[#11171D] transition-all duration-300 space-y-4 group">
              <span className="text-xs font-black text-[#FDE910] bg-[#11171D] px-2.5 py-1 rounded-md tracking-wider">
                {p.number}
              </span>
              <h3 className="text-xl font-black uppercase tracking-tight text-[#11171D] group-hover:text-black transition-colors">
                {p.title}
              </h3>
              <p className="text-sm text-[#11171D]/60 leading-relaxed font-medium">
                {p.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Spaces Showcase Section */}
      <section id="espacios" className="py-28 px-6 md:px-14 max-w-[1600px] mx-auto border-b border-[#11171D]/10">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-6">
          <div className="space-y-3">
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-[#11171D]/40">
              Curaduría de Entornos
            </span>
            <h2 className="text-4xl md:text-5xl font-black uppercase tracking-tight text-[#11171D]">
              Espacios diseñados al milímetro.
            </h2>
          </div>

          {/* Filter Tabs */}
          <div className="flex flex-wrap gap-2 p-1.5 bg-[#11171D]/5 rounded-xl border border-[#11171D]/10">
            {[
              { id: 'all', label: 'Todos' },
              { id: 'offices', label: 'Suites Privadas' },
              { id: 'desks', label: 'Ateliers & Desks' },
              { id: 'boardrooms', label: 'Salas de Juntas' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveSpaceTab(tab.id as any)}
                className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer border-none ${
                  activeSpaceTab === tab.id
                    ? 'bg-[#11171D] text-[#FDE910] shadow-sm'
                    : 'bg-transparent text-[#11171D]/60 hover:text-[#11171D]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Spaces Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
          {filteredSpaces.map((space) => (
            <div 
              key={space.id} 
              className="group bg-white rounded-3xl border border-[#11171D]/10 overflow-hidden hover:shadow-2xl hover:border-[#11171D]/30 transition-all duration-500 flex flex-col justify-between"
            >
              <div>
                <div className="relative aspect-[16/10] overflow-hidden bg-slate-900">
                  <img 
                    src={space.image} 
                    alt={space.title} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 brightness-95"
                  />
                  <div className="absolute top-5 left-5">
                    <span className="px-3 py-1.5 bg-[#11171D] text-[#FDE910] text-[9px] font-black uppercase tracking-widest rounded-md shadow-md">
                      {space.tag}
                    </span>
                  </div>
                </div>

                <div className="p-8 space-y-4">
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <h3 className="text-2xl font-black uppercase tracking-tight text-[#11171D]">{space.title}</h3>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#11171D]/50 mt-1">{space.subtitle}</p>
                    </div>
                  </div>

                  <p className="text-sm text-[#11171D]/70 font-medium leading-relaxed">
                    {space.description}
                  </p>

                  <div className="pt-4 border-t border-[#11171D]/10 grid grid-cols-2 gap-2.5">
                    {space.specs.map((spec, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs font-semibold text-[#11171D]/80">
                        <span className="size-1.5 rounded-full bg-[#11171D]" />
                        <span>{spec}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-8 pt-0 flex items-center justify-between">
                <Link 
                  to="/registro" 
                  className="w-full py-3.5 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all text-center flex items-center justify-center gap-2 shadow-md"
                >
                  <span>Consultar Disponibilidad</span>
                  <Icon name="arrow_forward" className="!text-sm" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Membership Plans Section */}
      <section id="membresias" className="py-28 px-6 md:px-14 max-w-[1600px] mx-auto border-b border-[#11171D]/10">
        <div className="text-center max-w-3xl mx-auto mb-20 space-y-4">
          <span className="text-[10px] font-black uppercase tracking-[0.3em] text-[#11171D]/50">
            Modelos de Afiliación
          </span>
          <h2 className="text-4xl md:text-5xl font-black uppercase tracking-tight text-[#11171D]">
            Membresías diseñadas para tu escala.
          </h2>
          <p className="text-sm md:text-base text-[#11171D]/60 font-medium">
            Tarifas transparentes, contratos sin ataduras y acceso instantáneo al ecosistema BURÓ en Panamá.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
          {plans.map((plan, idx) => (
            <div 
              key={idx}
              className={`rounded-3xl p-10 flex flex-col justify-between transition-all duration-500 border ${
                plan.highlighted
                  ? 'bg-[#11171D] text-white border-black shadow-2xl scale-100 lg:-translate-y-3 relative z-10'
                  : 'bg-white text-[#11171D] border-[#11171D]/15 hover:shadow-xl'
              }`}
            >
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <span className={`text-[10px] font-black uppercase tracking-[0.25em] px-3 py-1 rounded-full ${
                    plan.highlighted ? 'bg-[#FDE910] text-[#11171D]' : 'bg-[#11171D]/5 text-[#11171D]/70'
                  }`}>
                    {plan.tier}
                  </span>
                </div>

                <div>
                  <h3 className="text-2xl font-black uppercase tracking-tight mb-2">{plan.name}</h3>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-5xl font-black tracking-tight">{plan.price}</span>
                    <span className={`text-xs font-bold uppercase tracking-wider ${plan.highlighted ? 'text-white/50' : 'text-[#11171D]/50'}`}>
                      {plan.period}
                    </span>
                  </div>
                  <p className={`text-xs mt-3 leading-relaxed font-medium ${plan.highlighted ? 'text-white/70' : 'text-[#11171D]/60'}`}>
                    {plan.description}
                  </p>
                </div>

                <div className={`h-[1px] w-full ${plan.highlighted ? 'bg-white/10' : 'bg-[#11171D]/10'}`} />

                <ul className="space-y-3.5">
                  {plan.features.map((feat, fIdx) => (
                    <li key={fIdx} className="flex items-start gap-3 text-xs font-medium">
                      <Icon 
                        name="check_circle" 
                        className={`!text-base shrink-0 ${plan.highlighted ? 'text-[#FDE910]' : 'text-[#11171D]'}`} 
                      />
                      <span className={plan.highlighted ? 'text-white/90' : 'text-[#11171D]/80'}>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-10">
                <Link
                  to="/registro"
                  className={`w-full py-4 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all block text-center shadow-md ${
                    plan.highlighted
                      ? 'bg-[#FDE910] hover:bg-[#ffe600] text-[#11171D]'
                      : 'bg-[#11171D] hover:bg-black text-[#FDE910]'
                  }`}
                >
                  {plan.cta}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Monolith Architectural Banner */}
      <section className="py-24 px-6 md:px-14 max-w-[1600px] mx-auto">
        <div className="bg-[#11171D] rounded-3xl p-12 md:p-20 text-white relative overflow-hidden flex flex-col lg:flex-row items-center justify-between gap-12 shadow-2xl">
          <div className="space-y-6 max-w-2xl relative z-10">
            <span className="px-3.5 py-1.5 bg-[#FDE910] text-[#11171D] text-[9px] font-black uppercase tracking-widest rounded-md inline-block">
              Visitas Privadas
            </span>
            <h2 className="text-4xl sm:text-5xl md:text-6xl font-black uppercase tracking-tight leading-[0.95]">
              Vive la experiencia BURÓ en persona.
            </h2>
            <p className="text-sm md:text-base text-white/70 font-medium leading-relaxed">
              Agenda un recorrido privado con nuestro equipo de hospitalidad. Conoce nuestras salas de consejo, ateliers y el café de especialidad antes de tomar una decisión.
            </p>
            <div className="flex flex-wrap gap-4 pt-4">
              <Link
                to="/registro"
                className="px-8 py-4 bg-[#FDE910] hover:bg-[#ffe600] text-[#11171D] rounded-xl text-[11px] font-black uppercase tracking-[0.2em] transition-all shadow-xl"
              >
                Agendar Recorrido
              </Link>
              <Link
                to="/login"
                className="px-8 py-4 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl text-[11px] font-black uppercase tracking-[0.2em] transition-all"
              >
                Ya soy Socio
              </Link>
            </div>
          </div>

          <div className="relative z-10 w-full lg:w-auto flex justify-center">
            <div className="p-8 bg-white/5 border border-white/10 rounded-2xl backdrop-blur-xl text-center space-y-2 min-w-[240px]">
              <p className="text-5xl font-black text-[#FDE910] tracking-tight">100%</p>
              <p className="text-xs font-black uppercase tracking-widest text-white">Privacidad y Silencio</p>
              <p className="text-[10px] text-white/50 tracking-wider uppercase font-bold">Certificado Acústico</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="contacto" className="bg-[#11171D] text-white pt-20 pb-12 px-6 md:px-14 border-t border-white/10">
        <div className="max-w-[1600px] mx-auto grid grid-cols-1 md:grid-cols-4 gap-12 pb-16 border-b border-white/10">
          
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="size-9 bg-[#FDE910] text-[#11171D] flex items-center justify-center font-black tracking-tighter rounded-lg">
                B
              </div>
              <span className="text-lg font-black uppercase tracking-tight text-white">
                BURÓ <span className="font-light opacity-50">PANAMÁ</span>
              </span>
            </div>
            <p className="text-xs text-white/60 leading-relaxed font-medium max-w-xs">
              Workspace & Atelier de Coworking Arquitectónico en Ciudad de Panamá. Diseñado para potenciar el pensamiento de alta precisión.
            </p>
          </div>

          <div>
            <h4 className="text-[10px] font-black uppercase tracking-[0.25em] text-[#FDE910] mb-5">Ubicación</h4>
            <p className="text-xs text-white/80 leading-relaxed font-medium">
              Torre de las Américas, Torre B, Piso 15.<br />
              Punta Pacífica / Obarrio.<br />
              Ciudad de Panamá, República de Panamá.
            </p>
          </div>

          <div>
            <h4 className="text-[10px] font-black uppercase tracking-[0.25em] text-[#FDE910] mb-5">Contacto & Soporte</h4>
            <p className="text-xs text-white/80 leading-relaxed font-medium">
              conserje@buropanama.com<br />
              +507 833-2876 (BURO)<br />
              Lunes a Viernes: 7:00 AM – 9:00 PM<br />
              Socios Residentes: Acceso 24/7
            </p>
          </div>

          <div>
            <h4 className="text-[10px] font-black uppercase tracking-[0.25em] text-[#FDE910] mb-5">Portal de Socios</h4>
            <p className="text-xs text-white/60 leading-relaxed font-medium mb-4">
              Gestiona reservas de salas, saldo de créditos y accesos directos desde nuestra web app.
            </p>
            <Link 
              to="/login"
              className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#FDE910] hover:underline"
            >
              <span>Ingresar al Portal</span>
              <Icon name="arrow_forward" className="!text-xs" />
            </Link>
          </div>

        </div>

        <div className="max-w-[1600px] mx-auto pt-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-[10px] font-bold uppercase tracking-widest text-white/40">
          <p>© {new Date().getFullYear()} BURÓ PANAMÁ WORKSPACE CO. TODOS LOS DERECHOS RESERVADOS.</p>
          <div className="flex gap-6">
            <span className="hover:text-white transition-colors cursor-pointer">Privacidad</span>
            <span className="hover:text-white transition-colors cursor-pointer">Términos</span>
            <span className="hover:text-white transition-colors cursor-pointer">Seguridad</span>
          </div>
        </div>
      </footer>

    </div>
  );
}

export default LandingPageAlt;
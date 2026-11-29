import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Icon } from '../components/ui/Icon';

const SplashScreen: React.FC = () => {
  const [isEntering, setIsEntering] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const destination = location.state?.from || '/';
  const isAdmin = destination.startsWith('/admin');

  const handleEnter = () => {
    setIsEntering(true);
    setTimeout(() => {
      navigate(destination);
    }, 800);
  };

  // Auto enter after 3 seconds if user doesn't click
  useEffect(() => {
    const timer = setTimeout(() => {
      handleEnter();
    }, 3200);

    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="fixed inset-0 z-[200] bg-[#11171D] text-white overflow-hidden selection:bg-[#FDE910] selection:text-[#11171D] flex flex-col justify-between font-sans">
      {/* Background Layer with Chiaroscuro Texture & Architectural Atmosphere */}
      <div className="fixed inset-0 z-0 h-full w-full pointer-events-none">
        <div
          className="h-full w-full bg-cover bg-center opacity-30 mix-blend-luminosity scale-105 transition-transform duration-[10s] ease-out animate-pulse"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&q=80&w=1600')"
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#11171D] via-[#11171D]/80 to-[#11171D]/90" />
        <div className="absolute top-1/4 right-1/4 size-96 bg-[#FDE910]/5 blur-[120px] rounded-full" />
        <div className="absolute bottom-1/4 left-1/4 size-72 bg-white/5 blur-[100px] rounded-full" />
      </div>

      {/* Main Content Canvas */}
      <main className="relative z-10 flex flex-col items-center justify-between min-h-screen px-6 sm:px-12 py-10 sm:py-16 w-full max-w-5xl mx-auto">
        {/* Top Header Identity */}
        <div className="w-full flex justify-between items-center animate-fade">
          <div className="flex items-center gap-3">
            <div className="size-10 bg-[#FDE910] text-[#11171D] rounded-xl flex items-center justify-center font-black text-lg tracking-tighter shadow-md">
              B
            </div>
            <div className="flex flex-col">
              <span className="text-xl font-black uppercase tracking-[-0.03em] leading-none text-white">
                BURÓ <span className="font-light text-stone-400">PANAMÁ</span>
              </span>
              <span className="text-[9px] font-bold tracking-[0.25em] text-stone-400 uppercase mt-0.5">
                Atelier & Workspace
              </span>
            </div>
          </div>

          <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/10 text-xs font-mono text-stone-300">
            <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>SESIÓN CIFRADA ACTIVA</span>
          </div>
        </div>

        {/* Center Welcome Card / Statement */}
        <div className="flex flex-col items-center text-center max-w-2xl space-y-6 my-auto animate-fade">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/10">
            <span className="size-2 rounded-full bg-[#FDE910] animate-ping" />
            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#FDE910]">
              {isAdmin ? 'Centro de Control • Staff' : 'Portal de Miembros'}
            </span>
          </div>

          <h2 className="text-4xl sm:text-6xl font-black uppercase tracking-tight font-display text-white leading-[1.08]">
            {isAdmin ? (
              <>
                Iniciando Panel <br />
                <span className="text-[#FDE910]">Administrativo</span>
              </>
            ) : (
              <>
                Bienvenido a <br />
                <span className="text-[#FDE910]">Buró Panamá</span>
              </>
            )}
          </h2>

          <p className="text-sm sm:text-base text-stone-300 font-light max-w-lg leading-relaxed">
            {isAdmin
              ? 'Conectando con la base de datos de socios, reservas de salas, finanzas y gobernanza en tiempo real.'
              : 'Tu espacio de trabajo, tu comunidad ejecutiva y tus privilegios en el atelier.'}
          </p>

          {/* Primary CTA Button */}
          <div className="pt-4">
            <button
              onClick={handleEnter}
              disabled={isEntering}
              className={`group px-8 sm:px-10 py-4 bg-[#FDE910] hover:bg-yellow-300 text-[#11171D] rounded-xl text-xs sm:text-sm font-black uppercase tracking-[0.2em] transition-all shadow-xl flex items-center gap-3 active:scale-95 ${
                isEntering ? 'opacity-80 scale-95' : 'hover:scale-105'
              }`}
            >
              <span>{isAdmin ? 'Acceder al Panel Ahora' : 'Entrar al Atelier'}</span>
              <Icon name="arrow_forward" className="!text-lg group-hover:translate-x-1 transition-transform" />
            </button>
          </div>

          {/* Sleek Progress Indicator */}
          <div className="pt-6 flex flex-col items-center gap-2.5">
            <div className="w-48 h-1 bg-white/15 rounded-full overflow-hidden relative">
              <div
                className="h-full bg-[#FDE910] rounded-full transition-all duration-300 ease-out"
                style={{ width: isEntering ? '100%' : '75%' }}
              />
            </div>
            <span className="text-[10px] font-mono text-stone-400 uppercase tracking-widest">
              {isEntering ? 'Abriendo espacio seguro...' : 'Sincronizando privilegios...'}
            </span>
          </div>
        </div>

        {/* Footer info */}
        <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500 border-t border-white/10 pt-4 animate-fade">
          <span>© 2026 Buró Panamá • Atelier & Workspace</span>
          <div className="flex items-center gap-4 text-[11px] font-mono">
            <span>CASCO ANTIGUO</span>
            <span>•</span>
            <span>COSTA DEL ESTE</span>
          </div>
        </div>
      </main>
    </div>
  );
};

export default SplashScreen;

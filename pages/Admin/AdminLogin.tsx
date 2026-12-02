import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../supabase';
import { Icon } from '../../components/ui/Icon';

interface AdminLoginProps {
  onLoginSuccess: (role: 'admin' | 'staff') => void;
}

const AdminLogin: React.FC<AdminLoginProps> = ({ onLoginSuccess }) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [needsOtp, setNeedsOtp] = useState(false);
  const [otpToken, setOtpToken] = useState('');

  const completeAdminSignIn = async (userId: string) => {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (profileError || !profile) {
      throw new Error('No se pudo encontrar el perfil de usuario asociado.');
    }

    const role = profile.role;
    if (role === 'admin' || role === 'staff') {
      onLoginSuccess(role);
      navigate('/welcome', { state: { from: '/admin' } });
    } else {
      await supabase.auth.signOut();
      throw new Error('Acceso restringido. Esta cuenta no posee autorización de administración.');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfoMessage(null);

    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password
      });
      if (authError) {
        if (authError.message?.toLowerCase().includes('email not confirmed')) {
          setNeedsOtp(true);
          setInfoMessage('Tu correo aún no está confirmado. Ingresa el código de verificación enviado a tu bandeja.');
          return;
        }
        throw authError;
      }

      if (authData?.user) {
        await completeAdminSignIn(authData.user.id);
      }
    } catch (err: any) {
      setError(err.message || 'Error en la autenticación del administrador.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !otpToken.trim()) {
      setError('Ingresa tu correo institucional y el código de verificación.');
      return;
    }

    setLoading(true);
    setError(null);
    setInfoMessage(null);

    try {
      const { data, error: otpError } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: otpToken.trim(),
        type: 'signup'
      });
      if (otpError) throw otpError;

      if (data?.user) {
        await completeAdminSignIn(data.user.id);
      } else {
        throw new Error('No se pudo verificar el código.');
      }
    } catch (err: any) {
      setError(err.message || 'Código inválido o expirado. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!email.trim()) {
      setError('Ingresa primero tu correo institucional para reenviar el código.');
      return;
    }

    setLoading(true);
    setError(null);
    setInfoMessage(null);

    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim().toLowerCase()
      });
      if (resendErr) throw resendErr;
      setInfoMessage(`Código reenviado a ${email.trim().toLowerCase()}.`);
    } catch (err: any) {
      setError(err.message || 'No se pudo reenviar el código de verificación.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#11171D] selection:bg-[#FDE910] selection:text-[#11171D] flex flex-col justify-between font-sans antialiased">
      {/* Top Editorial Bar */}
      <header className="w-full bg-white/90 backdrop-blur-xl border-b border-stone-200/80 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 sm:px-12 h-20 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3.5 group">
            <div className="size-10 bg-[#11171D] text-[#FDE910] flex items-center justify-center font-black text-lg tracking-tighter rounded-xl group-hover:rotate-12 transition-all duration-500 shadow-sm">
              B
            </div>
            <div className="flex flex-col">
              <span className="text-xl font-black uppercase tracking-[-0.04em] leading-none text-[#11171D]">
                BURÓ <span className="font-light opacity-40">PANAMÁ</span>
              </span>
              <span className="text-[9px] font-bold tracking-[0.25em] text-[#11171D]/50 uppercase mt-0.5">
                Centro de Control • Staff
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-stone-100 border border-stone-200 text-stone-600 text-xs font-semibold">
              <Icon name="lock" className="!text-sm text-[#11171D]" />
              <span className="text-[11px] font-mono tracking-wider text-stone-700">PROTOCOLO SHA-512</span>
            </div>

            <Link
              to="/login"
              className="text-xs font-bold text-stone-500 hover:text-[#11171D] uppercase tracking-wider transition-colors flex items-center gap-1.5"
            >
              <Icon name="arrow_back" className="!text-sm" />
              Portal Miembros
            </Link>
          </div>
        </div>
      </header>

      {/* Main Split Layout */}
      <main className="flex-1 flex items-center justify-center max-w-7xl mx-auto w-full px-4 sm:px-8 py-8 sm:py-12">
        <div className="w-full bg-white rounded-3xl border border-stone-200/90 shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[640px]">
          {/* Left Column: Architectural Atelier Chiaroscuro */}
          <div className="lg:col-span-6 relative flex flex-col justify-between p-8 sm:p-14 overflow-hidden bg-[#11171D] text-white">
            {/* Background Texture & Photo */}
            <div
              className="absolute inset-0 bg-cover bg-center opacity-35 mix-blend-luminosity scale-105 hover:scale-100 transition-transform duration-1000 ease-out"
              style={{
                backgroundImage:
                  "url('https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&q=80&w=1600')"
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#11171D] via-[#11171D]/80 to-[#11171D]/70" />
            <div className="absolute -right-24 -bottom-24 size-80 rounded-full bg-[#FDE910]/5 blur-3xl pointer-events-none" />

            {/* Top Indicator */}
            <div className="relative z-10 flex items-center justify-between">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/10">
                <span className="size-2 rounded-full bg-[#FDE910] animate-pulse" />
                <span className="text-[10px] font-black tracking-widest text-[#FDE910] uppercase">
                  NIVEL 01 OPERACIONES
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-1.5 text-white/50 text-[11px] font-mono">
                <Icon name="verified_user" className="!text-sm text-[#FDE910]" />
                <span>PROT_REF: BP-904</span>
              </div>
            </div>

            {/* Center Typographic Block */}
            <div className="relative z-10 py-10 sm:py-14 space-y-5">
              <div className="flex items-center gap-2">
                <span className="h-0.5 w-6 bg-[#FDE910]" />
                <span className="text-[11px] font-mono tracking-widest text-[#FDE910] uppercase">
                  Soberanía Operacional
                </span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight font-display leading-[1.05] text-white">
                Centro de Control <span className="text-[#FDE910] block sm:inline">Buró Panamá</span>
              </h1>

              <p className="text-sm sm:text-base text-stone-300 font-light leading-relaxed max-w-md">
                Plataforma de gobernanza administrativa para la gestión de atelieres, salas de reuniones, oficinas corporativas y comunidad en Costa del Este.
              </p>

              {/* Sede Badges */}
              <div className="pt-4 grid grid-cols-2 gap-4 max-w-sm border-t border-white/10">
                <div>
                  <span className="text-[9px] font-bold text-stone-400 uppercase tracking-wider block">
                    SEDE CORPORATIVA
                  </span>
                  <span className="text-xs font-mono text-white">MMG Tower • Costa del Este</span>
                </div>
                <div>
                  <span className="text-[9px] font-bold text-stone-400 uppercase tracking-wider block">
                    CONTACTO DIRECTO
                  </span>
                  <span className="text-xs font-mono text-white">(+507) 202-7193</span>
                </div>
              </div>
            </div>

            {/* Architectural Footer Meta */}
            <div className="relative z-10 pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3 text-stone-400 border-t border-white/10 text-xs">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-[11px] font-mono text-stone-300">
                  <span className="size-1.5 rounded-full bg-emerald-400 inline-block" />
                  <span>COSTA DEL ESTE • MMG TOWER • (+507) 202-7193</span>
                </div>
                <p className="text-[10px] uppercase tracking-widest text-stone-400">
                  LUN-VIE: 8:00 AM - 5:00 PM · SÁB: 8:00 AM - 12:00 MD
                </p>
              </div>

              <div className="flex items-center gap-2 text-stone-300 text-[10px] font-mono uppercase font-bold tracking-wider">
                <span className="text-[#FDE910]">BURÓ</span> • MMG TOWER
              </div>
            </div>
          </div>

          {/* Right Column: Authentication Terminal */}
          <div className="lg:col-span-6 flex flex-col justify-between p-8 sm:p-14 bg-white text-[#11171D]">
            <div className="space-y-8 my-auto max-w-md mx-auto w-full">
              {/* Terminal Header */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
                    TERMINAL DIRECTIVA
                  </span>
                  <span className="size-1 rounded-full bg-stone-300" />
                  <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-stone-100 text-stone-700">
                    AUTORIZACIÓN REQUERIDA
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight font-display text-[#11171D]">
                  Acceso Administrativo
                </h2>
                <p className="text-xs text-stone-500 mt-1">
                  Ingresa las credenciales autorizadas para gestionar el ecosistema Buró.
                </p>
              </div>

              {/* Info Message */}
              {infoMessage && (
                <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl text-xs font-semibold flex items-center gap-3 animate-fade">
                  <Icon name="mark_email_read" className="!text-lg shrink-0 text-amber-600" />
                  <span className="flex-1">{infoMessage}</span>
                </div>
              )}

              {/* Error Message */}
              {error && (
                <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs font-semibold flex items-center gap-3 animate-fade">
                  <Icon name="error" className="!text-lg shrink-0 text-rose-600" />
                  <span className="flex-1">{error}</span>
                </div>
              )}

              {/* Form */}
              {needsOtp ? (
                <form onSubmit={handleVerifyOtp} className="space-y-5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-stone-600 uppercase tracking-wider block">
                      Correo Institucional
                    </label>
                    <div className="relative flex items-center border border-stone-200 rounded-xl px-4 bg-stone-50/50 focus-within:bg-white focus-within:border-[#11171D] focus-within:ring-1 focus-within:ring-[#11171D] transition-all">
                      <Icon name="mail" className="!text-lg text-stone-400 mr-2.5 shrink-0" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="control-buro@buropanama.com"
                        className="w-full py-3.5 px-0 text-sm font-medium text-[#11171D] placeholder:text-stone-400 border-0 border-none focus:outline-none focus:ring-0 shadow-none bg-transparent"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-stone-600 uppercase tracking-wider block">
                      Código de Verificación (6 dígitos)
                    </label>
                    <div className="relative flex items-center border border-stone-200 rounded-xl px-4 bg-stone-50/50 focus-within:bg-white focus-within:border-[#11171D] focus-within:ring-1 focus-within:ring-[#11171D] transition-all">
                      <Icon name="pin" className="!text-lg text-stone-400 mr-2.5 shrink-0" />
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={otpToken}
                        onChange={(e) => setOtpToken(e.target.value)}
                        placeholder="123456"
                        className="w-full py-3.5 px-0 text-base font-mono tracking-[0.35em] text-[#11171D] placeholder:text-stone-400 border-0 border-none focus:outline-none focus:ring-0 shadow-none bg-transparent"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-4 bg-[#FDE910] hover:bg-yellow-300 text-[#11171D] rounded-xl text-xs font-black uppercase tracking-[0.2em] transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2.5 active:scale-[0.99] disabled:opacity-50"
                  >
                    {loading ? (
                      <div className="size-4 border-2 border-[#11171D] border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <Icon name="verified_user" className="!text-base" />
                        Confirmar Código y Entrar
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleResendOtp}
                      className="text-[11px] font-bold uppercase tracking-wider text-stone-500 hover:text-[#11171D] transition-colors"
                    >
                      Reenviar código
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNeedsOtp(false);
                        setError(null);
                        setInfoMessage(null);
                      }}
                      className="text-[11px] font-bold uppercase tracking-wider text-stone-500 hover:text-[#11171D] transition-colors"
                    >
                      Volver al acceso
                    </button>
                  </div>
                </form>
              ) : (
              <form onSubmit={handleLogin} className="space-y-5">
                {/* Email Field */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-600 uppercase tracking-wider block">
                    Correo Institucional
                  </label>
                  <div className="relative flex items-center border border-stone-200 rounded-xl px-4 bg-stone-50/50 focus-within:bg-white focus-within:border-[#11171D] focus-within:ring-1 focus-within:ring-[#11171D] transition-all">
                    <Icon name="mail" className="!text-lg text-stone-400 mr-2.5 shrink-0" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="workspace_admin@buropanama.com"
                      className="w-full py-3.5 px-0 text-sm font-medium text-[#11171D] placeholder:text-stone-400 border-0 border-none focus:outline-none focus:ring-0 shadow-none bg-transparent"
                    />
                  </div>
                </div>

                {/* Password Field */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-stone-600 uppercase tracking-wider block">
                      Clave Maestra
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-[10px] font-bold uppercase tracking-wider text-stone-400 hover:text-[#11171D] transition-colors flex items-center gap-1"
                    >
                      <Icon name={showPassword ? 'visibility_off' : 'visibility'} className="!text-sm" />
                      {showPassword ? 'Ocultar' : 'Mostrar'}
                    </button>
                  </div>
                  <div className="relative flex items-center border border-stone-200 rounded-xl px-4 bg-stone-50/50 focus-within:bg-white focus-within:border-[#11171D] focus-within:ring-1 focus-within:ring-[#11171D] transition-all">
                    <Icon name="key" className="!text-lg text-stone-400 mr-2.5 shrink-0" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full py-3.5 px-0 text-sm font-mono text-[#11171D] placeholder:text-stone-400 border-0 border-none focus:outline-none focus:ring-0 shadow-none bg-transparent"
                    />
                  </div>
                </div>

                {/* Audit Security Chip */}
                <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/80 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="size-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                    <div>
                      <p className="text-[10px] font-bold text-[#11171D] uppercase tracking-wider">
                        Nivel Auditado: Staff & Dirección
                      </p>
                      <p className="text-[10px] text-stone-500">Acceso a finanzas, reservas y control de socios</p>
                    </div>
                  </div>
                  <Icon name="verified" className="!text-lg text-emerald-600" />
                </div>

                {/* Session Checkbox Switch */}
                <div className="flex items-center justify-between pt-1">
                  <div className="text-left">
                    <span className="text-xs font-bold text-[#11171D] uppercase tracking-wide block">
                      Mantener Sesión Cifrada
                    </span>
                    <span className="text-[11px] text-stone-400">Recomendado en terminales seguras de la firma</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRememberSession(!rememberSession)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out ${
                      rememberSession ? 'bg-[#11171D]' : 'bg-stone-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block size-5 transform rounded-full bg-[#FDE910] shadow-md ring-0 transition duration-200 ease-in-out mt-0.5 ${
                        rememberSession ? 'translate-x-5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>

                {/* Primary Action Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 bg-[#FDE910] hover:bg-yellow-300 text-[#11171D] rounded-xl text-xs font-black uppercase tracking-[0.2em] transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2.5 active:scale-[0.99] disabled:opacity-50"
                >
                  {loading ? (
                    <div className="size-4 border-2 border-[#11171D] border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      Autorizar Acceso Maestro
                      <Icon name="arrow_forward" className="!text-base" />
                    </>
                  )}
                </button>
                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setNeedsOtp(true);
                      setError(null);
                      setInfoMessage(null);
                    }}
                    className="text-[11px] font-bold uppercase tracking-wider text-stone-400 hover:text-[#11171D] transition-colors"
                  >
                    ¿Tienes un código de verificación?
                  </button>
                </div>
              </form>
              )}

              {/* Fast links */}
              <div className="pt-6 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
                <Link
                  to="/login"
                  className="hover:text-[#11171D] font-bold uppercase tracking-wider flex items-center gap-1 transition-colors"
                >
                  <Icon name="person" className="!text-sm" />
                  Portal Residentes
                </Link>
                <Link
                  to="/plans"
                  className="hover:text-[#11171D] font-bold uppercase tracking-wider flex items-center gap-1 transition-colors"
                >
                  <Icon name="workspace_premium" className="!text-sm" />
                  Ver Planes & Membresías
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full bg-white/70 backdrop-blur-md border-t border-stone-200 py-4 text-center">
        <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">
          © 2026 Buró Panamá • Atelier & Workspace • Estricta Confidencialidad
        </p>
      </footer>
    </div>
  );
};

export default AdminLogin;

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';
import { Icon } from '../components/ui/Icon';

const Login: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isResetMode, setIsResetMode] = useState(false);

  const handleGoogleLogin = async () => {
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin
        }
      });
      if (authError) throw authError;
    } catch (err: any) {
      setError(err.message || 'Error al iniciar sesión con Google.');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError('Por favor, ingresa tu correo electrónico.');
      return;
    }
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + '/#/reset-password',
      });
      if (error) throw error;
      setMessage('Te hemos enviado un enlace de recuperación al correo.');
      setIsResetMode(false);
    } catch (err: any) {
      setError(err.message || 'Error al solicitar el enlace.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) throw authError;

      // Ensure profile exists
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase.from('profiles').select('id, settings, role').eq('id', user.id).single();
        if (!profile) {
          await supabase.from('profiles').insert([
            { id: user.id, name: user.user_metadata?.name || user.user_metadata?.full_name || 'Nuevo Miembro' }
          ]);
          navigate('/onboarding');
        } else if (!profile.settings?.onboardingCompleted) {
          navigate('/onboarding');
        } else {
          navigate('/', { replace: true });
        }
      }
    } catch (err: any) {
      setError(err.message || 'Credenciales incorrectas. Inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#FBFBFA] font-sans antialiased text-[#11171D] selection:bg-[#FDE910] selection:text-[#11171D]">
      
      {/* Left side: Architectural Editorial Branding Showcase */}
      <div className="hidden md:flex md:w-[45%] lg:w-[42%] bg-[#11171D] text-white flex-col justify-between p-12 lg:p-16 relative overflow-hidden shrink-0">
        <div 
          className="absolute inset-0 bg-cover bg-center opacity-40 scale-105" 
          style={{ backgroundImage: "url('https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=1400')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#11171D] via-[#11171D]/60 to-[#11171D]/30" />
        
        {/* Top Logo */}
        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-3.5 group">
            <div className="size-11 bg-[#FDE910] text-[#11171D] flex items-center justify-center font-black tracking-tighter rounded-xl shadow-lg group-hover:rotate-6 transition-transform duration-500">
              B
            </div>
            <div className="flex flex-col">
              <span className="text-xl font-black uppercase tracking-[-0.05em] text-white leading-none">
                BURÓ <span className="font-light opacity-50">PANAMÁ</span>
              </span>
              <span className="text-[9px] font-bold tracking-[0.25em] text-white/50 uppercase mt-0.5">
                Workspace & Atelier
              </span>
            </div>
          </Link>
        </div>

        {/* Center Philosophy Statement */}
        <div className="relative z-10 space-y-6 max-w-sm">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[9px] font-black uppercase tracking-[0.25em] text-[#FDE910]">
            <span className="size-1.5 rounded-full bg-[#FDE910]" />
            <span>Portal de Socios Residentes</span>
          </div>
          
          <h2 className="text-4xl lg:text-5xl font-black uppercase tracking-tight text-white leading-[0.95]">
            Tu entorno <br />
            <span className="font-light italic text-white/70">de trabajo</span> <br />
            inteligente.
          </h2>
          
          <p className="text-xs lg:text-sm text-white/70 leading-relaxed font-medium">
            Accede para gestionar reservas de salas de juntas, verificar créditos disponibles y sincronizar tu membresía en Torre Las Américas.
          </p>
        </div>

        {/* Bottom Metadata */}
        <div className="relative z-10 flex items-center justify-between text-[9px] tracking-[0.2em] font-black text-white/40 uppercase pt-8 border-t border-white/10">
          <span>© 2026 BURÓ WORKSPACE CO.</span>
          <Link to="/" className="text-[#FDE910] hover:underline flex items-center gap-1">
            <span>Visitar Sitio</span>
            <Icon name="arrow_forward" className="!text-xs" />
          </Link>
        </div>
      </div>

      {/* Right side: Architectural Editorial Login Form */}
      <div className="w-full md:w-[55%] lg:w-[58%] flex flex-col justify-center px-6 sm:px-12 md:px-16 lg:px-24 py-12 overflow-y-auto">
        <div className="max-w-[460px] mx-auto w-full space-y-10">
          
          {/* Header Title */}
          <div className="space-y-3">
            <Link to="/" className="md:hidden inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-[#11171D]/60 hover:text-[#11171D] mb-4">
              <Icon name="arrow_back" className="!text-sm" />
              <span>Volver a Inicio</span>
            </Link>

            <span className="text-[10px] font-black text-[#11171D]/50 tracking-[0.3em] uppercase block">
              Identidad Corporativa • Acceso Seguro
            </span>
            <h1 className="text-4xl sm:text-5xl font-black uppercase tracking-tight text-[#11171D] leading-none">
              Acceso a <br />
              <span className="relative inline-block">
                tu Espacio.
                <span className="absolute -bottom-1.5 left-0 w-full h-2.5 bg-[#FDE910] -z-10 opacity-70" />
              </span>
            </h1>
          </div>

          {/* Form Box Container */}
          <div className="bg-white p-8 sm:p-10 rounded-3xl border border-[#11171D]/10 shadow-xl relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-[#11171D]" />

            <form onSubmit={isResetMode ? handleResetPassword : handleLogin} className="space-y-6">
              {error && (
                <div className="p-4 bg-red-50 text-red-700 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-3 border border-red-200">
                  <Icon name="error" className="!text-lg shrink-0" />
                  <span className="flex-1">{error}</span>
                </div>
              )}
              
              {message && (
                <div className="p-4 bg-emerald-50 text-emerald-800 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-3 border border-emerald-200">
                  <Icon name="check_circle" className="!text-lg shrink-0" />
                  <span className="flex-1">{message}</span>
                </div>
              )}

              <div className="space-y-5">
                {/* Email Field */}
                <div className="space-y-1.5">
                  <label className="text-[10px] text-[#11171D]/60 font-black uppercase tracking-widest block">
                    Correo Electrónico
                  </label>
                  <div className="relative flex items-center border border-[#11171D]/15 rounded-xl px-4 bg-[#FBFBFA] focus-within:border-[#11171D] focus-within:bg-white transition-all">
                    <Icon name="mail" className="text-[#11171D]/40 !text-lg mr-3 select-none" />
                    <input 
                      type="email" 
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="usuario@buropanama.com"
                      className="w-full py-3.5 px-0 text-xs font-bold text-[#11171D] placeholder:text-[#11171D]/30 focus:outline-none focus:ring-0 bg-transparent tracking-wide border-0 border-none shadow-none"
                    />
                  </div>
                </div>

                {/* Password Field */}
                {!isResetMode && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] text-[#11171D]/60 font-black uppercase tracking-widest block">
                        Contraseña
                      </label>
                      <button 
                        type="button" 
                        onClick={() => { setIsResetMode(true); setError(null); setMessage(null); }}
                        className="text-[10px] font-black uppercase tracking-widest text-[#11171D]/50 hover:text-[#11171D] bg-transparent border-none cursor-pointer transition-colors"
                      >
                        ¿Olvidaste tu clave?
                      </button>
                    </div>
                    <div className="relative flex items-center border border-[#11171D]/15 rounded-xl px-4 bg-[#FBFBFA] focus-within:border-[#11171D] focus-within:bg-white transition-all">
                      <Icon name="lock" className="text-[#11171D]/40 !text-lg mr-3 select-none" />
                      <input 
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full py-3.5 px-0 text-xs font-bold text-[#11171D] placeholder:text-[#11171D]/30 focus:outline-none focus:ring-0 bg-transparent tracking-widest border-0 border-none shadow-none"
                      />
                      <button 
                        type="button" 
                        onClick={() => setShowPassword(!showPassword)}
                        className="text-[#11171D]/40 hover:text-[#11171D] transition-colors bg-transparent border-none cursor-pointer flex items-center p-1"
                      >
                        <Icon name={showPassword ? "visibility_off" : "visibility"} className="!text-lg" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Submit Button */}
              <button 
                type="submit" 
                disabled={loading}
                className="w-full py-4 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-[11px] font-black uppercase tracking-[0.2em] transition-all shadow-md hover:shadow-xl flex items-center justify-center gap-3 disabled:opacity-50 cursor-pointer border-none active:scale-[0.99]"
              >
                {loading ? (
                  <div className="size-4 border-2 border-[#FDE910] border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>{isResetMode ? 'Enviar Enlace de Recuperación' : 'Ingresar al Workspace'}</span>
                    <Icon name={isResetMode ? 'send' : 'arrow_forward'} className="!text-sm" />
                  </>
                )}
              </button>

              {isResetMode && (
                <button 
                  type="button" 
                  onClick={() => { setIsResetMode(false); setError(null); setMessage(null); }}
                  className="w-full text-[10px] font-black uppercase tracking-widest text-[#11171D]/60 hover:text-[#11171D] transition-colors cursor-pointer bg-transparent border-none block text-center"
                >
                  ← Volver al Acceso
                </button>
              )}

              {!isResetMode && (
                <>
                  <div className="relative flex items-center pt-2 pb-2">
                    <div className="flex-grow border-t border-[#11171D]/10" />
                    <span className="flex-shrink-0 mx-4 text-[9px] font-black text-[#11171D]/40 uppercase tracking-widest">
                      O continuar con
                    </span>
                    <div className="flex-grow border-t border-[#11171D]/10" />
                  </div>

                  <button 
                    type="button" 
                    onClick={handleGoogleLogin}
                    className="w-full py-3.5 bg-white border border-[#11171D]/15 hover:border-[#11171D] hover:bg-[#FBFBFA] text-[#11171D] rounded-xl text-[10px] font-black uppercase tracking-[0.15em] transition-all flex items-center justify-center gap-3 cursor-pointer shadow-sm"
                  >
                    <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-4 h-4" alt="Google" />
                    <span>Acceso con Google</span>
                  </button>
                </>
              )}
            </form>
          </div>

          {/* Bottom link to Register */}
          <div className="text-center text-xs font-bold text-[#11171D]/50">
            ¿Aún no eres miembro de BURÓ?{' '}
            <Link to="/registro" className="text-[#11171D] font-black uppercase tracking-wider hover:underline ml-1">
              Solicitar Afiliación →
            </Link>
          </div>

        </div>
      </div>

    </div>
  );
};

export default Login;
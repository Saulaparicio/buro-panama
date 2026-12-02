import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';
import { toast } from 'react-hot-toast';
import { Icon } from '../components/ui/Icon';

const industries = [
  { id: 'Architecture', label: 'Arquitectura & Diseño', icon: 'architecture' },
  { id: 'Technology', label: 'Tecnología & Software', icon: 'terminal' },
  { id: 'Consulting', label: 'Consultoría & Finanzas', icon: 'payments' },
  { id: 'Legal', label: 'Legal & Corporativo', icon: 'account_balance' },
  { id: 'Creative', label: 'Creatividad & Medios', icon: 'palette' },
  { id: 'Other', label: 'Otro Sector', icon: 'apartment' },
];

const teamSizes = [
  { id: '1-5', label: '1 - 5 personas', sub: 'Atelier / Solo' },
  { id: '6-15', label: '6 - 15 personas', sub: 'Estudio Boutique' },
  { id: '16-50', label: '16 - 50 personas', sub: 'Empresa en Expansión' },
  { id: '50+', label: '50+ personas', sub: 'Corporativo / Enterprise' },
];

const Onboarding: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    companyName: '',
    industry: 'Architecture',
    employeeRange: '1-5',
    avatarUrl: ''
  });

  useEffect(() => {
    fetchUserProfile();
  }, []);

  const fetchUserProfile = async () => {
    const isPreview = window.location.hash.includes('preview=true') || window.location.search.includes('preview=true');

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
        if (data) {
          // If already onboarded, send them directly to dashboard/admin (unless preview mode)
          if (!isPreview && data.settings?.onboardingCompleted) {
            if (data.role === 'admin' || data.role === 'staff') {
              navigate('/admin');
            } else {
              navigate('/');
            }
            return;
          }

          setProfile(data);
          setFormData({
            companyName: data.company || '',
            industry: data.settings?.industry || 'Architecture',
            employeeRange: data.settings?.employeeRange || '1-5',
            avatarUrl: data.avatar_url || ''
          });
        }
      } else if (!isPreview) {
        navigate('/login');
      }
    } catch (err) {
      console.error("Error fetching profile:", err);
    }
  };

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const loadingToast = toast.loading('Subiendo imagen de perfil...');

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${profile?.id || Math.random()}-${Date.now()}.${fileExt}`;
      const filePath = `public/${fileName}`;

      const { error: uploadError, data } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { cacheControl: '3600', upsert: true });

      if (!uploadError && data) {
        const { data: { publicUrl } } = supabase.storage
          .from('avatars')
          .getPublicUrl(filePath);

        setFormData(prev => ({ ...prev, avatarUrl: publicUrl }));
        toast.success('¡Imagen subida correctamente!', { id: loadingToast });
      } else {
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64String = reader.result as string;
          setFormData(prev => ({ ...prev, avatarUrl: base64String }));
          toast.success('¡Imagen cargada localmente!', { id: loadingToast });
        };
        reader.readAsDataURL(file);
      }
    } catch (err) {
      console.error('Upload error:', err);
      toast.error('Error al subir la imagen.', { id: loadingToast });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('No se encontró sesión de usuario.');

      const { error } = await supabase
        .from('profiles')
        .update({
          company: formData.companyName,
          avatar_url: formData.avatarUrl,
          settings: {
            ...profile?.settings,
            industry: formData.industry,
            employeeRange: formData.employeeRange,
            onboardingCompleted: true
          }
        })
        .eq('id', user.id);

      if (error) throw error;

      toast.success('¡Perfil configurado con éxito!');
      navigate('/', { replace: true });
    } catch (err: any) {
      toast.error(err.message || 'Error al guardar los datos.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#FBFBFA] font-sans antialiased text-[#11171D] selection:bg-[#FDE910] selection:text-[#11171D]">
      
      {/* Left side: Architectural Editorial Branding Showcase */}
      <div className="hidden md:flex md:w-[42%] lg:w-[38%] bg-[#11171D] text-white flex-col justify-between p-12 lg:p-16 relative overflow-hidden shrink-0">
        <div 
          className="absolute inset-0 bg-cover bg-center opacity-40 scale-105" 
          style={{ backgroundImage: "url('https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=1400')" }}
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
            <span>Afiliación Residencial</span>
          </div>
          
          <h2 className="text-4xl lg:text-5xl font-black uppercase tracking-tight text-white leading-[0.95]">
            Configura <br />
            <span className="font-light italic text-white/70">la identidad</span> <br />
            de tu atelier.
          </h2>
          
          <p className="text-xs lg:text-sm text-white/70 leading-relaxed font-medium">
            Personaliza el perfil de tu organización para calibrar tus accesos, facturación y presencia dentro de la comunidad de BURÓ Panamá.
          </p>
        </div>

        {/* Bottom Metadata */}
        <div className="relative z-10 flex items-center justify-between text-[9px] tracking-[0.2em] font-black text-white/40 uppercase pt-8 border-t border-white/10">
          <span>ETAPA DE INDUCCIÓN</span>
          <span>PASO 03 DE 04</span>
        </div>
      </div>

      {/* Right side: Onboarding Form */}
      <div className="w-full md:w-[58%] lg:w-[62%] flex flex-col justify-center px-6 sm:px-12 md:px-16 lg:px-20 py-12 overflow-y-auto">
        <div className="max-w-[560px] mx-auto w-full space-y-8">
          
          {/* Progress Indicator */}
          <div className="space-y-2">
            <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-[#11171D]/50">
              <span>Inducción de Membresía</span>
              <span className="text-[#11171D]">75% Completado</span>
            </div>
            <div className="w-full h-1.5 bg-[#11171D]/10 rounded-full overflow-hidden">
              <div className="w-3/4 h-full bg-[#11171D] rounded-full transition-all duration-500" />
            </div>
          </div>

          {/* Section Header */}
          <div className="space-y-2 border-b border-[#11171D]/10 pb-6">
            <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-[#11171D] leading-none">
              Perfil Corporativo.
            </h1>
            <p className="text-xs text-[#11171D]/60 font-medium leading-relaxed">
              Ingresa los detalles principales de tu firma o práctica profesional para emitir tus credenciales.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            
            {/* Avatar / Logo Upload Component */}
            <div className="flex items-center gap-6 p-6 bg-white rounded-3xl border border-[#11171D]/10 shadow-sm">
              <div 
                onClick={handleAvatarClick}
                className="size-20 rounded-2xl border-2 border-dashed border-[#11171D]/20 bg-[#FBFBFA] hover:border-[#11171D] hover:bg-white transition-all flex items-center justify-center relative cursor-pointer group overflow-hidden shrink-0 shadow-inner"
              >
                {formData.avatarUrl ? (
                  <img src={formData.avatarUrl} alt="Avatar Preview" className="w-full h-full object-cover" />
                ) : (
                  <Icon name="add_a_photo" className="!text-2xl text-[#11171D]/40 group-hover:scale-110 transition-transform" />
                )}
                
                <div className="absolute bottom-1 right-1 size-6 bg-[#11171D] text-[#FDE910] rounded-lg flex items-center justify-center shadow-md">
                  <Icon name="edit" className="!text-xs" />
                </div>
              </div>

              <div className="space-y-1">
                <h4 className="text-xs font-black uppercase tracking-wider text-[#11171D]">Logo o Fotografía de Perfil</h4>
                <p className="text-[10px] text-[#11171D]/50 font-medium">PNG, JPG o WebP. Se mostrará en el directorio de socios y reservas.</p>
                <button
                  type="button"
                  onClick={handleAvatarClick}
                  className="text-[10px] font-black uppercase tracking-widest text-[#11171D] hover:underline bg-transparent border-none cursor-pointer pt-1 block"
                >
                  Seleccionar Archivo →
                </button>
              </div>
              
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                accept="image/*" 
                className="hidden" 
              />
            </div>

            {/* Company Name */}
            <div className="space-y-2">
              <label className="text-[10px] text-[#11171D]/60 font-black uppercase tracking-widest block">
                Nombre de la Empresa, Estudio o Razón Social
              </label>
              <div className="relative flex items-center border border-[#11171D]/15 rounded-xl px-4 bg-white focus-within:border-[#11171D] transition-all shadow-sm">
                <Icon name="domain" className="text-[#11171D]/40 !text-lg mr-3 select-none" />
                <input 
                  type="text" 
                  required
                  value={formData.companyName}
                  onChange={(e) => setFormData({...formData, companyName: e.target.value})}
                  placeholder="Ej. Studio Arq & Partners"
                  className="w-full py-3.5 px-0 text-xs font-bold text-[#11171D] placeholder:text-[#11171D]/30 focus:outline-none focus:ring-0 bg-transparent tracking-wide border-0 border-none shadow-none"
                />
              </div>
            </div>

            {/* Industry Selector Grid */}
            <div className="space-y-3">
              <label className="text-[10px] text-[#11171D]/60 font-black uppercase tracking-widest block">
                Sector Profesional
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {industries.map((ind) => {
                  const isSelected = formData.industry === ind.id;
                  return (
                    <button
                      key={ind.id}
                      type="button"
                      onClick={() => setFormData({...formData, industry: ind.id})}
                      className={`p-3.5 rounded-xl border text-left transition-all duration-300 flex flex-col justify-between min-h-[88px] cursor-pointer ${
                        isSelected 
                          ? 'bg-[#11171D] text-[#FDE910] border-black shadow-md' 
                          : 'bg-white text-[#11171D] border-[#11171D]/10 hover:border-[#11171D]/40 hover:bg-[#FBFBFA]'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <Icon name={ind.icon} className={`!text-lg ${isSelected ? 'text-[#FDE910]' : 'text-[#11171D]/60'}`} />
                        {isSelected && <span className="size-1.5 rounded-full bg-[#FDE910]" />}
                      </div>
                      <span className="text-[10px] font-black uppercase tracking-tight leading-tight">
                        {ind.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Employee Team Size Grid */}
            <div className="space-y-3">
              <label className="text-[10px] text-[#11171D]/60 font-black uppercase tracking-widest block">
                Tamaño del Equipo en Panamá
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {teamSizes.map((range) => {
                  const isSelected = formData.employeeRange === range.id;
                  return (
                    <button
                      key={range.id}
                      type="button"
                      onClick={() => setFormData({...formData, employeeRange: range.id})}
                      className={`p-3 rounded-xl border text-center transition-all duration-300 flex flex-col items-center justify-center cursor-pointer ${
                        isSelected 
                          ? 'bg-[#11171D] text-[#FDE910] border-black shadow-md ring-1 ring-black' 
                          : 'bg-white text-[#11171D] border-[#11171D]/10 hover:border-[#11171D]/40 hover:bg-[#FBFBFA]'
                      }`}
                    >
                      <span className="text-xs font-black tracking-tight">{range.label}</span>
                      <span className={`text-[8px] font-bold uppercase tracking-wider mt-0.5 ${isSelected ? 'text-white/60' : 'text-[#11171D]/40'}`}>
                        {range.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Submit Button */}
            <button 
              type="submit" 
              disabled={loading}
              className="w-full py-4 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-[11px] font-black uppercase tracking-[0.2em] transition-all shadow-xl hover:shadow-2xl flex items-center justify-center gap-3 disabled:opacity-50 cursor-pointer border-none active:scale-[0.99] mt-4"
            >
              {loading ? (
                <div className="size-4 border-2 border-[#FDE910] border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>Finalizar y Entrar al Workspace</span>
                  <Icon name="arrow_forward" className="!text-sm" />
                </>
              )}
            </button>
          </form>

          {/* Footer Actions */}
          <div className="flex justify-between items-center text-xs font-bold uppercase tracking-wider text-[#11171D]/40 pt-4 border-t border-[#11171D]/10">
            <button 
              type="button"
              onClick={() => navigate('/login')}
              className="flex items-center gap-1.5 text-[#11171D]/50 hover:text-[#11171D] transition-colors bg-transparent border-none cursor-pointer text-[10px] font-black uppercase tracking-widest"
            >
              <Icon name="arrow_back" className="!text-sm" /> 
              <span>Volver</span>
            </button>
            <span className="text-[9px] text-[#11171D]/30 font-black uppercase tracking-widest">
              BURÓ PANAMÁ • ATELIER
            </span>
          </div>

        </div>
      </div>

    </div>
  );
};

export default Onboarding;
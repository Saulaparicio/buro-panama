import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabase';
import { UserRole } from '../App';
import { useNavigate } from 'react-router-dom';
import { Payment, Membership, Member } from '../types';
import { toast } from 'react-hot-toast';
import confetti from 'canvas-confetti';
import { Icon } from '../components/ui/Icon';
import { LabeledProgressIndicator } from '../components/ui/LabeledProgressIndicator';

interface ProfileProps {
  role: UserRole;
  onRoleChange: (role: UserRole) => void;
}

const PaymentsModal: React.FC<{ payments: Payment[]; onClose: () => void }> = ({ payments, onClose }) => {
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 animate-fade">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-2xl bg-white rounded-3xl p-6 sm:p-10 shadow-2xl flex flex-col max-h-[85vh] border border-stone-200 overflow-hidden">
        <div className="flex justify-between items-start mb-6 shrink-0 border-b border-stone-100 pb-5">
          <div>
            <span className="text-[10px] font-bold text-stone-400 tracking-[0.25em] uppercase block mb-1">
              Registro Contable • Buró
            </span>
            <h2 className="text-2xl font-black uppercase font-display tracking-tight text-[#11171D]">
              Historial de Transacciones
            </h2>
          </div>
          <button
            onClick={onClose}
            className="size-10 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-600 hover:bg-[#11171D] hover:text-[#FDE910] hover:border-[#11171D] transition-all"
            aria-label="Cerrar modal"
          >
            <Icon name="close" className="!text-lg" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {payments.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="size-14 rounded-2xl bg-stone-100 text-stone-400 flex items-center justify-center mx-auto">
                <Icon name="receipt_long" className="!text-3xl" />
              </div>
              <p className="text-xs font-bold text-stone-500 uppercase tracking-widest">
                Sin transacciones registradas
              </p>
              <p className="text-xs text-stone-400">
                Tus pagos de membresía y consumos adicionales aparecerán aquí.
              </p>
            </div>
          ) : (
            payments.map((payment) => (
              <div
                key={payment.id}
                className="p-5 rounded-2xl bg-stone-50 border border-stone-200/80 hover:border-stone-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4">
                  <div
                    className={`size-11 rounded-xl flex items-center justify-center shrink-0 ${
                      payment.status === 'completed'
                        ? 'bg-[#11171D] text-[#FDE910]'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    <Icon name={payment.status === 'completed' ? 'check' : 'pending'} className="!text-xl" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#11171D] uppercase tracking-tight">
                      {payment.description || 'Cuota de Membresía'}
                    </p>
                    <p className="text-[11px] text-stone-500 font-medium">
                      {new Date(payment.created_at).toLocaleDateString('es-PA', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric'
                      })}
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-lg font-black text-[#11171D] tracking-tight">
                    ${Number(payment.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-stone-500 bg-stone-200/60 px-2 py-0.5 rounded">
                    {payment.payment_method || 'Tarjeta'}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const Profile: React.FC<ProfileProps> = ({ role, onRoleChange }) => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<Member | null>(null);
  const [membership, setMembership] = useState<Membership | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState<{ name?: string; phone?: string; company?: string }>({});

  // Modals Visibility
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showPaymentsModal, setShowPaymentsModal] = useState(false);
  const [passwords, setPasswords] = useState({ new: '', confirm: '' });
  const [passLoading, setPassLoading] = useState(false);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [notificationSettings, setNotificationSettings] = useState<{ notifications: { email: boolean; push: boolean } }>({
    notifications: { email: true, push: true }
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/login');
        return;
      }

      const [profileRes, membershipRes, paymentsRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).single(),
        supabase.from('memberships').select('*, tier:membership_tiers(*)').eq('profile_id', user.id).eq('status', 'active').maybeSingle(),
        supabase.from('payments').select('*').eq('profile_id', user.id).order('created_at', { ascending: false })
      ]);

      if (profileRes.error) throw profileRes.error;

      setProfile(profileRes.data);
      setEditData(profileRes.data);
      setNotificationSettings(profileRes.data.settings || { notifications: { email: true, push: true } });
      setMembership(membershipRes.data as unknown as Membership);
      setPayments(paymentsRes.data || []);
    } catch (err) {
      console.error('Error fetching profile data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const { error } = await supabase
        .from('profiles')
        .update({
          name: editData.name,
          phone: editData.phone,
          company: editData.company
        })
        .eq('id', profile?.id);

      if (error) throw error;
      if (profile) setProfile({ ...profile, name: editData.name, phone: editData.phone, company: editData.company });

      confetti({
        particleCount: 100,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#FDE910', '#11171D', '#E2E8F0']
      });

      setIsEditing(false);
      toast.success('Perfil actualizado correctamente');
    } catch (err: any) {
      toast.error('Error al actualizar: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;

    try {
      setSaving(true);
      const fileExt = file.name.split('.').pop();
      const fileName = `${profile.id}/avatar-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(fileName);

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', profile.id);

      if (updateError) throw updateError;

      setProfile({ ...profile, avatar_url: publicUrl });
      toast.success('Fotografía de perfil actualizada');
    } catch (err: any) {
      toast.error('Error al subir imagen: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwords.new.length < 6) {
      toast.error('La contraseña debe tener al menos 6 caracteres');
      return;
    }
    if (passwords.new !== passwords.confirm) {
      toast.error('Las contraseñas no coinciden');
      return;
    }

    try {
      setPassLoading(true);
      const { error } = await supabase.auth.updateUser({
        password: passwords.new
      });

      if (error) throw error;
      toast.success('Contraseña actualizada correctamente');
      setShowPasswordModal(false);
      setPasswords({ new: '', confirm: '' });
    } catch (err: any) {
      toast.error('Error: ' + err.message);
    } finally {
      setPassLoading(false);
    }
  };

  const handleUpdateSettings = async (newSettings: any) => {
    if (!profile) return;
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ settings: newSettings })
        .eq('id', profile.id);

      if (error) throw error;
      setNotificationSettings(newSettings);
      toast.success('Preferencias actualizadas');
    } catch (err: any) {
      toast.error('Error: ' + err.message);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  const isStaffOrAdmin = profile?.role === 'admin' || profile?.role === 'staff';

  const handleRoleToggle = () => {
    if (!isStaffOrAdmin) return;
    if (role === 'admin') {
      onRoleChange('member');
    } else {
      onRoleChange('admin');
      navigate('/admin');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <LabeledProgressIndicator labels={['Sincronizando credenciales...', 'Cargando perfil corporativo...']} intervalMs={1200} />
      </div>
    );
  }

  const placeholderAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(profile?.name || 'User')}&background=11171D&color=FDE910&bold=true`;
  const tierName = membership?.tier?.name || 'Membresía Individual';
  const monthlyCredits = membership?.tier?.monthly_credits || 100;
  const currentCredits = Number(profile?.credits || 0);
  const creditsPercent = Math.min(Math.round((currentCredits / (monthlyCredits || 1)) * 100), 100);

  return (
    <div className="space-y-8 animate-fade pb-36 max-w-7xl mx-auto">
      {/* Editorial Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="size-10 bg-[#11171D] text-[#FDE910] rounded-xl flex items-center justify-center font-black shadow-sm">
              <Icon name="person" className="!text-xl" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-[0.25em] block">
                Cuenta & Credenciales
              </span>
              <h1 className="text-2xl font-black text-[#11171D] uppercase tracking-tight font-display">
                Perfil de Miembro
              </h1>
            </div>
          </div>
          <p className="text-xs text-stone-500 font-medium max-w-xl">
            Gestión de identidad corporativa, plan de acceso en Buró Panamá y configuración de seguridad.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleLogout}
            className="px-4 py-2.5 bg-red-50 text-red-600 hover:bg-red-600 hover:text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 border border-red-200/60 shadow-sm"
          >
            <Icon name="logout" className="!text-base" />
            Cerrar Sesión
          </button>
        </div>
      </header>

      {/* Hero Identity Banner */}
      <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm flex flex-col md:flex-row items-center md:items-start gap-6 sm:gap-8">
        {/* Avatar */}
        <div className="relative shrink-0">
          <div className="size-28 sm:size-32 rounded-2xl overflow-hidden border-2 border-stone-200 shadow-md bg-stone-100">
            <img
              src={profile?.avatar_url || placeholderAvatar}
              alt={profile?.name || 'Miembro'}
              className="w-full h-full object-cover"
            />
          </div>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="absolute -bottom-2 -right-2 size-9 bg-[#11171D] text-[#FDE910] hover:bg-[#FDE910] hover:text-[#11171D] rounded-xl flex items-center justify-center shadow-lg transition-all border-2 border-white"
            title="Actualizar foto de perfil"
            disabled={saving}
          >
            <Icon name="photo_camera" className="!text-base" />
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleAvatarUpload}
            className="hidden"
            accept="image/*"
          />
        </div>

        {/* Member Data Summary */}
        <div className="flex-1 text-center md:text-left space-y-3">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-stone-100 text-stone-600 text-[10px] font-bold uppercase tracking-wider mb-2">
              <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Miembro Activo • Atelier Buró
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-[#11171D] uppercase tracking-tight font-display">
              {profile?.name || 'Usuario Buró'}
            </h2>
            <p className="text-sm text-stone-500 font-medium">
              {profile?.email}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-1">
            <div className="px-3 py-1 bg-[#11171D] text-[#FDE910] rounded-lg text-xs font-black uppercase tracking-wider">
              {tierName}
            </div>
            {profile?.company && (
              <div className="px-3 py-1 bg-stone-100 text-stone-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 border border-stone-200">
                <Icon name="business" className="!text-xs text-stone-500" />
                {profile.company}
              </div>
            )}
            <div className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-semibold border border-emerald-200 flex items-center gap-1">
              <Icon name="verified" className="!text-xs" />
              Verificado
            </div>
          </div>
        </div>

        {/* Edit Button */}
        <div className="shrink-0 pt-2">
          <button
            onClick={() => {
              setEditData({ name: profile?.name, phone: profile?.phone, company: profile?.company });
              setIsEditing(!isEditing);
            }}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 border ${
              isEditing
                ? 'bg-stone-100 text-stone-700 border-stone-300'
                : 'bg-[#11171D] text-[#FDE910] border-[#11171D] hover:bg-stone-800'
            }`}
          >
            <Icon name={isEditing ? 'close' : 'edit'} className="!text-sm" />
            {isEditing ? 'Cancelar Edición' : 'Editar Datos'}
          </button>
        </div>
      </div>

      {/* Main Grid: Left Financials / Right Info & Security */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Membership Card */}
          <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <div>
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block">
                  Categoría
                </span>
                <h3 className="text-xl font-black text-[#11171D] uppercase tracking-tight font-display">
                  {tierName}
                </h3>
              </div>
              <span className="size-8 rounded-xl bg-stone-100 text-[#11171D] flex items-center justify-center">
                <Icon name="workspace_premium" className="!text-lg" />
              </span>
            </div>

            {/* Credits Meter */}
            <div className="space-y-3">
              <div className="flex justify-between items-baseline">
                <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">
                  Créditos Disponibles
                </span>
                <span className="text-2xl font-black text-[#11171D] font-display">
                  {currentCredits} <span className="text-xs text-stone-400 font-medium">/ {monthlyCredits}</span>
                </span>
              </div>
              <div className="h-2.5 w-full bg-stone-100 rounded-full overflow-hidden p-0.5 border border-stone-200">
                <div
                  className="h-full bg-[#11171D] rounded-full transition-all duration-700 ease-out"
                  style={{ width: `${creditsPercent}%` }}
                />
              </div>
              <p className="text-[11px] text-stone-500">
                Utilízalos para reservar salas de conferencias, hot desks y áreas privadas.
              </p>
            </div>

            <button
              onClick={() => navigate('/plans')}
              className="w-full py-3 bg-stone-100 hover:bg-[#11171D] hover:text-[#FDE910] text-[#11171D] rounded-xl text-xs font-bold uppercase tracking-wider transition-all border border-stone-200 flex items-center justify-center gap-2"
            >
              <Icon name="explore" className="!text-sm" />
              Ver Planes & Upgrades
            </button>
          </div>

          {/* Balance / Capital Corporativo */}
          <div className="bg-[#11171D] text-white rounded-3xl p-6 space-y-6 shadow-md relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block mb-1">
                  Saldo de Cuenta
                </span>
                <p className="text-4xl font-black tracking-tight font-display text-white">
                  $0.<span className="text-stone-400 text-2xl">00</span>
                </p>
              </div>
              <div className="size-11 rounded-xl bg-white/10 text-[#FDE910] flex items-center justify-center">
                <Icon name="account_balance_wallet" className="!text-xl" />
              </div>
            </div>

            <p className="text-xs text-stone-400">
              Saldo disponible para servicios de cafetería, impresiones y horas extras de reunión.
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => setShowPaymentsModal(true)}
                className="flex-1 py-3 bg-[#FDE910] text-[#11171D] hover:bg-white rounded-xl text-xs font-black uppercase tracking-wider transition-all text-center shadow-sm"
              >
                Transacciones
              </button>
              <button
                onClick={() => toast.success('Para recargar saldo, acércate al mostrador de Atelier o contáctanos.')}
                className="flex-1 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all border border-white/10 text-center"
              >
                Recargar
              </button>
            </div>
          </div>

          {/* Admin / Staff Switcher */}
          {isStaffOrAdmin && (
            <div className="bg-stone-50 rounded-2xl border border-stone-200 p-5 flex items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                  Rol del Sistema
                </span>
                <p className="text-xs font-black text-[#11171D] uppercase">
                  {role === 'admin' ? 'Modo Staff / Administrador' : 'Modo Miembro Normal'}
                </p>
              </div>
              <button
                onClick={handleRoleToggle}
                className="px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-[#11171D] text-[#FDE910] hover:bg-stone-800 transition-all shadow-sm"
              >
                {role === 'admin' ? 'Ver como Miembro' : 'Panel Staff'}
              </button>
            </div>
          )}
        </div>

        {/* Right Column (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Corporate Credentials Card */}
          <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="border-b border-stone-100 pb-4">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block mb-1">
                Ficha de Membresía
              </span>
              <h3 className="text-xl font-black text-[#11171D] uppercase tracking-tight font-display">
                Credenciales Corporativas
              </h3>
            </div>

            {isEditing ? (
              <form onSubmit={handleUpdateProfile} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-stone-600 uppercase tracking-wider block">
                      Nombre Completo *
                    </label>
                    <input
                      type="text"
                      required
                      value={editData.name || ''}
                      onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-stone-300 focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D] text-sm text-[#11171D] font-medium outline-none transition-all"
                      placeholder="Ej. Ana Lucía Morales"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-stone-600 uppercase tracking-wider block">
                      Empresa / Estudio / Razón Social
                    </label>
                    <input
                      type="text"
                      value={editData.company || ''}
                      onChange={(e) => setEditData({ ...editData, company: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-stone-300 focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D] text-sm text-[#11171D] font-medium outline-none transition-all"
                      placeholder="Ej. Studio Atelier S.A."
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-stone-600 uppercase tracking-wider block">
                      Teléfono de Contacto
                    </label>
                    <input
                      type="tel"
                      value={editData.phone || ''}
                      onChange={(e) => setEditData({ ...editData, phone: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-stone-300 focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D] text-sm text-[#11171D] font-medium outline-none transition-all"
                      placeholder="+507 6000-0000"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-stone-400 uppercase tracking-wider block">
                      Correo Electrónico (No editable)
                    </label>
                    <input
                      type="email"
                      disabled
                      value={profile?.email || ''}
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-stone-50 text-sm text-stone-400 font-medium cursor-not-allowed outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-stone-100 text-stone-600 hover:bg-stone-200 transition-all"
                  >
                    Descartar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-[#11171D] text-[#FDE910] hover:bg-stone-800 transition-all shadow-md disabled:opacity-50"
                  >
                    {saving ? 'Guardando...' : 'Guardar Cambios'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="p-4 rounded-2xl bg-stone-50 border border-stone-100 space-y-1">
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                    Nombre o Titular
                  </span>
                  <p className="text-base font-extrabold text-[#11171D]">
                    {profile?.name || 'No especificado'}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-stone-50 border border-stone-100 space-y-1">
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                    Empresa / Proyecto
                  </span>
                  <p className="text-base font-extrabold text-[#11171D]">
                    {profile?.company || 'Particular / Independiente'}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-stone-50 border border-stone-100 space-y-1">
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                    Canal de Contacto
                  </span>
                  <p className="text-base font-extrabold text-[#11171D]">
                    {profile?.phone || 'Sin número registrado'}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-stone-50 border border-stone-100 space-y-1">
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                    Fecha de Ingreso
                  </span>
                  <p className="text-base font-extrabold text-[#11171D]">
                    {profile?.created_at
                      ? new Date(profile.created_at).toLocaleDateString('es-PA', {
                          day: '2-digit',
                          month: 'long',
                          year: 'numeric'
                        })
                      : 'Activo'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Quick Security & Preferences Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              onClick={() => setShowPasswordModal(true)}
              className="p-6 bg-white hover:bg-stone-50 rounded-3xl border border-stone-200 transition-all text-left group shadow-sm flex items-start gap-4"
            >
              <div className="size-12 rounded-2xl bg-stone-100 text-[#11171D] group-hover:bg-[#11171D] group-hover:text-[#FDE910] transition-all flex items-center justify-center shrink-0">
                <Icon name="lock" className="!text-xl" />
              </div>
              <div>
                <p className="text-sm font-black text-[#11171D] uppercase tracking-tight">
                  Seguridad & Contraseña
                </p>
                <p className="text-xs text-stone-500 mt-1">
                  Actualiza tu clave de acceso al portal y credenciales de red.
                </p>
              </div>
            </button>

            <button
              onClick={() => setShowNotificationModal(true)}
              className="p-6 bg-white hover:bg-stone-50 rounded-3xl border border-stone-200 transition-all text-left group shadow-sm flex items-start gap-4"
            >
              <div className="size-12 rounded-2xl bg-stone-100 text-[#11171D] group-hover:bg-[#11171D] group-hover:text-[#FDE910] transition-all flex items-center justify-center shrink-0">
                <Icon name="notifications" className="!text-xl" />
              </div>
              <div>
                <p className="text-sm font-black text-[#11171D] uppercase tracking-tight">
                  Canales de Alerta
                </p>
                <p className="text-xs text-stone-500 mt-1">
                  Gestiona notificaciones de reservas, eventos y facturación.
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 animate-fade">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowPasswordModal(false)} />
          <div className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6">
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <div>
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block mb-1">
                  Credencial Maestra
                </span>
                <h2 className="text-xl font-black text-[#11171D] uppercase tracking-tight font-display">
                  Cambiar Contraseña
                </h2>
              </div>
              <button
                onClick={() => setShowPasswordModal(false)}
                className="size-9 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center transition-all"
              >
                <Icon name="close" className="!text-lg" />
              </button>
            </div>

            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-600 uppercase tracking-wider block">
                  Nueva Contraseña
                </label>
                <input
                  type="password"
                  required
                  placeholder="Mínimo 6 caracteres"
                  className="w-full px-4 py-3 rounded-xl border border-stone-300 focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D] text-sm text-[#11171D] outline-none"
                  value={passwords.new}
                  onChange={(e) => setPasswords({ ...passwords, new: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-600 uppercase tracking-wider block">
                  Confirmar Contraseña
                </label>
                <input
                  type="password"
                  required
                  placeholder="Repite la nueva contraseña"
                  className="w-full px-4 py-3 rounded-xl border border-stone-300 focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D] text-sm text-[#11171D] outline-none"
                  value={passwords.confirm}
                  onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="flex-1 py-3 bg-stone-100 text-stone-600 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-stone-200 transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={passLoading}
                  className="flex-1 py-3 bg-[#11171D] text-[#FDE910] rounded-xl text-xs font-black uppercase tracking-wider hover:bg-stone-800 transition-all shadow-md disabled:opacity-50"
                >
                  {passLoading ? 'Actualizando...' : 'Guardar Clave'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Notification Modal */}
      {showNotificationModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 animate-fade">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowNotificationModal(false)} />
          <div className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6">
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <div>
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block mb-1">
                  Comunicaciones
                </span>
                <h2 className="text-xl font-black text-[#11171D] uppercase tracking-tight font-display">
                  Canales de Alerta
                </h2>
              </div>
              <button
                onClick={() => setShowNotificationModal(false)}
                className="size-9 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center transition-all"
              >
                <Icon name="close" className="!text-lg" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between p-4 bg-stone-50 rounded-2xl border border-stone-100">
                <div>
                  <p className="text-xs font-bold text-[#11171D] uppercase tracking-wide">
                    Correo Electrónico
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Confirmaciones de reserva, facturación y anuncios.
                  </p>
                </div>
                <button
                  onClick={() =>
                    handleUpdateSettings({
                      ...notificationSettings,
                      notifications: {
                        ...notificationSettings.notifications,
                        email: !notificationSettings.notifications.email
                      }
                    })
                  }
                  className={`size-10 rounded-xl flex items-center justify-center transition-all ${
                    notificationSettings.notifications.email
                      ? 'bg-[#11171D] text-[#FDE910]'
                      : 'bg-stone-200 text-stone-400'
                  }`}
                >
                  <Icon name={notificationSettings.notifications.email ? 'check' : 'close'} className="!text-base" />
                </button>
              </div>

              <div className="flex items-center justify-between p-4 bg-stone-50 rounded-2xl border border-stone-100">
                <div>
                  <p className="text-xs font-bold text-[#11171D] uppercase tracking-wide">
                    Notificaciones en Navegador
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Recordatorios de eventos de la comunidad y aperturas.
                  </p>
                </div>
                <button
                  onClick={() =>
                    handleUpdateSettings({
                      ...notificationSettings,
                      notifications: {
                        ...notificationSettings.notifications,
                        push: !notificationSettings.notifications.push
                      }
                    })
                  }
                  className={`size-10 rounded-xl flex items-center justify-center transition-all ${
                    notificationSettings.notifications.push
                      ? 'bg-[#11171D] text-[#FDE910]'
                      : 'bg-stone-200 text-stone-400'
                  }`}
                >
                  <Icon name={notificationSettings.notifications.push ? 'check' : 'close'} className="!text-base" />
                </button>
              </div>
            </div>

            <button
              onClick={() => setShowNotificationModal(false)}
              className="w-full py-3 bg-[#11171D] text-[#FDE910] rounded-xl text-xs font-black uppercase tracking-wider hover:bg-stone-800 transition-all shadow-md"
            >
              Listo
            </button>
          </div>
        </div>
      )}

      {showPaymentsModal && <PaymentsModal payments={payments} onClose={() => setShowPaymentsModal(false)} />}
    </div>
  );
};

export default Profile;

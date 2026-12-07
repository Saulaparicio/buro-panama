import React, { useState, useEffect, Suspense, lazy, useRef } from 'react';
import { HashRouter as Router, Routes, Route, Link, useLocation, Navigate, useNavigate } from 'react-router-dom';
import { useTenant } from './contexts/TenantContext';
import { canAccessModule, type ModuleKey } from './utils/rbac';
import { Toaster } from 'react-hot-toast';
import { supabase } from './supabase';
import { useTranslation } from 'react-i18next';
import { LabeledProgressIndicator } from './components/ui/LabeledProgressIndicator';
import SplashScreen from './pages/SplashScreen';
import { Transition } from './components/ui/Transition';
import { CreateNewDisclosure } from './components/ui/create-new-disclosure';
import { HugeiconsIcon } from '@hugeicons/react';
import { Icon } from './components/ui/Icon';
import { ConfirmProvider } from './components/ui/ConfirmDialog';
import { InstallPwaPrompt } from './components/ui/InstallPwaPrompt';
import {
  Award01Icon,
  Calendar04Icon,
  Flag02Icon,
  Folder01Icon,
  NoteIcon,
  TaskEdit01Icon,
} from '@hugeicons/core-free-icons';

// Lazy loaded components
const prefetchMap: Record<string, () => Promise<any>> = {
  '/app': () => import('./pages/MobileApp/MobileApp'),
  '/': () => import('./pages/Home'),
  '/reservations': () => import('./pages/Reservations'),
  '/community': () => import('./pages/Community'),
  '/benefits': () => import('./pages/Benefits'),
  '/profile': () => import('./pages/Profile'),
  '/checkin': () => import('./pages/CheckIn'),
  '/login': () => import('./pages/Login'),
  '/registro': () => import('./pages/Registro'),
  '/plans': () => import('./pages/Plans'),
  '/events': () => import('./pages/Events'),
  '/guests': () => import('./pages/Guests'),
  '/quoteview': () => import('./pages/QuoteView'),
  '/admin': () => import('./pages/Admin/AdminDashboard'),
  '/admin/add-member': () => import('./pages/Admin/AddMember'),
  '/admin/spaces': () => import('./pages/Admin/ManageSpaces'),
  '/admin/members': () => import('./pages/Admin/MemberDetail'),
  '/admin/manage-members': () => import('./pages/Admin/ManageMembers'),
  '/admin/reservations': () => import('./pages/Admin/ManageReservations'),
  '/admin/plans': () => import('./pages/Admin/ManagePlans'),
  '/admin/events': () => import('./pages/Admin/ManageEvents'),
  '/admin/inventory': () => import('./pages/Admin/ManageInventory'),
  '/admin/reports': () => import('./pages/Admin/AdminReports'),
  '/admin/guests': () => import('./pages/Admin/ManageGuests'),
  '/admin/benefits': () => import('./pages/Admin/ManageBenefits'),
  '/admin/quotes': () => import('./pages/Admin/ManageQuotes'),
  '/landing': () => import('./pages/LandingPageAlt'),
  '/admin/login': () => import('./pages/Admin/AdminLogin'),
  '/onboarding': () => import('./pages/Onboarding'),
  '/admin/settings': () => import('./pages/Admin/Settings'),
  '/reset-password': () => import('./pages/ResetPassword'),
};

const prefetchRoute = (path: string) => {
  if (prefetchMap[path]) {
    prefetchMap[path]().catch(() => {});
  }
};

const MobileApp = lazy(prefetchMap['/app']);
const Home = lazy(prefetchMap['/']);
const Reservations = lazy(prefetchMap['/reservations']);
const Community = lazy(prefetchMap['/community']);
const Benefits = lazy(prefetchMap['/benefits']);
const Profile = lazy(prefetchMap['/profile']);
const CheckIn = lazy(prefetchMap['/checkin']);
const Login = lazy(prefetchMap['/login']);
const Registro = lazy(prefetchMap['/registro']);
const Plans = lazy(prefetchMap['/plans']);
const Events = lazy(prefetchMap['/events']);
const Guests = lazy(prefetchMap['/guests']);
const QuoteView = lazy(prefetchMap['/quoteview']);
const LandingPageAlt = lazy(prefetchMap['/landing']);
const ResetPassword = lazy(prefetchMap['/reset-password']);

// Admin Components
const AdminDashboard = lazy(prefetchMap['/admin']);
const AddMember = lazy(prefetchMap['/admin/add-member']);
const ManageSpaces = lazy(prefetchMap['/admin/spaces']);
const MemberDetail = lazy(prefetchMap['/admin/members']);
const ManageMembers = lazy(prefetchMap['/admin/manage-members']);
const ManageReservations = lazy(prefetchMap['/admin/reservations']);
const ManagePlans = lazy(prefetchMap['/admin/plans']);
const ManageEvents = lazy(prefetchMap['/admin/events']);
const ManageInventory = lazy(prefetchMap['/admin/inventory']);
const AdminReports = lazy(prefetchMap['/admin/reports']);
const ManageGuests = lazy(prefetchMap['/admin/guests']);
const ManageBenefits = lazy(prefetchMap['/admin/benefits']);
const ManageQuotes = lazy(prefetchMap['/admin/quotes']);
const AdminLogin = lazy(prefetchMap['/admin/login']);
const Onboarding = lazy(prefetchMap['/onboarding']);
const Settings = lazy(prefetchMap['/admin/settings']);

// Simple Auth Context simulation
export type UserRole = 'member' | 'admin' | 'staff';

const AdminRoute: React.FC<{ children: React.ReactNode, role: UserRole, profile?: any, moduleKey?: ModuleKey }> = ({ children, role, profile, moduleKey }) => {
  const { tenant } = useTenant();
  if (role === 'member') {
    return <Navigate to="/admin/login" replace />;
  }
  if (moduleKey && profile && !canAccessModule(profile, moduleKey, 'read', tenant?.settings?.role_definitions)) {
    return <Navigate to="/admin" replace />;
  }
  return <>{children}</>;
};

const MemberRoute: React.FC<{ children: React.ReactNode, profile: any }> = ({ children, profile }) => {
  if (!profile) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

const placeholderAvatar = (name: string) => `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=11171D&color=FDE910`;

const MemberLayout: React.FC<{ children: React.ReactNode, role: UserRole, onRoleChange: (role: UserRole) => void, profile: any, darkMode: boolean, toggleDarkMode: () => void }> = ({ children, role, onRoleChange, profile, darkMode, toggleDarkMode }) => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const [memberMenuOpen, setMemberMenuOpen] = useState(false);
  const isActive = (path: string) => location.pathname === path;
  const isAdminUser = profile?.role === 'admin' || profile?.role === 'staff';

  useEffect(() => {
    setMemberMenuOpen(false);
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  useEffect(() => {
    if (!memberMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMemberMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [memberMenuOpen]);

  const handleAdminAccess = () => {
    if (isAdminUser) {
      onRoleChange('admin');
      setMemberMenuOpen(false);
      navigate('/admin');
    }
  };

  const handleMemberSignOut = async () => {
    await supabase.auth.signOut();
    setMemberMenuOpen(false);
    navigate('/login');
  };

  const allMemberRoutes = [
    { path: '/', label: 'Inicio', icon: 'grid_view', desc: 'Resumen & reservas rápidas' },
    { path: '/reservations', label: 'Reservas', icon: 'calendar_month', desc: 'Salas, oficinas y escritorios' },
    { path: '/app', label: 'Pase QR & Café', icon: 'qr_code_scanner', desc: 'Llave digital y servicios' },
    { path: '/plans', label: 'Planes', icon: 'workspace_premium', desc: 'Membresías y créditos' },
    { path: '/community', label: 'Comunidad', icon: 'groups', desc: 'Muro y directorio de socios' },
    { path: '/events', label: 'Eventos', icon: 'local_activity', desc: 'Agenda cultural y networking' },
    { path: '/benefits', label: 'Beneficios', icon: 'loyalty', desc: 'Alianzas y descuentos' },
    { path: '/guests', label: 'Invitados', icon: 'person_add', desc: 'Registro de visitas' },
    { path: '/checkin', label: 'Check-In', icon: 'verified', desc: 'Registro de entrada en sede' },
    { path: '/profile', label: 'Mi Perfil', icon: 'person', desc: 'Cuenta, pagos y seguridad' },
  ];

  const isSecondaryRouteActive = ['/community', '/events', '/benefits', '/guests', '/checkin', '/profile'].includes(location.pathname);

  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden flex flex-col bg-[#FBFBFA] text-[#11171D] selection:bg-[#FDE910] selection:text-[#11171D]">
      {/* Top Editorial Header */}
      <header className="fixed top-0 left-0 w-full h-16 sm:h-20 z-[100] px-4 sm:px-8 md:px-16 flex items-center justify-between border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
        <Link to="/" className="flex items-center gap-2.5 sm:gap-3.5 group min-w-0">
            <div className="size-9 sm:size-10 shrink-0 bg-[#11171D] text-[#FDE910] flex items-center justify-center font-black text-base sm:text-lg tracking-tighter rounded-xl group-hover:rotate-12 transition-all duration-500 shadow-sm">
               B
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-base sm:text-xl font-black uppercase tracking-[-0.04em] leading-none text-[#11171D] truncate">
                BURÓ <span className="font-light text-stone-500">PANAMÁ</span>
              </span>
              <span className="text-[11px] font-bold tracking-[0.18em] text-stone-600 uppercase mt-0.5 truncate">
                Atelier &amp; Workspace
              </span>
            </div>
        </Link>
        
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          {/* Quick Return to Admin Console for Admins/Staff */}
          {isAdminUser && (
            <button
              type="button"
              onClick={handleAdminAccess}
              className="min-h-[40px] px-3 sm:px-3.5 bg-[#11171D] hover:bg-stone-800 text-[#FDE910] rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-all cursor-pointer border-none"
            >
              <Icon name="admin_panel_settings" className="!text-sm" />
              <span className="hidden sm:inline">{t('nav_admin_panel')}</span>
              <span className="sm:hidden">Admin</span>
            </button>
          )}

          {/* Direct QR Pass Switcher on Desktop/Tablet */}
          <Link
            to="/app"
            title={t('nav_qr_pass')}
            className="hidden sm:flex min-h-[40px] px-3.5 bg-stone-100 hover:bg-stone-200 text-[#11171D] rounded-xl text-[11px] font-black uppercase tracking-wider items-center gap-1.5 transition-all"
          >
            <Icon name="qr_code_scanner" className="!text-sm" />
            <span>{t('nav_qr_pass')}</span>
          </Link>

          {/* Language Switcher */}
          <button 
            type="button"
            aria-label={i18n.language?.startsWith('en') ? 'Cambiar a Español' : 'Switch to English'}
            onClick={() => i18n.changeLanguage(i18n.language?.startsWith('en') ? 'es' : 'en')}
            className="hidden sm:inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-stone-700 hover:text-[#11171D] hover:bg-stone-100 transition-colors border-none bg-transparent cursor-pointer"
          >
            {i18n.language?.startsWith('en') ? 'ES' : 'EN'}
          </button>

          <Link to="/profile" className="flex items-center gap-2.5 group">
            <div className="text-right hidden sm:block">
              <p className="text-[11px] font-bold uppercase tracking-wider text-stone-600 leading-tight">{t('socio')}</p>
              <span className="text-xs font-bold uppercase tracking-wider text-[#11171D] leading-tight block">{profile?.name?.split(' ')[0] || t('socio')}</span>
            </div>
            <div className="size-10 rounded-xl overflow-hidden border border-stone-200 p-0.5 group-hover:scale-105 transition-transform bg-stone-50">
              <img src={profile?.avatar_url || placeholderAvatar(profile?.name || 'User')} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover rounded-lg" />
            </div>
          </Link>

          {/* Mobile Full Menu Button */}
          <button
            type="button"
            onClick={() => setMemberMenuOpen(!memberMenuOpen)}
            aria-label={memberMenuOpen ? 'Cerrar menú' : 'Abrir menú completo'}
            aria-expanded={memberMenuOpen}
            className="md:hidden size-11 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-200/80 grid place-items-center text-[#11171D] cursor-pointer transition-colors"
          >
            <Icon name={memberMenuOpen ? 'close' : 'menu'} className="!text-lg" />
          </button>
        </div>
      </header>

      {/* Mobile Full Navigation Sheet */}
      {memberMenuOpen && (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-[#11171D]/50 backdrop-blur-[2px] z-[105] md:hidden"
            onClick={() => setMemberMenuOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('nav_secondary')}
            style={{ bottom: 'calc(4rem + env(safe-area-inset-bottom))' }}
            className="fixed inset-x-0 z-[108] md:hidden bg-white rounded-t-3xl border-t border-stone-200 shadow-2xl p-5 max-h-[75dvh] overflow-y-auto space-y-4 animate-slide"
          >
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-10 rounded-xl overflow-hidden border border-stone-200 shrink-0">
                  <img src={profile?.avatar_url || placeholderAvatar(profile?.name || 'User')} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black uppercase text-[#11171D] truncate">{profile?.name || 'Socio Buró'}</p>
                  <p className="text-xs text-stone-600 truncate">{profile?.email || ''}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMemberMenuOpen(false)}
                className="size-11 rounded-full bg-stone-100 text-stone-700 grid place-items-center border-none cursor-pointer"
                aria-label="Cerrar"
              >
                <Icon name="close" className="!text-base" />
              </button>
            </div>

            {isAdminUser && (
              <button
                type="button"
                onClick={handleAdminAccess}
                className="w-full p-3.5 bg-[#11171D] text-[#FDE910] rounded-2xl flex items-center justify-between font-black text-xs uppercase tracking-wider border-none cursor-pointer shadow-md"
              >
                <span className="flex items-center gap-2.5">
                  <Icon name="admin_panel_settings" className="!text-lg" />
                  Ir a Consola de Administración
                </span>
                <Icon name="arrow_forward" className="!text-base" />
              </button>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              {allMemberRoutes.map((item) => {
                const active = isActive(item.path);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMemberMenuOpen(false)}
                    className={`p-3 rounded-2xl border flex items-start gap-2.5 transition-all ${
                      active
                        ? 'bg-[#11171D] text-white border-[#11171D] shadow-sm'
                        : 'bg-stone-50/80 hover:bg-stone-100 text-[#11171D] border-stone-200/70'
                    }`}
                  >
                    <div className={`size-8 rounded-xl flex items-center justify-center shrink-0 ${active ? 'bg-[#FDE910] text-[#11171D]' : 'bg-white text-[#11171D] border border-stone-200/80'}`}>
                      <Icon name={item.icon} className="!text-base" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-black uppercase tracking-tight leading-tight truncate">{item.label}</p>
                      <p className={`text-[10px] leading-tight mt-0.5 line-clamp-1 ${active ? 'text-stone-300' : 'text-stone-500'}`}>{item.desc}</p>
                    </div>
                  </Link>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => i18n.changeLanguage(i18n.language === 'es' ? 'en' : 'es')}
                className="flex-1 py-2.5 rounded-xl bg-stone-100 text-[#11171D] text-[11px] font-black uppercase tracking-wider border-none cursor-pointer"
              >
                Idioma: {i18n.language === 'es' ? 'Español' : 'English'}
              </button>
              <button
                type="button"
                onClick={handleMemberSignOut}
                className="px-4 py-2.5 rounded-xl bg-rose-50 text-rose-700 text-[11px] font-black uppercase tracking-wider border border-rose-200/70 cursor-pointer flex items-center gap-1.5"
              >
                <Icon name="logout" className="!text-sm" />
                Salir
              </button>
            </div>
          </div>
        </>
      )}

      <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-8 md:px-16 lg:px-24 pt-20 sm:pt-24 pb-24 md:pb-36">
        <Transition key={location.key} direction="right" type="curved" introDuration={0.3}>
          {children}
        </Transition>
      </main>

      {/* Mobile Native Docked Bottom Tab Bar (< 768px) */}
      <nav
        aria-label="Navegación principal móvil"
        className="md:hidden fixed bottom-0 inset-x-0 z-[110] bg-white/95 backdrop-blur-2xl border-t border-stone-200/90 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] px-1"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="h-16 flex items-center justify-around">
          {[
            { path: '/', label: 'Inicio', icon: 'grid_view' },
            { path: '/reservations', label: 'Reservas', icon: 'calendar_month' },
            { path: '/app', label: 'Pase QR', icon: 'qr_code_scanner', highlight: true },
            { path: '/plans', label: 'Planes', icon: 'workspace_premium' },
          ].map((tab) => {
            const active = isActive(tab.path) && !memberMenuOpen;
            return (
              <Link
                key={tab.path}
                to={tab.path}
                aria-current={active ? 'page' : undefined}
                onClick={() => setMemberMenuOpen(false)}
                className={`flex-1 h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-[#11171D]' : 'text-stone-600 hover:text-[#11171D]'
                }`}
              >
                <div className={`px-3 py-1 rounded-xl flex items-center justify-center transition-all ${
                  tab.highlight
                    ? 'bg-[#11171D] text-[#FDE910] shadow-sm'
                    : active
                      ? 'bg-[#FDE910] text-[#11171D]'
                      : 'bg-transparent'
                }`}>
                  <Icon name={tab.icon} className="!text-[20px]" />
                </div>
                <span className={`text-[11px] tracking-tight ${active || tab.highlight ? 'font-black text-[#11171D]' : 'font-semibold text-stone-600'}`}>
                  {tab.label}
                </span>
              </Link>
            );
          })}

          <button
            type="button"
            aria-expanded={memberMenuOpen}
            onClick={() => setMemberMenuOpen(!memberMenuOpen)}
            className={`flex-1 h-full flex flex-col items-center justify-center gap-0.5 bg-transparent border-none cursor-pointer transition-colors ${
              memberMenuOpen || isSecondaryRouteActive ? 'text-[#11171D]' : 'text-stone-600'
            }`}
          >
            <div className={`px-3 py-1 rounded-xl flex items-center justify-center transition-all ${
              memberMenuOpen || isSecondaryRouteActive ? 'bg-[#FDE910] text-[#11171D]' : 'bg-transparent'
            }`}>
              <Icon name={memberMenuOpen ? 'close' : 'widgets'} className="!text-[20px]" />
            </div>
            <span className={`text-[11px] tracking-tight ${memberMenuOpen || isSecondaryRouteActive ? 'font-black text-[#11171D]' : 'font-semibold text-stone-600'}`}>
              {t('nav_more')}
            </span>
          </button>
        </div>
      </nav>

      {/* Desktop Floating Architecture Nav (>= 768px, safe scroll on narrow tablets) */}
      <nav
        aria-label="Navegación principal"
        className="hidden md:flex fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] max-w-[calc(100vw-2rem)] overflow-x-auto no-scrollbar px-2 py-1.5 bg-[#11171D]/95 backdrop-blur-xl rounded-2xl border border-white/10 shadow-2xl items-center gap-1 transition-all duration-300"
      >
        {[
          { path: '/', label: t('home', 'INICIO'), icon: 'grid_view' },
          { path: '/reservations', label: t('reservations', 'RESERVAS'), icon: 'calendar_month' },
          { path: '/community', label: t('nav_community', 'COMUNIDAD'), icon: 'groups' },
          { path: '/events', label: t('events', 'EVENTOS'), icon: 'local_activity' },
          { path: '/plans', label: t('nav_plans', 'PLANES'), icon: 'workspace_premium' },
          { path: '/benefits', label: t('nav_benefits', 'BENEFICIOS'), icon: 'loyalty' },
          { path: '/guests', label: t('nav_guests', 'INVITADOS'), icon: 'person_add' },
        ].map((item) => (
          <Link 
            key={item.path} 
            to={item.path}
            aria-current={isActive(item.path) ? 'page' : undefined}
            onMouseEnter={() => prefetchRoute(item.path)}
            className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl transition-all duration-300 shrink-0 ${isActive(item.path) ? 'bg-[#FDE910] text-[#11171D] font-black shadow-sm' : 'text-stone-300 hover:text-white hover:bg-white/10'}`}
          >
            <Icon name={item.icon} className="!text-lg shrink-0" />
            <span className="text-[11px] font-extrabold uppercase tracking-wider whitespace-nowrap">{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
};


const AdminLayout: React.FC<{ children: React.ReactNode, profile: any, darkMode: boolean, toggleDarkMode: () => void, role: UserRole, onRoleChange: (role: UserRole) => void }> = ({ children, profile, darkMode, toggleDarkMode, role, onRoleChange }) => {
  const { t, i18n } = useTranslation();
  const { tenant } = useTenant();
  const location = useLocation();
  const navigate = useNavigate();
  const [showQuickActions, setShowQuickActions] = useState(false);
  const quickActionsRef = useRef<HTMLDivElement>(null);
  const adminMainRef = useRef<HTMLElement>(null);
  
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState('');
  const collapsed = isCollapsed && !mobileMenuOpen;

  const isAdminActive = (path: string) => location.pathname === path;

  useEffect(() => {
    setMobileMenuOpen(false);
    adminMainRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);

  const handleLogout = () => {
    onRoleChange('member');
    navigate('/');
  };

  const navItems: { path: string; labelKey: string; label: string; icon: string; moduleKey: ModuleKey; adminOnly: boolean; category: string }[] = [
    { path: '/admin', labelKey: 'nav_dashboard', label: 'DASHBOARD', icon: 'dashboard', moduleKey: 'dashboard', adminOnly: false, category: 'PRINCIPAL' },
    { path: '/admin/members', labelKey: 'nav_members', label: 'CLIENTES', icon: 'groups', moduleKey: 'members', adminOnly: false, category: 'COMUNIDAD' },
    { path: '/admin/reservations', labelKey: 'nav_reservations', label: 'RESERVAS', icon: 'calendar_month', moduleKey: 'reservations', adminOnly: false, category: 'OPERACIONES' },
    { path: '/admin/spaces', labelKey: 'nav_spaces', label: 'ESPACIOS', icon: 'other_houses', moduleKey: 'spaces', adminOnly: false, category: 'OPERACIONES' },
    { path: '/admin/plans', labelKey: 'nav_plans', label: 'PLANES', icon: 'card_membership', moduleKey: 'plans', adminOnly: true, category: 'OPERACIONES' },
    { path: '/admin/events', labelKey: 'nav_events', label: 'EVENTOS', icon: 'local_activity', moduleKey: 'events', adminOnly: false, category: 'OPERACIONES' },
    { path: '/admin/inventory', labelKey: 'nav_inventory', label: 'INVENTARIO', icon: 'inventory_2', moduleKey: 'inventory', adminOnly: false, category: 'OPERACIONES' },
    { path: '/admin/reports', labelKey: 'nav_reports', label: 'ESTADÍSTICAS', icon: 'analytics', moduleKey: 'reports', adminOnly: true, category: 'ANÁLISIS Y CONFIGURACIÓN' },
    { path: '/admin/quotes', labelKey: 'nav_quotes', label: 'COTIZACIONES', icon: 'request_quote', moduleKey: 'quotes', adminOnly: false, category: 'ANÁLISIS Y CONFIGURACIÓN' },
    { path: '/admin/settings', labelKey: 'nav_settings', label: 'CONFIGURACIÓN', icon: 'settings', moduleKey: 'settings', adminOnly: true, category: 'ANÁLISIS Y CONFIGURACIÓN' },
  ].filter(item =>
    profile
      ? canAccessModule(profile, item.moduleKey, 'read', tenant?.settings?.role_definitions)
      : (!item.adminOnly || role === 'admin')
  );

  const filteredNavItems = navItems.filter(item => t(item.labelKey, item.label).toLowerCase().includes(sidebarSearch.toLowerCase()));

  // Get unique categories for rendering
  const categories = Array.from(new Set(filteredNavItems.map(item => item.category)));

  const getPageTitle = () => {
    const currentItem = navItems.find(item => isAdminActive(item.path));
    return currentItem ? t(currentItem.labelKey, currentItem.label) : t('administration', 'ADMINISTRACIÓN');
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (quickActionsRef.current && !quickActionsRef.current.contains(event.target as Node)) {
        setShowQuickActions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isSecondaryAdminRoute = ['/admin/plans', '/admin/events', '/admin/inventory', '/admin/reports', '/admin/quotes', '/admin/settings', '/admin/add-member'].some(p => location.pathname.startsWith(p));

  return (
    <div className="min-h-[100dvh] bg-[#FBFBFA] flex selection:bg-[#FDE910] selection:text-[#11171D]">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-[140] lg:hidden transition-opacity"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Architectural Style (Drawer on mobile, Sticky on desktop) */}
      <aside
        className={`h-[100dvh] fixed inset-y-0 left-0 z-[150] lg:sticky lg:top-0 lg:z-10 bg-[#11171D] text-white/80 py-4 lg:py-6 px-4 flex flex-col shrink-0 shadow-2xl border-r border-white/5 transition-all duration-300 ease-in-out w-[280px] ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:w-[88px]' : 'lg:w-[280px]'}`}
      >
         <div className="flex flex-col h-full overflow-hidden">
           {/* Header / Logo */}
           <div className="flex items-center justify-between px-1 mb-4 lg:mb-7 min-h-[40px]">
             <Link to="/admin" onClick={() => setMobileMenuOpen(false)} className={`flex items-center gap-3 overflow-hidden transition-opacity duration-300 ${collapsed ? 'hidden opacity-0' : 'opacity-100'}`}>
                {(tenant as any)?.settings?.logo_url ? (
                  <div className="flex-shrink-0 grid place-items-center size-10 bg-white rounded-xl shadow-md overflow-hidden p-1">
                    <img src={(tenant as any).settings.logo_url} alt="Logo" className="w-full h-full object-contain" />
                  </div>
                ) : (
                  <div className="flex-shrink-0 grid place-items-center size-10 bg-[#FDE910] rounded-xl text-[#11171D] font-black text-lg shadow-md">
                    B
                  </div>
                )}
                <div className="flex flex-col">
                    <span className="text-[14px] font-black uppercase tracking-tight text-white leading-tight whitespace-nowrap overflow-hidden text-ellipsis max-w-[170px] font-display">{tenant?.name || 'BURÓ PANAMÁ'}</span>
                    <span className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-[#FDE910]">Centro de Control</span>
                </div>
             </Link>
             
             <button 
               onClick={() => mobileMenuOpen ? setMobileMenuOpen(false) : setIsCollapsed(!isCollapsed)}
               className={`flex-shrink-0 grid place-items-center size-10 rounded-xl bg-[#1A222B] text-white/70 hover:text-[#FDE910] hover:bg-white/10 transition-colors border border-white/10 cursor-pointer ${collapsed ? 'mx-auto' : ''}`}
               aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Alternar barra lateral'}
             >
               <Icon name={mobileMenuOpen ? 'close' : (collapsed ? 'menu' : 'panel_left')} className="!text-[20px]" />
             </button>
           </div>

           {/* Search */}
           <div className={`relative flex items-center gap-2.5 h-[40px] px-3 mb-4 lg:mb-6 border rounded-xl bg-[#1A222B] border-white/10 text-white/50 transition-opacity duration-300 ${collapsed ? 'opacity-0 pointer-events-none hidden' : 'opacity-100'}`}>
             <Icon name="search" className="!text-[18px]" />
             <input 
               type="text" 
               placeholder="Buscar módulo..." 
               value={sidebarSearch}
               onChange={(e) => setSidebarSearch(e.target.value)}
               className="flex-1 min-w-0 bg-transparent border-none outline-none text-[13px] text-white placeholder-white/40" 
             />
           </div>

           {/* Nav */}
           <nav className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain pb-2 custom-scrollbar">
              <div className="space-y-1">
                {filteredNavItems.map((item) => {
                   const isActive = isAdminActive(item.path);
                   return (
                       <Link
                          key={item.path}
                          to={item.path}
                          onClick={() => setMobileMenuOpen(false)}
                          onMouseEnter={() => prefetchRoute(item.path)}
                          title={collapsed ? t(item.labelKey, item.label) : undefined}
                          className={`flex items-center gap-3.5 h-[38px] lg:h-[42px] rounded-xl px-3 transition-all duration-200 cursor-pointer group ${isActive ? 'bg-[#FDE910] text-[#11171D] shadow-md font-extrabold' : 'text-white/70 hover:bg-white/5 hover:text-white'} ${collapsed ? 'justify-center' : 'w-full'}`}
                       >
                          <Icon name={item.icon} className={`!text-[19px] flex-shrink-0 transition-colors ${isActive ? 'text-[#11171D]' : 'text-white/55 group-hover:text-white'}`} />
                          <span className={`text-[13px] whitespace-nowrap transition-opacity duration-300 ${isActive ? 'font-extrabold' : 'font-medium'} ${collapsed ? 'opacity-0 w-0 hidden' : 'opacity-100 flex-1 overflow-hidden text-ellipsis'}`}>{t(item.labelKey, item.label)}</span>
                       </Link>
                   );
                 })}
              </div>

              {/* Switch to Member Portal Link */}
              {!collapsed && (
                <div className="pt-2 border-t border-white/10 mt-2">
                  <Link
                    to="/"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 h-[40px] rounded-xl px-3 text-xs font-bold text-white/60 hover:text-[#FDE910] hover:bg-white/5 transition-colors"
                  >
                    <Icon name="storefront" className="!text-[18px]" />
                    <span>Ver Portal de Socios</span>
                  </Link>
                </div>
              )}
           </nav>

           {/* Profile & Logout */}
           <div className="mt-auto pt-3 border-t border-white/10">
             <div className={`flex items-center gap-3 p-2 rounded-2xl bg-[#1A222B] border border-white/5 transition-all duration-300 ${collapsed ? 'flex-col justify-center' : 'hover:border-white/15'}`}>
                <Link to="/profile" onClick={() => setMobileMenuOpen(false)} className="flex-shrink-0 size-9 rounded-full overflow-hidden border border-[#FDE910]/40">
                   <img src={profile?.avatar_url || placeholderAvatar('Admin')} className="w-full h-full object-cover rounded-full" alt="Admin" />
                </Link>
                <div className={`flex-1 min-w-0 transition-opacity duration-300 ${collapsed ? 'hidden opacity-0' : 'opacity-100'}`}>
                   <p className="text-[12px] font-bold truncate text-white">{profile?.name?.split(' ')[0] || 'Admin'}</p>
                   <p className="text-[10px] font-medium text-white/50 truncate">Súper Admin • Buró</p>
                </div>
                <button 
                  onClick={handleLogout}
                  title="Salir a vista socio"
                  className={`flex-shrink-0 grid place-items-center size-8 rounded-lg text-white/50 hover:text-rose-400 hover:bg-rose-500/10 transition-colors border-none bg-transparent cursor-pointer ${collapsed ? 'mt-2' : ''}`}
                >
                   <Icon name="logout" className="!text-[18px]" />
                </button>
             </div>
           </div>
         </div>
      </aside>

      {/* Admin Content Area */}
      <div className="flex-1 min-w-0 h-[100dvh] flex flex-col bg-[#FBFBFA] relative">
         {/* SaaS Top Bar */}
         <header className="h-15 sm:h-20 bg-white border-b border-stone-200/80 px-3.5 sm:px-6 lg:px-10 flex items-center justify-between gap-2.5 shrink-0">
            <div className="flex items-center gap-2.5 sm:gap-5 min-w-0">
                <button
                  onClick={() => setMobileMenuOpen(true)}
                  className="lg:hidden flex-shrink-0 grid place-items-center size-9 sm:size-10 rounded-xl bg-stone-100 text-[#11171D] hover:bg-stone-200 transition-colors border border-stone-200/80 cursor-pointer"
                  aria-label="Abrir menú de navegación"
                >
                  <Icon name="menu" className="!text-[20px]" />
                </button>
                <h1 className="text-base sm:text-xl font-black text-[#11171D] tracking-tight uppercase font-display truncate">{getPageTitle()}</h1>
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-2 sm:gap-4 lg:gap-5 shrink-0">
                <button
                  type="button"
                  onClick={() => i18n.changeLanguage(i18n.language === 'es' ? 'en' : 'es')}
                  aria-label="Cambiar idioma"
                  className="min-h-[40px] px-2.5 rounded-xl text-xs font-bold text-stone-600 hover:text-[#11171D] hover:bg-stone-100 transition-colors border-none bg-transparent cursor-pointer uppercase tracking-wider"
                >
                  {i18n.language === 'es' ? 'EN' : 'ES'}
                </button>

                {/* Quick Actions Menu */}
                <div className="relative z-30">
                    <CreateNewDisclosure 
                      items={[
                        { icon: <HugeiconsIcon icon={Calendar04Icon} size={28} strokeWidth={1.5} />, label: "Reserva", path: "/admin/reservations" },
                        { icon: <HugeiconsIcon icon={TaskEdit01Icon} size={28} strokeWidth={1.5} />, label: "Cotización", path: "/admin/quotes" },
                        { icon: <HugeiconsIcon icon={NoteIcon} size={28} strokeWidth={1.5} />, label: "Evento", path: "/admin/events" },
                        { icon: <HugeiconsIcon icon={Award01Icon} size={28} strokeWidth={1.5} />, label: "Cliente", path: "/admin/add-member" },
                        { icon: <HugeiconsIcon icon={Folder01Icon} size={28} strokeWidth={1.5} />, label: "Espacio", path: "/admin/spaces" },
                        { icon: <HugeiconsIcon icon={NoteIcon} size={28} strokeWidth={1.5} />, label: "Activo / Stock", path: "/admin/inventory" },
                        { icon: <HugeiconsIcon icon={Flag02Icon} size={28} strokeWidth={1.5} />, label: "Plan", path: "/admin/plans" },
                      ]}
                      initialOpen={false}
                    />
                </div>
            </div>
         </header>

         <main ref={adminMainRef} className="flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain">
            <Transition key={location.key} direction="right" type="curved" introDuration={0.3}>
                <div className="max-w-[1500px] mx-auto px-3 sm:px-6 lg:px-10 pt-4 sm:pt-6 lg:pt-10 pb-24 lg:pb-10">
                   {children}
                </div>
            </Transition>
         </main>

         {/* Mobile Admin Bottom Executive Dock (< 1024px) */}
         <nav
           aria-label="Navegación rápida de administración"
           className="lg:hidden fixed bottom-0 inset-x-0 z-[130] px-3 pb-2 pointer-events-none"
           style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
         >
           <div className="pointer-events-auto h-16 bg-[#11171D]/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl px-1.5 flex items-center justify-around">
             {[
               { path: '/admin', label: 'Inicio', icon: 'dashboard', moduleKey: 'dashboard' as ModuleKey },
               { path: '/admin/reservations', label: 'Agenda', icon: 'calendar_month', moduleKey: 'reservations' as ModuleKey },
               { path: '/admin/members', label: 'Socios', icon: 'groups', moduleKey: 'members' as ModuleKey },
               { path: '/admin/spaces', label: 'Espacios', icon: 'other_houses', moduleKey: 'spaces' as ModuleKey },
             ].filter(tab => !profile || canAccessModule(profile, tab.moduleKey, 'read', tenant?.settings?.role_definitions)).map((tab) => {
               const active = isAdminActive(tab.path) && !mobileMenuOpen;
               return (
                 <Link
                   key={tab.path}
                   to={tab.path}
                   onClick={() => setMobileMenuOpen(false)}
                   className={`flex-1 h-12 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all ${
                     active ? 'bg-[#FDE910] text-[#11171D] shadow-sm' : 'text-white/65 hover:text-white'
                   }`}
                 >
                   <Icon name={tab.icon} className="!text-[19px]" />
                   <span className={`text-[10px] tracking-tight ${active ? 'font-black text-[#11171D]' : 'font-semibold text-white/70'}`}>
                     {tab.label}
                   </span>
                 </Link>
               );
             })}

             <button
               type="button"
               onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
               className={`flex-1 h-12 rounded-xl flex flex-col items-center justify-center gap-0.5 border-none cursor-pointer transition-all ${
                 mobileMenuOpen || isSecondaryAdminRoute ? 'bg-[#FDE910] text-[#11171D] shadow-sm' : 'bg-transparent text-white/65 hover:text-white'
               }`}
             >
               <Icon name={mobileMenuOpen ? 'close' : 'widgets'} className="!text-[19px]" />
               <span className={`text-[10px] tracking-tight ${mobileMenuOpen || isSecondaryAdminRoute ? 'font-black text-[#11171D]' : 'font-semibold text-white/70'}`}>
                 Más
               </span>
             </button>
           </div>
         </nav>
      </div>
    </div>
  );
};


const App: React.FC = () => {
  const [userRole, setUserRole] = useState<UserRole>('member');
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('theme') === 'dark';
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    fetchProfile().then(() => setLoading(false));

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        fetchProfile();
      } else if (event === 'SIGNED_OUT') {
        setProfile(null);
        setUserRole('member');
      }

      if (event === 'PASSWORD_RECOVERY') {
        window.location.hash = '/reset-password';
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
        setProfile(data);
        if (data?.role) setUserRole(data.role as UserRole);
      }
    } catch (err) {
      console.error("Error fetching profile:", err);
    }
  };

  const toggleRole = (role: UserRole) => {
    if (role === 'admin' && profile?.role !== 'admin' && profile?.role !== 'staff') {
      console.warn('Unauthorized role change attempt blocked');
      return;
    }
    setUserRole(role);
  };
  const toggleDarkMode = () => setDarkMode(!darkMode);

  // If loading is true, we just return null or a small loader so it doesn't flash
  if (loading) return null;

  return (
    <ConfirmProvider>
    <Router>
      <Suspense fallback={
        <div className="min-h-screen flex flex-col items-center justify-center gap-8 bg-white dark:bg-buro-black transition-colors duration-1000">
          <LabeledProgressIndicator 
            labels={['Cargando módulos...', 'Inicializando interfaz...', 'Obteniendo datos...']} 
            intervalMs={800} 
          />
        </div>
      }>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<Registro />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/admin/login" element={<AdminLogin onLoginSuccess={(role) => setUserRole(role)} />} />
          <Route path="/onboarding" element={<Onboarding />} />

          <Route path="/app" element={<MobileApp />} />
          <Route path="/" element={profile ? (
            <MemberLayout role={userRole} onRoleChange={toggleRole} profile={profile} darkMode={darkMode} toggleDarkMode={toggleDarkMode}>
              <Home profile={profile} />
            </MemberLayout>
          ) : (
            <LandingPageAlt />
          )} />
          <Route path="/home" element={
            <MemberRoute profile={profile}>
              <MemberLayout role={userRole} onRoleChange={toggleRole} profile={profile} darkMode={darkMode} toggleDarkMode={toggleDarkMode}>
                <Home profile={profile} />
              </MemberLayout>
            </MemberRoute>
          } />
          <Route path="/reservations" element={<MemberRoute profile={profile}><MemberLayout role={userRole} onRoleChange={toggleRole} profile={profile} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><Reservations role={userRole} /></MemberLayout></MemberRoute>} />
          <Route path="/community" element={<MemberRoute profile={profile}><MemberLayout role={userRole} onRoleChange={toggleRole} profile={profile} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><Community /></MemberLayout></MemberRoute>} />
          <Route path="/events" element={<MemberRoute profile={profile}><MemberLayout role={userRole} onRoleChange={toggleRole} profile={profile} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><Events /></MemberLayout></MemberRoute>} />
          <Route path="/benefits" element={<MemberRoute profile={profile}><MemberLayout role={userRole} onRoleChange={toggleRole} profile={profile} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><Benefits /></MemberLayout></MemberRoute>} />
          <Route path="/profile" element={<MemberRoute profile={profile}><MemberLayout role={userRole} onRoleChange={toggleRole} profile={profile} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><Profile role={userRole} onRoleChange={toggleRole} /></MemberLayout></MemberRoute>} />
          <Route path="/plans" element={<MemberRoute profile={profile}><MemberLayout role={userRole} onRoleChange={toggleRole} profile={profile} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><Plans /></MemberLayout></MemberRoute>} />
          <Route path="/guests" element={<MemberRoute profile={profile}><MemberLayout role={userRole} onRoleChange={toggleRole} profile={profile} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><Guests /></MemberLayout></MemberRoute>} />
          <Route path="/checkin" element={<MemberRoute profile={profile}><CheckIn /></MemberRoute>} />
          <Route path="/quote/:id" element={<QuoteView />} />

          <Route path="/admin" element={<AdminRoute role={userRole} profile={profile} moduleKey="dashboard"><AdminLayout profile={profile} role={userRole} onRoleChange={toggleRole} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><AdminDashboard /></AdminLayout></AdminRoute>} />
          <Route path="/admin/add-member" element={<AdminRoute role={userRole} profile={profile} moduleKey="members"><AdminLayout profile={profile} role={userRole} onRoleChange={toggleRole} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><AddMember /></AdminLayout></AdminRoute>} />
          <Route path="/admin/spaces" element={<AdminRoute role={userRole} profile={profile} moduleKey="spaces"><AdminLayout profile={profile} role={userRole} onRoleChange={toggleRole} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><ManageSpaces /></AdminLayout></AdminRoute>} />
          <Route path="/admin/members" element={<AdminRoute role={userRole} profile={profile} moduleKey="members"><AdminLayout profile={profile} role={userRole} onRoleChange={toggleRole} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><ManageMembers /></AdminLayout></AdminRoute>} />
          <Route path="/admin/reservations" element={<AdminRoute role={userRole} profile={profile} moduleKey="reservations"><AdminLayout profile={profile} role={userRole} onRoleChange={toggleRole} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><ManageReservations /></AdminLayout></AdminRoute>} />
          <Route path="/admin/plans" element={<AdminRoute role={userRole} profile={profile} moduleKey="plans"><AdminLayout profile={profile} role={userRole} onRoleChange={toggleRole} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><ManagePlans /></AdminLayout></AdminRoute>} />
          <Route path="/admin/events" element={<AdminRoute role={userRole} profile={profile} moduleKey="events"><AdminLayout profile={profile} role={userRole} onRoleChange={toggleRole} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><ManageEvents /></AdminLayout></AdminRoute>} />
          <Route path="/admin/inventory" element={<AdminRoute role={userRole} profile={profile} moduleKey="inventory"><AdminLayout profile={profile} role={userRole} onRoleChange={toggleRole} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><ManageInventory /></AdminLayout></AdminRoute>} />
          <Route path="/admin/benefits" element={<AdminRoute role={userRole} profile={profile} moduleKey="members"><AdminLayout profile={profile} role={userRole} onRoleChange={toggleRole} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><ManageBenefits /></AdminLayout></AdminRoute>} />
          <Route path="/admin/reports" element={<AdminRoute role={userRole} profile={profile} moduleKey="reports"><AdminLayout profile={profile} role={userRole} onRoleChange={toggleRole} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><AdminReports /></AdminLayout></AdminRoute>} />
          <Route path="/admin/guests" element={<AdminRoute role={userRole} profile={profile} moduleKey="reservations"><AdminLayout profile={profile} role={userRole} onRoleChange={toggleRole} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><ManageGuests /></AdminLayout></AdminRoute>} />
          <Route path="/admin/quotes" element={<AdminRoute role={userRole} profile={profile} moduleKey="quotes"><AdminLayout profile={profile} role={userRole} onRoleChange={toggleRole} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><ManageQuotes /></AdminLayout></AdminRoute>} />
          <Route path="/admin/settings" element={<AdminRoute role={userRole} profile={profile} moduleKey="settings"><AdminLayout profile={profile} role={userRole} onRoleChange={toggleRole} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><Settings profile={profile} /></AdminLayout></AdminRoute>} />
          <Route path="/admin/members/:id" element={<AdminRoute role={userRole} profile={profile} moduleKey="members"><AdminLayout profile={profile} role={userRole} onRoleChange={toggleRole} darkMode={darkMode} toggleDarkMode={toggleDarkMode}><MemberDetail /></AdminLayout></AdminRoute>} />
          <Route path="/landing" element={<LandingPageAlt />} />
          <Route path="/welcome" element={<SplashScreen />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Toaster position="top-right" />
      <InstallPwaPrompt />
    </Router>
    </ConfirmProvider>
  );
};

export default App;

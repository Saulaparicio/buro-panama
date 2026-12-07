import React, { useState, useEffect } from 'react';
import { supabase, signUpWithoutSessionSwitch, signInWithoutSessionSwitch, sendAlertEmail } from '../../supabase';
import { useTenant } from '../../contexts/TenantContext';
import { toast } from 'react-hot-toast';
import confetti from 'canvas-confetti';
import { Icon } from '../../components/ui/Icon';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { LabeledProgressIndicator } from '../../components/ui/LabeledProgressIndicator';
import {
    DEFAULT_ROLES,
    mergeRolesWithDefaults,
    isSuperAdmin,
    canAccessModule,
    type SystemRoleKey,
    type ModulePermission,
    type RoleDefinition,
} from '../../utils/rbac';

export type { SystemRoleKey, ModulePermission, RoleDefinition };

export interface VenueLocation {
    id: string;
    name: string;
    subname: string;
    address: string;
    phone: string;
    hours: string;
    capacity: number;
    wifiSsid: string;
    wifiPassword: string;
    active: boolean;
}

export interface BookingPolicies {
    minAdvanceHours: number;
    freeCancellationHours: number;
    noShowBufferMinutes: number;
    maxContinuousHours: number;
    autoReminder1h: boolean;
    guestCheckinAlert: boolean;
}

export interface BillingSettings {
    legalName: string;
    ruc: string;
    dv: string;
    itbmsRate: number;
    fiscalAddress: string;
    bankName: string;
    accountType: string;
    accountNumber: string;
    paymentTerms: string;
}

export interface StaffMember {
    id: string;
    name: string;
    email: string;
    role: SystemRoleKey;
    venue: string;
    active: boolean;
}

export interface AdminUser {
    id: string;
    name: string;
    email: string;
    phone?: string;
    role: 'admin' | 'staff';
    adminRoleKey: SystemRoleKey;
    venue: string;
    status: 'active' | 'suspended';
    created_at?: string;
}

const systemModules = [
    { key: 'dashboard', label: 'Dashboard & Analítica', icon: 'dashboard', category: 'PRINCIPAL' },
    { key: 'members', label: 'Clientes & Socios', icon: 'groups', category: 'COMUNIDAD' },
    { key: 'reservations', label: 'Reservas de Salas & Ateliers', icon: 'calendar_month', category: 'OPERACIONES' },
    { key: 'spaces', label: 'Gestión de Espacios', icon: 'other_houses', category: 'OPERACIONES' },
    { key: 'plans', label: 'Membresías & Planes', icon: 'card_membership', category: 'OPERACIONES' },
    { key: 'events', label: 'Eventos & Talleres', icon: 'local_activity', category: 'OPERACIONES' },
    { key: 'inventory', label: 'Inventario de Activos & Stock', icon: 'inventory_2', category: 'OPERACIONES' },
    { key: 'reports', label: 'Reportes & Finanzas', icon: 'analytics', category: 'FINANZAS' },
    { key: 'quotes', label: 'Cotizaciones Comerciales', icon: 'request_quote', category: 'FINANZAS' },
    { key: 'settings', label: 'Configuración Global', icon: 'settings', category: 'SISTEMA' },
];

const defaultRoles: RoleDefinition[] = DEFAULT_ROLES;

const defaultStaff: StaffMember[] = [
    {
        id: 'staff-1',
        name: 'Workspace Admin',
        email: 'workspace_admin@buropanama.com',
        role: 'superadmin',
        venue: 'Todas las Sedes',
        active: true
    },
    {
        id: 'staff-2',
        name: 'Coordinador Casco',
        email: 'cm.casco@buropanama.com',
        role: 'community_manager',
        venue: 'Sede Casco Antiguo',
        active: true
    },
    {
        id: 'staff-3',
        name: 'Recepción Costa del Este',
        email: 'recepcion.cde@buropanama.com',
        role: 'reception',
        venue: 'Sede Costa del Este',
        active: true
    },
    {
        id: 'staff-4',
        name: 'Oficina Contable',
        email: 'contabilidad@buropanama.com',
        role: 'finance',
        venue: 'Todas las Sedes',
        active: true
    }
];

const defaultVenues: VenueLocation[] = [
    {
        id: 'casco-antiguo',
        name: 'Sede Casco Antiguo',
        subname: 'Plaza Herrera • Sala 04',
        address: 'Plaza Herrera, Casco Antiguo, Ciudad de Panamá',
        phone: '+507 830-2876',
        hours: 'Lun - Sáb: 7:00 AM - 10:00 PM',
        capacity: 65,
        wifiSsid: 'Buro-CascoAntiguo-5G',
        wifiPassword: 'BuroCascoVIP2026',
        active: true
    },
    {
        id: 'costa-del-este',
        name: 'Sede Costa del Este',
        subname: 'Atelier Torre Financial • MMG Tower',
        address: 'Av. Paseo del Mar, MMG Tower, Piso 18, Costa del Este',
        phone: '+507 830-2877',
        hours: '24/7 Acceso Biométrico / Socios',
        capacity: 120,
        wifiSsid: 'Buro-CostaDelEste-HighSpeed',
        wifiPassword: 'BuroCdeElite2026',
        active: true
    }
];

const defaultPolicies: BookingPolicies = {
    minAdvanceHours: 1,
    freeCancellationHours: 2,
    noShowBufferMinutes: 15,
    maxContinuousHours: 4,
    autoReminder1h: true,
    guestCheckinAlert: true
};

const defaultBilling: BillingSettings = {
    legalName: 'BURÓ PANAMÁ ENTERPRISE CORP.',
    ruc: '155729182-2-2024',
    dv: '84',
    itbmsRate: 7,
    fiscalAddress: 'Plaza Herrera, Calle 9na y Av. A, Casco Antiguo, Panamá',
    bankName: 'Banco General Panamá',
    accountType: 'Cuenta Corriente Comercial',
    accountNumber: '03-01-01-123456-7',
    paymentTerms: 'Anticipo del 50% para eventos de jornada completa. Facturación neta a 15 días en membresías corporativas y sobreconsumos.'
};

interface SettingsProps {
    profile?: any;
}

const Settings: React.FC<SettingsProps> = ({ profile }) => {
    const { tenant } = useTenant();
    const confirmAction = useConfirm();
    const [activeTab, setActiveTab] = useState<'general' | 'locations' | 'policies' | 'billing' | 'roles' | 'admins' | 'smtp'>('general');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [testing, setTesting] = useState(false);
    const [verifyingSmtp, setVerifyingSmtp] = useState(false);
    const [smtpVerifiedStatus, setSmtpVerifiedStatus] = useState<'idle' | 'ok' | 'error'>('idle');
    const [testEmail, setTestEmail] = useState('');
    const [testTemplateType, setTestTemplateType] = useState<'alert' | 'quote' | 'reservation' | 'rsvp' | 'all'>('all');
    const [showTestModal, setShowTestModal] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    // Roles & Staff State
    const [roles, setRoles] = useState<RoleDefinition[]>(defaultRoles);
    const [selectedRoleKey, setSelectedRoleKey] = useState<SystemRoleKey>('community_manager');
    const [staffList, setStaffList] = useState<StaffMember[]>(defaultStaff);
    const [showInviteModal, setShowInviteModal] = useState(false);
    const [newStaffMember, setNewStaffMember] = useState({
        name: '',
        email: '',
        role: 'community_manager' as SystemRoleKey,
        venue: 'Sede Casco Antiguo'
    });

    // Admin Users State
    const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
    const [showAddAdminModal, setShowAddAdminModal] = useState(false);
    const [newAdminForm, setNewAdminForm] = useState({
        name: '',
        email: '',
        role: 'superadmin' as SystemRoleKey,
        venue: 'Todas las Sedes',
        password: ''
    });

    // Form states
    const [generalData, setGeneralData] = useState({
        name: '',
        brandColor: '#FDE910',
        logoUrl: ''
    });

    const [locations, setLocations] = useState<VenueLocation[]>(defaultVenues);
    const [policies, setPolicies] = useState<BookingPolicies>(defaultPolicies);
    const [billing, setBilling] = useState<BillingSettings>(defaultBilling);

    const [smtpData, setSmtpData] = useState({
        host: '',
        port: 587,
        username: '',
        password: '',
        senderEmail: '',
        senderName: ''
    });

    useEffect(() => {
        if (tenant) {
            loadSettings();
        }
    }, [tenant]);

    const loadSettings = async () => {
        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('tenants')
                .select('*')
                .eq('id', tenant?.id)
                .single();

            if (error) throw error;

            if (data) {
                const settings = data.settings || {};

                setGeneralData({
                    name: data.name || '',
                    brandColor: settings.brand_color || '#FDE910',
                    logoUrl: settings.logo_url || ''
                });

                if (Array.isArray(settings.locations) && settings.locations.length > 0) {
                    setLocations(settings.locations);
                }

                if (settings.booking_policies) {
                    setPolicies({ ...defaultPolicies, ...settings.booking_policies });
                }

                if (settings.billing) {
                    setBilling({ ...defaultBilling, ...settings.billing });
                }

                if (Array.isArray(settings.role_definitions) && settings.role_definitions.length > 0) {
                    setRoles(mergeRolesWithDefaults(settings.role_definitions));
                }

                if (Array.isArray(settings.staff_list) && settings.staff_list.length > 0) {
                    setStaffList(settings.staff_list);
                }

                // Load administrator accounts from profiles
                const { data: adminProfiles } = await supabase
                    .from('profiles')
                    .select('*')
                    .in('role', ['admin', 'staff'])
                    .order('created_at', { ascending: true });

                if (adminProfiles && adminProfiles.length > 0) {
                    const mapped: AdminUser[] = adminProfiles.map((p) => ({
                        id: p.id,
                        name: p.name || (p.email?.includes('admin') ? 'Administrador Principal' : (p.email || 'admin').split('@')[0]),
                        email: p.email,
                        phone: p.phone || '',
                        role: p.role,
                        adminRoleKey: (p.settings?.admin_role as SystemRoleKey) || (p.email === 'workspace_admin@buropanama.com' || p.role === 'admin' ? 'superadmin' : 'community_manager'),
                        venue: p.settings?.venue || 'Todas las Sedes',
                        status: p.status === 'suspended' ? 'suspended' : 'active',
                        created_at: p.created_at
                    }));
                    setAdminUsers(mapped);
                } else {
                    setAdminUsers([]);
                }

                // Load secure SMTP credentials from tenant_secrets
                const { data: secretData } = await supabase
                    .from('tenant_secrets')
                    .select('*')
                    .eq('tenant_id', data.id)
                    .maybeSingle();

                if (secretData) {
                    setSmtpData({
                        host: secretData.smtp_host || '',
                        port: secretData.smtp_port || 587,
                        username: secretData.smtp_username || '',
                        password: secretData.smtp_password || '',
                        senderEmail: secretData.smtp_sender_email || '',
                        senderName: secretData.smtp_sender_name || ''
                    });
                } else if (settings.smtp) {
                    const smtp = settings.smtp;
                    setSmtpData({
                        host: smtp.host || '',
                        port: smtp.port || 587,
                        username: smtp.username || '',
                        password: smtp.password || '',
                        senderEmail: smtp.sender_email || '',
                        senderName: smtp.sender_name || ''
                    });
                }
            }
        } catch (err: any) {
            console.error('Error loading settings:', err);
            toast.error('Error al cargar la configuración global.');
        } finally {
            setLoading(false);
        }
    };

    const canManageGlobalAdminsAndSmtp = !profile || isSuperAdmin(profile);
    const canWriteSettings = !profile || canAccessModule(profile, 'settings', 'write', roles);

    useEffect(() => {
        if (!canManageGlobalAdminsAndSmtp && (activeTab === 'admins' || activeTab === 'smtp')) {
            setActiveTab('general');
        }
    }, [canManageGlobalAdminsAndSmtp, activeTab]);

    const saveSettingsSection = async (updatedFields: Record<string, any>, successMessage: string) => {
        if (!tenant?.id) return;
        if (!canWriteSettings) {
            toast.error('Tu rol tiene permiso de solo lectura en Configuración Global.');
            return;
        }
        setSaving(true);
        try {
            const { data: currentTenant } = await supabase
                .from('tenants')
                .select('settings')
                .eq('id', tenant.id)
                .single();

            const mergedSettings = {
                ...(currentTenant?.settings || {}),
                ...updatedFields
            };

            const updatePayload: Record<string, any> = {
                settings: mergedSettings
            };

            if (updatedFields.name) {
                updatePayload.name = updatedFields.name;
            }

            const { error } = await supabase
                .from('tenants')
                .update(updatePayload)
                .eq('id', tenant.id);

            if (error) throw error;

            toast.success(successMessage);
            confetti({
                particleCount: 80,
                spread: 50,
                colors: ['#FDE910', '#11171D', '#F59E0B']
            });
        } catch (err: any) {
            toast.error(err.message || 'Error al guardar configuración.');
        } finally {
            setSaving(false);
        }
    };

    const handleSaveGeneral = async (e: React.FormEvent) => {
        e.preventDefault();
        await saveSettingsSection({
            name: generalData.name,
            brand_color: generalData.brandColor,
            logo_url: generalData.logoUrl
        }, 'IDENTIDAD DE MARCA ACTUALIZADA');
    };

    const handleSaveLocations = async (e: React.FormEvent) => {
        e.preventDefault();
        await saveSettingsSection({
            locations
        }, 'SEDES Y REDES WIFI GUARDADAS');
    };

    const handleSavePolicies = async (e: React.FormEvent) => {
        e.preventDefault();
        await saveSettingsSection({
            booking_policies: policies
        }, 'POLÍTICAS DE RESERVA ACTUALIZADAS');
    };

    const handleSaveBilling = async (e: React.FormEvent) => {
        e.preventDefault();
        await saveSettingsSection({
            billing
        }, 'DATOS FISCALES E ITBMS GUARDADOS');
    };

    const handleSaveRoles = async (e: React.FormEvent) => {
        e.preventDefault();
        await saveSettingsSection({
            role_definitions: roles,
            staff_list: staffList
        }, 'MATRIZ DE ROLES Y PERMISOS GUARDADA');
    };

    const handleTogglePermission = (moduleKey: string, permKey: 'read' | 'write' | 'delete') => {
        const activeRole = roles.find(r => r.id === selectedRoleKey);
        if (activeRole?.isSystem) {
            toast.error('El rol de Súper Administrador no puede ser restringido.');
            return;
        }

        const updated = roles.map(role => {
            if (role.id === selectedRoleKey) {
                const currentPerm = role.permissions[moduleKey] || { read: false, write: false, delete: false };
                return {
                    ...role,
                    permissions: {
                        ...role.permissions,
                        [moduleKey]: {
                            ...currentPerm,
                            [permKey]: !currentPerm[permKey]
                        }
                    }
                };
            }
            return role;
        });

        setRoles(updated);
    };

    const handleAddStaffMember = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newStaffMember.name || !newStaffMember.email) {
            toast.error('Nombre y correo son obligatorios.');
            return;
        }

        const newEntry: StaffMember = {
            id: `staff-${Date.now()}`,
            name: newStaffMember.name,
            email: newStaffMember.email,
            role: newStaffMember.role,
            venue: newStaffMember.venue,
            active: true
        };

        setStaffList([...staffList, newEntry]);
        setShowInviteModal(false);
        setNewStaffMember({
            name: '',
            email: '',
            role: 'community_manager',
            venue: 'Sede Casco Antiguo'
        });
        toast.success(`Colaborador ${newEntry.name} añadido.`);
    };

    const handleCreateAdminSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newAdminForm.name.trim() || !newAdminForm.email.trim()) {
            toast.error('Nombre y correo electrónico son obligatorios.');
            return;
        }

        const rawPassword = newAdminForm.password.trim();
        if (rawPassword && rawPassword.length < 6) {
            toast.error('La contraseña temporal debe tener al menos 6 caracteres.');
            return;
        }

        try {
            setSaving(true);
            const cleanEmail = newAdminForm.email.trim().toLowerCase();

            // Check if user already exists in profiles
            const { data: existingProfile } = await supabase
                .from('profiles')
                .select('id, settings')
                .eq('email', cleanEmail)
                .maybeSingle();

            const updatedSettings = {
                ...(existingProfile?.settings || {}),
                admin_role: newAdminForm.role,
                venue: newAdminForm.venue
            };

            let adminId = existingProfile?.id;
            let needsEmailConfirm = false;
            let sentResetLink = false;

            const passwordToUse = rawPassword || `${crypto.randomUUID()}Aa1!`;
            const { data: authData, error: authErr } = await signUpWithoutSessionSwitch(
                cleanEmail,
                passwordToUse,
                {
                    name: newAdminForm.name.trim(),
                    full_name: newAdminForm.name.trim(),
                    role: 'admin',
                    admin_role: newAdminForm.role,
                    venue: newAdminForm.venue,
                    tenant_id: tenant?.id
                }
            );

            if (authErr) {
                const msg = authErr.message?.toLowerCase() || '';
                const isAlreadyRegistered = msg.includes('already registered') || msg.includes('already exists');
                if (isAlreadyRegistered && existingProfile) {
                    let syncedAuthId = existingProfile.id;

                    if (rawPassword) {
                        const { data: signInData } = await signInWithoutSessionSwitch(cleanEmail, rawPassword);
                        if (signInData?.user?.id) {
                            syncedAuthId = signInData.user.id;
                            adminId = syncedAuthId;
                        } else {
                            const { error: resetErr } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
                                redirectTo: `${window.location.origin}/#/reset-password`
                            });
                            if (!resetErr) {
                                sentResetLink = true;
                            }
                        }
                    }

                    // Existing Auth user being promoted/updated in profiles
                    const { error: updErr } = await supabase
                        .from('profiles')
                        .update({
                            id: syncedAuthId,
                            name: newAdminForm.name.trim(),
                            role: 'admin',
                            status: 'active',
                            settings: updatedSettings
                        })
                        .eq('id', existingProfile.id);

                    if (updErr) throw updErr;
                } else if (isAlreadyRegistered) {
                    throw new Error('Este correo ya está registrado en Auth pero no tiene perfil en la tabla profiles.');
                } else {
                    throw authErr;
                }
            } else if (authData?.user) {
                adminId = authData.user.id;
                needsEmailConfirm = !authData.session;

                if (existingProfile) {
                    const { error: updErr } = await supabase
                        .from('profiles')
                        .update({
                            id: adminId,
                            name: newAdminForm.name.trim(),
                            role: 'admin',
                            status: 'active',
                            tenant_id: tenant?.id,
                            settings: updatedSettings
                        })
                        .eq('id', existingProfile.id);

                    if (updErr) throw updErr;
                } else {
                    const { error: upsertErr } = await supabase
                        .from('profiles')
                        .upsert([{
                            id: adminId,
                            name: newAdminForm.name.trim(),
                            email: cleanEmail,
                            role: 'admin',
                            status: 'active',
                            tenant_id: tenant?.id,
                            settings: updatedSettings
                        }], { onConflict: 'id' });

                    if (upsertErr) throw upsertErr;
                }

                if (!rawPassword) {
                    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
                        redirectTo: `${window.location.origin}/#/reset-password`
                    });
                    if (!resetErr) {
                        sentResetLink = true;
                    }
                }

                // Send invitation / access confirmation via workspace SMTP
                await sendAlertEmail({
                    to: cleanEmail,
                    subject: `Acceso Administrativo Autorizado — ${tenant?.name || 'BURÓ Panamá'}`,
                    alertCategory: 'ACCESO ADMINISTRATIVO',
                    alertTitle: `Bienvenido al equipo, ${newAdminForm.name.trim()}`,
                    alertMessage: rawPassword
                        ? 'Tu cuenta de administrador ha sido autorizada. Ya puedes ingresar al Centro de Control con tu correo y contraseña temporal.'
                        : 'Tu cuenta de administrador ha sido autorizada. Revisa tu bandeja para configurar tu contraseña e ingresar al Centro de Control.',
                    details: [
                        { label: 'Correo', value: cleanEmail },
                        { label: 'Rol', value: defaultRoles.find(r => r.id === newAdminForm.role)?.name || newAdminForm.role },
                        { label: 'Sede', value: newAdminForm.venue },
                        ...(rawPassword ? [{ label: 'Contraseña temporal', value: rawPassword }] : [])
                    ],
                    ctaLabel: 'Ir al Centro de Control',
                    ctaUrl: `${window.location.origin}/#/admin/login`,
                    tenantId: tenant?.id
                });
            }

            // Sync with staff_list
            const staffEntry: StaffMember = {
                id: adminId || `staff-${Date.now()}`,
                name: newAdminForm.name.trim(),
                email: cleanEmail,
                role: newAdminForm.role,
                venue: newAdminForm.venue,
                active: true
            };
            const updatedStaff = [...staffList.filter(s => s.email !== cleanEmail), staffEntry];
            setStaffList(updatedStaff);
            await saveSettingsSection({ staff_list: updatedStaff }, 'ADMINISTRADOR AUTORIZADO');

            if (sentResetLink) {
                toast.success(`Administrador ${newAdminForm.name} creado. Se envió enlace para configurar contraseña.`);
            } else if (needsEmailConfirm) {
                toast.success(`Administrador ${newAdminForm.name} creado. Debe confirmar su correo antes de ingresar.`);
            } else {
                toast.success(`Administrador ${newAdminForm.name} autorizado con éxito.`);
            }
            confetti({
                particleCount: 90,
                spread: 60,
                origin: { y: 0.6 },
                colors: ['#FDE910', '#11171D', '#F59E0B']
            });

            setShowAddAdminModal(false);
            setNewAdminForm({
                name: '',
                email: '',
                role: 'superadmin',
                venue: 'Todas las Sedes',
                password: ''
            });

            await loadSettings();
        } catch (err: any) {
            console.error('Error creating admin:', err);
            toast.error(err.message || 'Error al autorizar administrador.');
        } finally {
            setSaving(false);
        }
    };

    const handleUpdateAdminRole = async (adminId: string, newRole: SystemRoleKey) => {
        try {
            const admin = adminUsers.find(a => a.id === adminId);
            if (!admin) return;

            const updated = adminUsers.map(a => a.id === adminId ? { ...a, adminRoleKey: newRole } : a);
            setAdminUsers(updated);

            await supabase
                .from('profiles')
                .update({
                    settings: {
                        admin_role: newRole,
                        venue: admin.venue
                    }
                })
                .eq('id', adminId);

            const updatedStaff = staffList.map(s => s.email === admin.email ? { ...s, role: newRole } : s);
            setStaffList(updatedStaff);
            await saveSettingsSection({ staff_list: updatedStaff }, 'ROL ACTUALIZADO');
            toast.success(`Rol cambiado a ${newRole} para ${admin.name}`);
        } catch (err: any) {
            toast.error('Error al actualizar rol.');
        }
    };

    const handleUpdateAdminVenue = async (adminId: string, newVenue: string) => {
        try {
            const admin = adminUsers.find(a => a.id === adminId);
            if (!admin) return;

            const updated = adminUsers.map(a => a.id === adminId ? { ...a, venue: newVenue } : a);
            setAdminUsers(updated);

            await supabase
                .from('profiles')
                .update({
                    settings: {
                        admin_role: admin.adminRoleKey,
                        venue: newVenue
                    }
                })
                .eq('id', adminId);

            const updatedStaff = staffList.map(s => s.email === admin.email ? { ...s, venue: newVenue } : s);
            setStaffList(updatedStaff);
            await saveSettingsSection({ staff_list: updatedStaff }, 'SEDE ACTUALIZADA');
            toast.success(`Sede actualizada para ${admin.name}`);
        } catch (err: any) {
            toast.error('Error al actualizar sede.');
        }
    };

    const handleToggleAdminStatus = async (adminId: string) => {
        try {
            const admin = adminUsers.find(a => a.id === adminId);
            if (!admin) return;

            const nextStatus = admin.status === 'active' ? 'suspended' : 'active';
            setAdminUsers(adminUsers.map(a => a.id === adminId ? { ...a, status: nextStatus } : a));

            await supabase
                .from('profiles')
                .update({ status: nextStatus })
                .eq('id', adminId);

            const updatedStaff = staffList.map(s => s.email === admin.email ? { ...s, active: nextStatus === 'active' } : s);
            setStaffList(updatedStaff);
            await saveSettingsSection({ staff_list: updatedStaff }, 'ESTADO ACTUALIZADO');
            toast.success(`Estado de ${admin.name} cambiado a ${nextStatus === 'active' ? 'Activo' : 'Suspendido'}`);
        } catch (err: any) {
            toast.error('Error al alternar estado.');
        }
    };

    const handleRevokeAdmin = async (adminId: string) => {
        const admin = adminUsers.find(a => a.id === adminId);
        if (!admin) return;
        if (admin.email === 'workspace_admin@buropanama.com') {
            toast.error('No se puede revocar al Administrador Principal del Workspace.');
            return;
        }

        const okRevoke = await confirmAction({
            title: 'Revocar privilegios',
            message: `¿Confirma revocar privilegios administrativos a ${admin.name}? La cuenta pasará a rol de socio regular.`,
            confirmLabel: 'Revocar acceso',
            variant: 'warning',
        });
        if (!okRevoke) return;

        try {
            setSaving(true);
            await supabase
                .from('profiles')
                .update({ role: 'member' })
                .eq('id', adminId);

            setAdminUsers(adminUsers.filter(a => a.id !== adminId));
            const updatedStaff = staffList.filter(s => s.email !== admin.email);
            setStaffList(updatedStaff);
            await saveSettingsSection({ staff_list: updatedStaff }, 'PRIVILEGIOS REVOCADOS');

            toast.success(`Privilegios administrativos revocados para ${admin.name}`);
        } catch (err: any) {
            toast.error('Error al revocar privilegios.');
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteAdmin = async (adminId: string) => {
        const admin = adminUsers.find(a => a.id === adminId);
        if (!admin) return;
        if (admin.email === 'workspace_admin@buropanama.com') {
            toast.error('No se puede eliminar al Administrador Principal del Workspace.');
            return;
        }

        const okDelete = await confirmAction({
            title: 'Eliminar administrador',
            message: `¿Está seguro de eliminar permanentemente a ${admin.name} (${admin.email}) de la plataforma y de Supabase Auth? Esta acción no se puede deshacer.`,
            confirmLabel: 'Eliminar cuenta',
            variant: 'danger',
        });
        if (!okDelete) return;

        try {
            setSaving(true);
            const { error: rpcError } = await supabase.rpc('admin_delete_user', {
                target_user_id: adminId
            });

            if (rpcError) {
                const isMissingRpc = rpcError.code === 'PGRST202' || rpcError.code === '42883' || rpcError.message?.includes('admin_delete_user');
                if (!isMissingRpc) throw rpcError;

                const { error, count } = await supabase
                    .from('profiles')
                    .delete({ count: 'exact' })
                    .eq('id', adminId);
                if (error) throw error;
                if (!count) {
                    throw new Error('No se pudo eliminar el usuario en Supabase (verifica la migración supabase/03_admin_delete_user.sql).');
                }
            }

            setAdminUsers(prev => prev.filter(a => a.id !== adminId));
            const updatedStaff = staffList.filter(s => s.email !== admin.email && s.id !== adminId);
            setStaffList(updatedStaff);
            await saveSettingsSection({ staff_list: updatedStaff }, 'USUARIO ELIMINADO');

            toast.success(`Usuario ${admin.name} eliminado permanentemente de Supabase`);
        } catch (err: any) {
            toast.error('Error al eliminar usuario: ' + (err.message || 'Intenta nuevamente.'));
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteStaffMember = async (member: StaffMember) => {
        if (member.email === 'workspace_admin@buropanama.com') {
            toast.error('No se puede eliminar al Administrador Principal del Workspace.');
            return;
        }

        const linkedAdmin = adminUsers.find(a => a.email?.toLowerCase() === member.email?.toLowerCase() || a.id === member.id);

        if (linkedAdmin) {
            await handleDeleteAdmin(linkedAdmin.id);
            return;
        }

        const okStaff = await confirmAction({
            title: 'Eliminar colaborador',
            message: `¿Confirma eliminar a ${member.name} de la lista de colaboradores?`,
            confirmLabel: 'Eliminar',
            variant: 'danger',
        });
        if (!okStaff) return;

        try {
            setSaving(true);
            const updatedStaff = staffList.filter(s => s.id !== member.id);
            setStaffList(updatedStaff);
            await saveSettingsSection({ staff_list: updatedStaff }, 'COLABORADOR ELIMINADO');
        } catch (err: any) {
            toast.error('Error al eliminar colaborador: ' + (err.message || 'Intenta nuevamente.'));
        } finally {
            setSaving(false);
        }
    };

    const handleSaveSMTP = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);

        try {
            if (!tenant?.id) throw new Error('Tenant no identificado.');

            const { error } = await supabase
                .from('tenant_secrets')
                .upsert({
                    tenant_id: tenant.id,
                    smtp_host: smtpData.host,
                    smtp_port: smtpData.port,
                    smtp_username: smtpData.username,
                    smtp_password: smtpData.password,
                    smtp_sender_email: smtpData.senderEmail,
                    smtp_sender_name: smtpData.senderName,
                    updated_at: new Date().toISOString()
                }, { onConflict: 'tenant_id' });

            if (error) throw error;

            toast.success('CONFIGURACIÓN SMTP ACTUALIZADA');
            confetti({
                particleCount: 50,
                spread: 40,
                colors: ['#FDE910', '#11171D']
            });
        } catch (err: any) {
            toast.error(err.message || 'Error al guardar configuración SMTP.');
        } finally {
            setSaving(false);
        }
    };

    const buildSmtpOverride = () => ({
        host: smtpData.host,
        port: Number(smtpData.port) || 587,
        username: smtpData.username,
        password: smtpData.password,
        sender_email: smtpData.senderEmail,
        sender_name: smtpData.senderName
    });

    const handleVerifySmtpHandshake = async () => {
        setVerifyingSmtp(true);
        try {
            const { data, error } = await supabase.functions.invoke('send-email', {
                body: {
                    verifyOnly: true,
                    tenantId: tenant?.id,
                    smtp: smtpData.host ? buildSmtpOverride() : undefined
                }
            });
            if (error) throw error;
            if (data?.error) throw new Error(data.error);
            setSmtpVerifiedStatus('ok');
            toast.success(`Conexión SMTP verificada (${data?.host || smtpData.host}:${data?.port || smtpData.port})`);
        } catch (err: any) {
            setSmtpVerifiedStatus('error');
            toast.error(err.message || 'Fallo al verificar handshake SMTP.');
        } finally {
            setVerifyingSmtp(false);
        }
    };

    const handleSendTestEmail = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!testEmail) {
            toast.error('Ingresa una dirección de correo válida.');
            return;
        }

        setTesting(true);
        try {
            const smtpPayload = smtpData.host ? buildSmtpOverride() : undefined;
            const templatesToSend = testTemplateType === 'all'
                ? (['alert', 'quote', 'reservation', 'rsvp'] as const)
                : ([testTemplateType] as const);

            for (const tpl of templatesToSend) {
                let bodyPayload: Record<string, any> = {
                    type: tpl,
                    to: testEmail,
                    tenantId: tenant?.id,
                    smtp: smtpPayload
                };

                if (tpl === 'alert') {
                    bodyPayload = {
                        ...bodyPayload,
                        alertCategory: 'ALERTA OPERATIVA • PRUEBA SMTP',
                        alertTitle: 'Verificación de Canal de Alertas',
                        alertMessage: 'Este mensaje confirma que el canal de alertas operativas, recepción e inventario de Buró Panamá está conectado correctamente.',
                        details: [
                            { label: 'Servidor', value: `${smtpData.host}:${smtpData.port}` },
                            { label: 'Remitente', value: smtpData.senderEmail },
                            { label: 'Estado', value: 'Operativo (SSL/TLS)' }
                        ]
                    };
                } else if (tpl === 'quote') {
                    bodyPayload = {
                        ...bodyPayload,
                        clientName: 'Cliente Ejecutivo (Prueba SMTP)',
                        quoteId: 'DEMO-QUOTE-001',
                        items: [
                            { description: 'Plan Premium — Membresía Mensual', quantity: 2, price: 450 },
                            { description: 'Sala de Reuniones Ejecutiva (Horas Extra)', quantity: 4, price: 25 }
                        ],
                        total: 1000,
                        notes: 'Propuesta de prueba generada desde Configuración Global.',
                        quoteUrl: `${window.location.origin}/#/admin/quotes`
                    };
                } else if (tpl === 'reservation') {
                    bodyPayload = {
                        ...bodyPayload,
                        memberName: 'Socio Residente (Prueba SMTP)',
                        spaceName: 'Sala de Reuniones Ejecutiva • MMG Tower',
                        reservationDate: 'Jueves 4 de diciembre de 2026 • 10:00 - 12:00',
                        referenceCode: 'RES-SMTP01',
                        notes: 'Pantalla 4K y estación de café Geisha preparada.'
                    };
                } else if (tpl === 'rsvp') {
                    bodyPayload = {
                        ...bodyPayload,
                        memberName: 'Socio Residente (Prueba SMTP)',
                        eventName: 'Sunset Networking & Cata de Café Geisha',
                        eventDate: 'Jueves 4 de diciembre de 2026 a las 18:00',
                        eventLocation: 'Terraza Lounge • MMG Tower, Costa del Este'
                    };
                }

                const { data, error } = await supabase.functions.invoke('send-email', { body: bodyPayload });
                if (error) throw error;
                if (data && data.error) throw new Error(data.error);
            }

            setSmtpVerifiedStatus('ok');
            toast.success(
                templatesToSend.length > 1
                    ? `¡4 plantillas de prueba enviadas a ${testEmail}!`
                    : '¡Correo de prueba enviado con éxito!'
            );
            setShowTestModal(false);
        } catch (err: any) {
            console.error('SMTP test error:', err);
            setSmtpVerifiedStatus('error');
            toast.error(err.message || 'Error al enviar el correo de prueba.');
        } finally {
            setTesting(false);
        }
    };

    if (loading) {
        return (
            <div className="py-48 flex flex-col items-center justify-center gap-12">
                <LabeledProgressIndicator labels={['Cargando Configuración Global...', 'Verificando preferencias operativas...']} intervalMs={1200} />
            </div>
        );
    }

    const currentRole = roles.find(r => r.id === selectedRoleKey) || roles[0];

    return (
        <div className="max-w-[1600px] mx-auto space-y-6 sm:space-y-8 animate-fade pb-16 px-1 sm:px-4 md:px-6">
            {/* Executive Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.22em] text-stone-400 mb-1">
                        GOBERNANZA OPERACIONAL • BURÓ PANAMÁ
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#11171D] uppercase font-display">
                        CONFIGURACIÓN GLOBAL
                    </h1>
                    <p className="text-xs text-stone-500 font-semibold mt-1">
                        Ajustes de marca, sedes físicas, políticas de reserva, cumplimiento fiscal, roles y correo.
                    </p>
                </div>
            </div>

            {/* Full-Width Horizontal Tab Strip (scrollable on mobile, clean single row on desktop) */}
            <div className="bg-white p-1.5 rounded-2xl border border-stone-200/80 shadow-sm overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-1.5 min-w-max">
                    <button
                        onClick={() => setActiveTab('general')}
                        className={`px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer border-none font-display flex items-center gap-2 whitespace-nowrap ${activeTab === 'general' ? 'bg-[#11171D] text-[#FDE910] shadow-sm' : 'text-stone-500 hover:text-[#11171D] hover:bg-stone-50 bg-transparent'}`}
                    >
                        <Icon name="palette" className="!text-sm" />
                        Marca
                    </button>
                    <button
                        onClick={() => setActiveTab('locations')}
                        className={`px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer border-none font-display flex items-center gap-2 whitespace-nowrap ${activeTab === 'locations' ? 'bg-[#11171D] text-[#FDE910] shadow-sm' : 'text-stone-500 hover:text-[#11171D] hover:bg-stone-50 bg-transparent'}`}
                    >
                        <Icon name="location_on" className="!text-sm" />
                        Sedes & WiFi
                    </button>
                    <button
                        onClick={() => setActiveTab('policies')}
                        className={`px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer border-none font-display flex items-center gap-2 whitespace-nowrap ${activeTab === 'policies' ? 'bg-[#11171D] text-[#FDE910] shadow-sm' : 'text-stone-500 hover:text-[#11171D] hover:bg-stone-50 bg-transparent'}`}
                    >
                        <Icon name="event_available" className="!text-sm" />
                        Políticas
                    </button>
                    <button
                        onClick={() => setActiveTab('billing')}
                        className={`px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer border-none font-display flex items-center gap-2 whitespace-nowrap ${activeTab === 'billing' ? 'bg-[#11171D] text-[#FDE910] shadow-sm' : 'text-stone-500 hover:text-[#11171D] hover:bg-stone-50 bg-transparent'}`}
                    >
                        <Icon name="payments" className="!text-sm" />
                        Fiscal & ITBMS
                    </button>
                    <button
                        onClick={() => setActiveTab('roles')}
                        className={`px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer border-none font-display flex items-center gap-2 whitespace-nowrap ${activeTab === 'roles' ? 'bg-[#11171D] text-[#FDE910] shadow-sm' : 'text-stone-500 hover:text-[#11171D] hover:bg-stone-50 bg-transparent'}`}
                    >
                        <Icon name="verified_user" className="!text-sm" />
                        Roles & Permisos
                    </button>
                    {canManageGlobalAdminsAndSmtp && (
                        <>
                            <button
                                onClick={() => setActiveTab('admins')}
                                className={`px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer border-none font-display flex items-center gap-2 whitespace-nowrap ${activeTab === 'admins' ? 'bg-[#11171D] text-[#FDE910] shadow-sm' : 'text-stone-500 hover:text-[#11171D] hover:bg-stone-50 bg-transparent'}`}
                            >
                                <Icon name="admin_panel_settings" className="!text-sm" />
                                Administradores
                            </button>
                            <button
                                onClick={() => setActiveTab('smtp')}
                                className={`px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer border-none font-display flex items-center gap-2 whitespace-nowrap ${activeTab === 'smtp' ? 'bg-[#11171D] text-[#FDE910] shadow-sm' : 'text-stone-500 hover:text-[#11171D] hover:bg-stone-50 bg-transparent'}`}
                            >
                                <Icon name="mail" className="!text-sm" />
                                SMTP
                            </button>
                        </>
                    )}
                </div>
            </div>

            {!canWriteSettings && (
                <div className="bg-amber-50 border border-amber-200/80 text-amber-900 rounded-2xl px-5 py-3.5 flex items-center gap-3 text-xs font-semibold">
                    <Icon name="lock" className="!text-lg text-amber-600 shrink-0" />
                    <span>
                        <strong>Modo Solo Lectura:</strong> Tu rol permite consultar la configuración general, pero guardar cambios, gestionar Súper Administradores y configurar SMTP está reservado al Súper Administrador.
                    </span>
                </div>
            )}

            {/* TAB 1: General (Brand Identity) */}
            {activeTab === 'general' && (
                <div className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 sm:p-10 max-w-4xl space-y-8 animate-slide">
                    <div className="border-b border-slate-100 pb-5">
                        <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#F59E0B] block mb-1">
                            IDENTIDAD DE MARCA
                        </span>
                        <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight font-display">Ajustes del Workspace</h2>
                        <p className="text-xs text-slate-400 font-medium mt-1">Configura el nombre visible, paleta cromática y logotipo oficial del centro operativo.</p>
                    </div>

                    <form onSubmit={handleSaveGeneral} className="space-y-6">
                        <div className="space-y-5">
                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Nombre de la Organización</label>
                                <input
                                    type="text"
                                    required
                                    value={generalData.name}
                                    onChange={(e) => setGeneralData({ ...generalData, name: e.target.value })}
                                    className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-semibold focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D]"
                                    placeholder="Buró Panamá"
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Color de Marca (Acento Primario)</label>
                                <div className="flex gap-4 items-center">
                                    <input
                                        type="color"
                                        value={generalData.brandColor}
                                        onChange={(e) => setGeneralData({ ...generalData, brandColor: e.target.value })}
                                        className="size-12 border border-slate-200 rounded-xl cursor-pointer p-0 bg-transparent"
                                    />
                                    <input
                                        type="text"
                                        value={generalData.brandColor}
                                        onChange={(e) => setGeneralData({ ...generalData, brandColor: e.target.value })}
                                        className="border border-slate-200 rounded-xl p-3.5 text-xs font-mono font-bold w-36 uppercase focus:outline-none focus:border-[#11171D]"
                                    />
                                    <div 
                                        className="h-10 w-10 rounded-xl border border-slate-200 shadow-sm" 
                                        style={{ backgroundColor: generalData.brandColor }}
                                    ></div>
                                    <span className="text-xs font-bold text-slate-400 uppercase">Amarillo Buró (#FDE910)</span>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Enlace del Logotipo (URL) o Subir Archivo</label>
                                <div className="flex gap-2">
                                    <input
                                        type="url"
                                        value={generalData.logoUrl}
                                        onChange={(e) => setGeneralData({ ...generalData, logoUrl: e.target.value })}
                                        className="flex-1 border border-slate-200 rounded-xl p-3.5 text-xs font-medium focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D]"
                                        placeholder="https://example.com/logo.png"
                                    />
                                    <label className="flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 px-5 rounded-xl cursor-pointer transition-colors border border-slate-200" title="Subir desde PC">
                                        <Icon name="upload" className="!text-lg" />
                                        <input 
                                            type="file" 
                                            accept="image/*" 
                                            className="hidden" 
                                            onChange={(e) => {
                                                const file = e.target.files?.[0];
                                                if (!file) return;
                                                if (file.size > 800 * 1024) {
                                                    toast.error('La imagen es muy grande. Máximo 800KB sugerido.');
                                                    return;
                                                }
                                                const reader = new FileReader();
                                                reader.onload = (event) => {
                                                    if (event.target?.result) {
                                                        setGeneralData(prev => ({ ...prev, logoUrl: event.target!.result as string }));
                                                    }
                                                };
                                                reader.readAsDataURL(file);
                                            }}
                                        />
                                    </label>
                                </div>
                                {generalData.logoUrl && (
                                    <div className="mt-4 p-5 border border-slate-100 rounded-2xl bg-slate-50 flex justify-center">
                                        <img src={generalData.logoUrl} alt="Logo preview" className="max-h-16 object-contain max-w-[200px]" />
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="pt-6 border-t border-slate-100 flex justify-end">
                            <button
                                type="submit"
                                disabled={saving}
                                className="px-8 py-3.5 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border-none shadow-lg flex items-center justify-center min-w-[160px] font-display"
                            >
                                {saving ? 'Guardando...' : 'Guardar Ajustes'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* TAB 2: Locations & WiFi */}
            {activeTab === 'locations' && (
                <div className="space-y-8 animate-slide">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white p-8 rounded-[2rem] border border-slate-200/80 shadow-sm">
                        <div>
                            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#F59E0B] block mb-1">
                                INFRAESTRUCTURA DE ATELIERS
                            </span>
                            <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight font-display">Sedes Físicas & Credenciales WiFi</h2>
                            <p className="text-xs text-slate-400 font-medium mt-0.5">
                                Información de acceso, aforo y conectividad entregada automáticamente a los socios en su App móvil.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                const newId = `sede-${Date.now()}`;
                                setLocations([
                                    ...locations,
                                    {
                                        id: newId,
                                        name: 'Nueva Sede Buró',
                                        subname: 'Ubicación Estratégica',
                                        address: 'Ciudad de Panamá',
                                        phone: '+507 830-0000',
                                        hours: 'Lun - Vie: 8:00 AM - 8:00 PM',
                                        capacity: 50,
                                        wifiSsid: 'Buro-WiFi',
                                        wifiPassword: 'Password2026',
                                        active: true
                                    }
                                ]);
                            }}
                            className="px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-black uppercase tracking-wider transition-all border border-slate-200 cursor-pointer flex items-center gap-2 self-start sm:self-auto font-display"
                        >
                            <Icon name="add" className="!text-sm" />
                            Añadir Sede
                        </button>
                    </div>

                    <form onSubmit={handleSaveLocations} className="space-y-6">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {locations.map((loc, idx) => (
                                <div key={loc.id} className="bg-white rounded-[2.5rem] border border-slate-200/80 p-8 shadow-sm space-y-6 relative overflow-hidden">
                                    <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                                        <div className="flex items-center gap-3">
                                            <div className="size-11 rounded-2xl bg-[#11171D] text-[#FDE910] flex items-center justify-center font-black font-display text-sm">
                                                0{idx + 1}
                                            </div>
                                            <div>
                                                <h3 className="text-base font-black text-slate-900 uppercase font-display">{loc.name}</h3>
                                                <p className="text-[10px] text-slate-400 font-bold uppercase">{loc.subname}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const updated = [...locations];
                                                    updated[idx].active = !updated[idx].active;
                                                    setLocations(updated);
                                                }}
                                                className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border-none cursor-pointer transition-all ${loc.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'}`}
                                            >
                                                {loc.active ? 'Activa' : 'Inactiva'}
                                            </button>
                                            {locations.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setLocations(locations.filter(l => l.id !== loc.id))}
                                                    className="size-8 rounded-full hover:bg-red-50 text-slate-400 hover:text-red-500 flex items-center justify-center transition-colors border-none bg-transparent cursor-pointer"
                                                    title="Eliminar sede"
                                                >
                                                    <Icon name="delete" className="!text-sm" />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Nombre de la Sede</label>
                                                <input
                                                    type="text"
                                                    value={loc.name}
                                                    onChange={e => {
                                                        const copy = [...locations];
                                                        copy[idx].name = e.target.value;
                                                        setLocations(copy);
                                                    }}
                                                    className="w-full border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#11171D]"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Subtítulo / Edificio</label>
                                                <input
                                                    type="text"
                                                    value={loc.subname}
                                                    onChange={e => {
                                                        const copy = [...locations];
                                                        copy[idx].subname = e.target.value;
                                                        setLocations(copy);
                                                    }}
                                                    className="w-full border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#11171D]"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Dirección Completa</label>
                                            <input
                                                type="text"
                                                value={loc.address}
                                                onChange={e => {
                                                    const copy = [...locations];
                                                    copy[idx].address = e.target.value;
                                                    setLocations(copy);
                                                }}
                                                className="w-full border border-slate-200 rounded-xl p-3 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#11171D]"
                                            />
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            <div>
                                                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Teléfono</label>
                                                <input
                                                    type="text"
                                                    value={loc.phone}
                                                    onChange={e => {
                                                        const copy = [...locations];
                                                        copy[idx].phone = e.target.value;
                                                        setLocations(copy);
                                                    }}
                                                    className="w-full border border-slate-200 rounded-xl p-3 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#11171D]"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Horario Operativo</label>
                                                <input
                                                    type="text"
                                                    value={loc.hours}
                                                    onChange={e => {
                                                        const copy = [...locations];
                                                        copy[idx].hours = e.target.value;
                                                        setLocations(copy);
                                                    }}
                                                    className="w-full border border-slate-200 rounded-xl p-3 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#11171D]"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Aforo Total</label>
                                                <input
                                                    type="number"
                                                    value={loc.capacity}
                                                    onChange={e => {
                                                        const copy = [...locations];
                                                        copy[idx].capacity = parseInt(e.target.value) || 0;
                                                        setLocations(copy);
                                                    }}
                                                    className="w-full border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#11171D]"
                                                />
                                            </div>
                                        </div>

                                        {/* WiFi Block */}
                                        <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-3">
                                            <div className="flex items-center gap-2 text-xs font-black uppercase text-slate-700 tracking-wider">
                                                <Icon name="wifi" className="text-amber-500 !text-base" />
                                                Red WiFi de Alta Velocidad (Socios)
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Nombre de Red (SSID)</label>
                                                    <input
                                                        type="text"
                                                        value={loc.wifiSsid}
                                                        onChange={e => {
                                                            const copy = [...locations];
                                                            copy[idx].wifiSsid = e.target.value;
                                                            setLocations(copy);
                                                        }}
                                                        className="w-full border border-slate-200 rounded-lg p-2.5 text-xs font-mono font-bold bg-white focus:outline-none focus:border-[#11171D]"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Contraseña WiFi</label>
                                                    <input
                                                        type="text"
                                                        value={loc.wifiPassword}
                                                        onChange={e => {
                                                            const copy = [...locations];
                                                            copy[idx].wifiPassword = e.target.value;
                                                            setLocations(copy);
                                                        }}
                                                        className="w-full border border-slate-200 rounded-lg p-2.5 text-xs font-mono font-bold bg-white focus:outline-none focus:border-[#11171D]"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="flex justify-end pt-4">
                            <button
                                type="submit"
                                disabled={saving}
                                className="px-8 py-3.5 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border-none shadow-lg flex items-center justify-center min-w-[180px] font-display"
                            >
                                {saving ? 'Guardando...' : 'Guardar Sedes & WiFi'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* TAB 3: Booking Policies */}
            {activeTab === 'policies' && (
                <div className="bg-white rounded-[2.5rem] border border-slate-200/80 shadow-sm p-8 sm:p-12 max-w-3xl mx-auto space-y-8 animate-slide">
                    <div className="border-b border-slate-100 pb-5">
                        <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#F59E0B] block mb-1">
                            REGLAS DE OPERACIÓN
                        </span>
                        <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight font-display">Políticas de Reserva y Convivencia</h2>
                        <p className="text-xs text-slate-400 font-medium mt-1">
                            Define límites de cancelación, antelación mínima para reservar salas y tolerancias de tiempo.
                        </p>
                    </div>

                    <form onSubmit={handleSavePolicies} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="p-5 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-2">
                                <label className="block text-[10px] font-black text-slate-600 uppercase tracking-widest">
                                    Antelación Mínima (Horas)
                                </label>
                                <p className="text-[11px] text-slate-400">Tiempo mínimo de anticipación con que un socio puede solicitar un espacio.</p>
                                <input
                                    type="number"
                                    min="0"
                                    max="72"
                                    value={policies.minAdvanceHours}
                                    onChange={e => setPolicies({ ...policies, minAdvanceHours: parseInt(e.target.value) || 0 })}
                                    className="w-full border border-slate-200 rounded-xl p-3 text-sm font-black text-slate-900 bg-white focus:outline-none focus:border-[#11171D]"
                                />
                            </div>

                            <div className="p-5 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-2">
                                <label className="block text-[10px] font-black text-slate-600 uppercase tracking-widest">
                                    Cancelación Gratuita (Horas)
                                </label>
                                <p className="text-[11px] text-slate-400">Límite para cancelar sin consumir créditos de sala ni penalidad.</p>
                                <input
                                    type="number"
                                    min="0"
                                    max="72"
                                    value={policies.freeCancellationHours}
                                    onChange={e => setPolicies({ ...policies, freeCancellationHours: parseInt(e.target.value) || 0 })}
                                    className="w-full border border-slate-200 rounded-xl p-3 text-sm font-black text-slate-900 bg-white focus:outline-none focus:border-[#11171D]"
                                />
                            </div>

                            <div className="p-5 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-2">
                                <label className="block text-[10px] font-black text-slate-600 uppercase tracking-widest">
                                    Tolerancia / No-Show (Minutos)
                                </label>
                                <p className="text-[11px] text-slate-400">Minutos de gracia antes de considerar la reserva ausente o liberar la sala.</p>
                                <input
                                    type="number"
                                    min="5"
                                    max="60"
                                    value={policies.noShowBufferMinutes}
                                    onChange={e => setPolicies({ ...policies, noShowBufferMinutes: parseInt(e.target.value) || 15 })}
                                    className="w-full border border-slate-200 rounded-xl p-3 text-sm font-black text-slate-900 bg-white focus:outline-none focus:border-[#11171D]"
                                />
                            </div>

                            <div className="p-5 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-2">
                                <label className="block text-[10px] font-black text-slate-600 uppercase tracking-widest">
                                    Duración Máxima Continua (Horas)
                                </label>
                                <p className="text-[11px] text-slate-400">Tope de horas consecutivas que un socio puede reservar en un mismo día.</p>
                                <input
                                    type="number"
                                    min="1"
                                    max="12"
                                    value={policies.maxContinuousHours}
                                    onChange={e => setPolicies({ ...policies, maxContinuousHours: parseInt(e.target.value) || 4 })}
                                    className="w-full border border-slate-200 rounded-xl p-3 text-sm font-black text-slate-900 bg-white focus:outline-none focus:border-[#11171D]"
                                />
                            </div>
                        </div>

                        {/* Automated Toggles */}
                        <div className="space-y-3 pt-2">
                            <div className="flex items-center justify-between p-4 bg-slate-50/80 hover:bg-slate-50 rounded-2xl border border-slate-200/80 transition-all">
                                <div>
                                    <p className="text-xs font-black text-slate-800">Recordatorio Automático 1 Hora Antes</p>
                                    <p className="text-[11px] text-slate-400">Envía un email transaccional al socio con el código de acceso y detalles de la sala.</p>
                                </div>
                                <button 
                                    type="button"
                                    onClick={() => setPolicies({ ...policies, autoReminder1h: !policies.autoReminder1h })}
                                    className={`w-12 h-6 rounded-full p-1 transition-all border-none cursor-pointer ${policies.autoReminder1h ? 'bg-[#11171D]' : 'bg-slate-300'}`}
                                >
                                    <div className={`size-4 bg-white rounded-full transition-transform shadow-xs ${policies.autoReminder1h ? 'translate-x-6' : ''}`}></div>
                                </button>
                            </div>

                            <div className="flex items-center justify-between p-4 bg-slate-50/80 hover:bg-slate-50 rounded-2xl border border-slate-200/80 transition-all">
                                <div>
                                    <p className="text-xs font-black text-slate-800">Alerta de Check-in de Invitados</p>
                                    <p className="text-[11px] text-slate-400">Notifica al anfitrión de inmediato cuando un invitado registrado se presenta en recepción.</p>
                                </div>
                                <button 
                                    type="button"
                                    onClick={() => setPolicies({ ...policies, guestCheckinAlert: !policies.guestCheckinAlert })}
                                    className={`w-12 h-6 rounded-full p-1 transition-all border-none cursor-pointer ${policies.guestCheckinAlert ? 'bg-[#11171D]' : 'bg-slate-300'}`}
                                >
                                    <div className={`size-4 bg-white rounded-full transition-transform shadow-xs ${policies.guestCheckinAlert ? 'translate-x-6' : ''}`}></div>
                                </button>
                            </div>
                        </div>

                        <div className="pt-6 border-t border-slate-100 flex justify-end">
                            <button
                                type="submit"
                                disabled={saving}
                                className="px-8 py-3.5 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border-none shadow-lg flex items-center justify-center min-w-[180px] font-display"
                            >
                                {saving ? 'Guardando...' : 'Guardar Políticas'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* TAB 4: Billing & Fiscal (Panama Compliance) */}
            {activeTab === 'billing' && (
                <div className="bg-white rounded-[2.5rem] border border-slate-200/80 shadow-sm p-8 sm:p-12 max-w-3xl mx-auto space-y-8 animate-slide">
                    <div className="border-b border-slate-100 pb-5">
                        <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#F59E0B] block mb-1">
                            CUMPLIMIENTO TRIBUTARIO (PANAMÁ)
                        </span>
                        <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight font-display">Facturación, RUC & ITBMS</h2>
                        <p className="text-xs text-slate-400 font-medium mt-1">
                            Datos legales y fiscales de Buró Panamá que alimentan automáticamente cotizaciones, facturas y cobros.
                        </p>
                    </div>

                    <form onSubmit={handleSaveBilling} className="space-y-6">
                        <div className="space-y-5">
                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Razón Social Oficial</label>
                                <input
                                    type="text"
                                    required
                                    value={billing.legalName}
                                    onChange={e => setBilling({ ...billing, legalName: e.target.value })}
                                    className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#11171D]"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">RUC (Registro Único de Contribuyente)</label>
                                    <input
                                        type="text"
                                        required
                                        value={billing.ruc}
                                        onChange={e => setBilling({ ...billing, ruc: e.target.value })}
                                        className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-[#11171D]"
                                        placeholder="155729182-2-2024"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">D.V. (Dígito Verif.)</label>
                                    <input
                                        type="text"
                                        required
                                        value={billing.dv}
                                        onChange={e => setBilling({ ...billing, dv: e.target.value })}
                                        className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-[#11171D]"
                                        placeholder="84"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Tasa ITBMS Predeterminada (%)</label>
                                    <div className="relative flex items-center">
                                        <input
                                            type="number"
                                            step="0.1"
                                            required
                                            value={billing.itbmsRate}
                                            onChange={e => setBilling({ ...billing, itbmsRate: parseFloat(e.target.value) || 0 })}
                                            className="w-full border border-slate-200 rounded-xl py-3 pr-10 text-xs font-black text-slate-900 focus:outline-none focus:border-[#11171D]"
                                            style={{ paddingLeft: '1rem' }}
                                        />
                                        <span className="absolute right-3.5 text-xs font-black text-slate-400 pointer-events-none">%</span>
                                    </div>
                                    <p className="text-[10px] text-slate-400 mt-1">Estándar nacional en Panamá: 7.0%</p>
                                </div>

                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Dirección Fiscal Registrada</label>
                                    <input
                                        type="text"
                                        value={billing.fiscalAddress}
                                        onChange={e => setBilling({ ...billing, fiscalAddress: e.target.value })}
                                        className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#11171D]"
                                    />
                                </div>
                            </div>

                            {/* Bank Details for ACH */}
                            <div className="p-5 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-4">
                                <div className="flex items-center gap-2 text-xs font-black uppercase text-slate-800 tracking-wider">
                                    <Icon name="account_balance_wallet" className="text-amber-500 !text-base" />
                                    Datos Bancarios para Transferencias ACH & Pagos Locales
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Entidad Bancaria</label>
                                        <input
                                            type="text"
                                            value={billing.bankName}
                                            onChange={e => setBilling({ ...billing, bankName: e.target.value })}
                                            className="w-full border border-slate-200 rounded-lg p-2.5 text-xs font-bold bg-white focus:outline-none focus:border-[#11171D]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Tipo de Cuenta</label>
                                        <input
                                            type="text"
                                            value={billing.accountType}
                                            onChange={e => setBilling({ ...billing, accountType: e.target.value })}
                                            className="w-full border border-slate-200 rounded-lg p-2.5 text-xs font-semibold bg-white focus:outline-none focus:border-[#11171D]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Número de Cuenta</label>
                                        <input
                                            type="text"
                                            value={billing.accountNumber}
                                            onChange={e => setBilling({ ...billing, accountNumber: e.target.value })}
                                            className="w-full border border-slate-200 rounded-lg p-2.5 text-xs font-mono font-bold bg-white focus:outline-none focus:border-[#11171D]"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Términos Comerciales en Cotizaciones (Pie de Página)</label>
                                <textarea
                                    rows={3}
                                    value={billing.paymentTerms}
                                    onChange={e => setBilling({ ...billing, paymentTerms: e.target.value })}
                                    className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#11171D] resize-none"
                                />
                            </div>
                        </div>

                        <div className="pt-6 border-t border-slate-100 flex justify-end">
                            <button
                                type="submit"
                                disabled={saving}
                                className="px-8 py-3.5 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border-none shadow-lg flex items-center justify-center min-w-[180px] font-display"
                            >
                                {saving ? 'Guardando...' : 'Guardar Datos Fiscales'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* TAB 5: Roles & Permissions (RBAC & Staff) */}
            {activeTab === 'roles' && (
                <div className="space-y-10 animate-slide">
                    {/* Top banner / role selector */}
                    <div className="bg-white rounded-[2.5rem] border border-slate-200/80 p-8 shadow-sm space-y-6">
                        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 border-b border-slate-100 pb-5">
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#F59E0B] block mb-1">
                                    GOBERNANZA & SEGURIDAD OPERACIONAL
                                </span>
                                <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight font-display">Matriz de Roles & Privilegios</h2>
                                <p className="text-xs text-slate-400 font-medium mt-0.5">
                                    Control granular de accesos por módulo para colaboradores, recepcionistas, administradores y contadores.
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('admins')}
                                    className="px-4 py-3 bg-amber-50 hover:bg-amber-100 text-[#11171D] rounded-xl text-xs font-black uppercase tracking-wider transition-all border border-amber-200/80 cursor-pointer flex items-center gap-1.5 font-display"
                                >
                                    <Icon name="admin_panel_settings" className="!text-sm text-amber-600" />
                                    Ver Administradores
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowInviteModal(true)}
                                    className="px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-black uppercase tracking-wider transition-all border border-slate-200 cursor-pointer flex items-center gap-2 font-display"
                                >
                                    <Icon name="person_add" className="!text-sm" />
                                    Invitar Staff
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSaveRoles}
                                    disabled={saving}
                                    className="px-6 py-3 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border-none shadow-md flex items-center gap-2 font-display"
                                >
                                    {saving ? 'Guardando...' : 'Guardar Matriz'}
                                </button>
                            </div>
                        </div>

                        {/* Roles pills selector */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {roles.map(r => {
                                const isSelected = selectedRoleKey === r.id;
                                return (
                                    <button
                                        key={r.id}
                                        type="button"
                                        onClick={() => setSelectedRoleKey(r.id)}
                                        className={`p-5 rounded-2xl border text-left transition-all cursor-pointer relative ${
                                            isSelected 
                                                ? 'bg-[#11171D] border-[#11171D] text-white shadow-xl ring-2 ring-[#FDE910]/40' 
                                                : 'bg-slate-50 border-slate-200/80 hover:bg-white text-slate-900'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between mb-2">
                                            <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                                isSelected ? 'bg-[#FDE910] text-[#11171D]' : r.badgeColor
                                            }`}>
                                                {r.isSystem ? 'Sistema' : 'Personalizable'}
                                            </span>
                                            {isSelected && (
                                                <div className="size-2 rounded-full bg-[#FDE910] animate-pulse"></div>
                                            )}
                                        </div>
                                        <h3 className={`text-sm font-black uppercase font-display tracking-wide ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                                            {r.name}
                                        </h3>
                                        <p className={`text-[11px] font-medium leading-relaxed mt-1 line-clamp-2 ${isSelected ? 'text-slate-300' : 'text-slate-400'}`}>
                                            {r.description}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Permissions Table for active role */}
                    <div className="bg-white rounded-[2.5rem] border border-slate-200/80 p-8 shadow-sm space-y-6">
                        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 border-b border-slate-100 pb-4">
                            <div className="flex items-center gap-3">
                                <div className="size-10 rounded-xl bg-[#11171D] text-[#FDE910] flex items-center justify-center font-black">
                                    <Icon name="security" className="!text-lg" />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black uppercase text-slate-900 font-display">
                                        Permisos Activos: <span className="text-[#F59E0B]">{currentRole.name}</span>
                                    </h3>
                                    <p className="text-xs text-slate-400 font-medium">
                                        {currentRole.isSystem 
                                            ? 'Este rol de sistema posee permisos completos protegidos.' 
                                            : 'Activa o desactiva las capacidades de lectura, escritura y eliminación por módulo.'}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-6 text-[10px] font-black uppercase tracking-widest text-slate-400 px-4">
                                <span className="w-16 text-center">Ver</span>
                                <span className="w-16 text-center">Editar</span>
                                <span className="w-16 text-center">Eliminar</span>
                            </div>
                        </div>

                        <div className="divide-y divide-slate-100">
                            {systemModules.map(m => {
                                const perm = currentRole.permissions[m.key] || { read: false, write: false, delete: false };
                                return (
                                    <div key={m.key} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 px-4 rounded-xl transition-colors">
                                        <div className="flex items-center gap-3">
                                            <div className="size-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center">
                                                <Icon name={m.icon} className="!text-sm" />
                                            </div>
                                            <div>
                                                <p className="text-xs font-black text-slate-800 uppercase font-display">{m.label}</p>
                                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{m.category}</span>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-6 self-end sm:self-auto">
                                            {/* Read toggle */}
                                            <button
                                                type="button"
                                                onClick={() => handleTogglePermission(m.key, 'read')}
                                                disabled={currentRole.isSystem}
                                                className={`w-16 py-1.5 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center border-none cursor-pointer ${
                                                    perm.read ? 'bg-emerald-100 text-emerald-800 shadow-xs' : 'bg-slate-100 text-slate-400'
                                                } ${currentRole.isSystem ? 'cursor-not-allowed opacity-90' : 'hover:scale-105'}`}
                                            >
                                                {perm.read ? 'SÍ' : 'NO'}
                                            </button>

                                            {/* Write toggle */}
                                            <button
                                                type="button"
                                                onClick={() => handleTogglePermission(m.key, 'write')}
                                                disabled={currentRole.isSystem}
                                                className={`w-16 py-1.5 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center border-none cursor-pointer ${
                                                    perm.write ? 'bg-emerald-100 text-emerald-800 shadow-xs' : 'bg-slate-100 text-slate-400'
                                                } ${currentRole.isSystem ? 'cursor-not-allowed opacity-90' : 'hover:scale-105'}`}
                                            >
                                                {perm.write ? 'SÍ' : 'NO'}
                                            </button>

                                            {/* Delete toggle */}
                                            <button
                                                type="button"
                                                onClick={() => handleTogglePermission(m.key, 'delete')}
                                                disabled={currentRole.isSystem}
                                                className={`w-16 py-1.5 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center border-none cursor-pointer ${
                                                    perm.delete ? 'bg-rose-100 text-rose-800 shadow-xs' : 'bg-slate-100 text-slate-400'
                                                } ${currentRole.isSystem ? 'cursor-not-allowed opacity-90' : 'hover:scale-105'}`}
                                            >
                                                {perm.delete ? 'SÍ' : 'NO'}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Staff Team Directory */}
                    <div className="bg-white rounded-[2.5rem] border border-slate-200/80 p-8 shadow-sm space-y-6">
                        <div className="border-b border-slate-100 pb-4">
                            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#F59E0B] block mb-1">
                                EQUIPO DE OPERACIONES INTERNO
                            </span>
                            <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight font-display">
                                Directorio del Staff & Asignación de Roles
                            </h2>
                            <p className="text-xs text-stone-600 font-medium mt-0.5">
                                Miembros del equipo con credenciales de acceso al panel de administración y sus respectivas sedes.
                            </p>
                        </div>

                        {/* Mobile Staff Cards (< 768px) */}
                        <div className="md:hidden space-y-3">
                            {staffList.map((member, sIdx) => (
                                <div key={member.id} className="p-4 rounded-2xl border border-stone-200/80 bg-stone-50/50 space-y-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="font-bold text-[#11171D] text-sm truncate">{member.name}</p>
                                            <p className="text-xs text-stone-600 font-mono truncate">{member.email}</p>
                                            <p className="text-xs text-stone-500 mt-0.5">{member.venue}</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const copy = [...staffList];
                                                copy[sIdx].active = !copy[sIdx].active;
                                                setStaffList(copy);
                                            }}
                                            className={`px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider border-none cursor-pointer shrink-0 ${
                                                member.active ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'
                                            }`}
                                        >
                                            {member.active ? 'Activo' : 'Suspendido'}
                                        </button>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <select
                                            aria-label={`Rol de ${member.name}`}
                                            value={member.role}
                                            onChange={e => {
                                                const copy = [...staffList];
                                                copy[sIdx].role = e.target.value as SystemRoleKey;
                                                setStaffList(copy);
                                            }}
                                            disabled={member.role === 'superadmin' && staffList.filter(s => s.role === 'superadmin').length <= 1}
                                            className="flex-1 min-h-[44px] border border-stone-200 rounded-xl px-3 text-xs font-bold text-[#11171D] bg-white"
                                        >
                                            <option value="superadmin">Súper Administrador</option>
                                            <option value="admin">Administrador</option>
                                            <option value="community_manager">Community Manager</option>
                                            <option value="reception">Recepción / Front Desk</option>
                                            <option value="finance">Finanzas & Contabilidad</option>
                                        </select>
                                        {member.role !== 'superadmin' && (
                                            <button
                                                type="button"
                                                aria-label={`Eliminar a ${member.name}`}
                                                onClick={() => handleDeleteStaffMember(member)}
                                                disabled={saving}
                                                className="size-11 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white transition-colors border border-rose-200/70 cursor-pointer flex items-center justify-center shrink-0 disabled:opacity-50"
                                            >
                                                <Icon name="delete" className="!text-base" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="border-b border-slate-100 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                        <th className="pb-3 px-4">Colaborador</th>
                                        <th className="pb-3 px-4">Sede Operativa</th>
                                        <th className="pb-3 px-4">Rol Asignado</th>
                                        <th className="pb-3 px-4 text-center">Estado</th>
                                        <th className="pb-3 px-4 text-right">Acción</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {staffList.map((member, sIdx) => {
                                        return (
                                            <tr key={member.id} className="hover:bg-slate-50/50 transition-colors">
                                                <td className="py-4 px-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="size-9 rounded-xl bg-[#11171D] text-[#FDE910] font-black flex items-center justify-center font-display text-xs">
                                                            {member.name.substring(0, 2).toUpperCase()}
                                                        </div>
                                                        <div>
                                                            <p className="font-bold text-slate-900">{member.name}</p>
                                                            <p className="text-[11px] text-slate-400">{member.email}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="py-4 px-4 font-semibold text-slate-700">
                                                    {member.venue}
                                                </td>
                                                <td className="py-4 px-4">
                                                    <select
                                                        value={member.role}
                                                        onChange={e => {
                                                            const copy = [...staffList];
                                                            copy[sIdx].role = e.target.value as SystemRoleKey;
                                                            setStaffList(copy);
                                                        }}
                                                        disabled={member.role === 'superadmin' && staffList.filter(s => s.role === 'superadmin').length <= 1}
                                                        className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:border-[#11171D]"
                                                    >
                                                        <option value="superadmin">Súper Administrador</option>
                                                        <option value="admin">Administrador</option>
                                                        <option value="community_manager">Community Manager</option>
                                                        <option value="reception">Recepción / Front Desk</option>
                                                        <option value="finance">Finanzas & Contabilidad</option>
                                                    </select>
                                                </td>
                                                <td className="py-4 px-4 text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const copy = [...staffList];
                                                            copy[sIdx].active = !copy[sIdx].active;
                                                            setStaffList(copy);
                                                        }}
                                                        className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border-none cursor-pointer transition-all ${
                                                            member.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'
                                                        }`}
                                                    >
                                                        {member.active ? 'Activo' : 'Suspendido'}
                                                    </button>
                                                </td>
                                                <td className="py-4 px-4 text-right">
                                                    {member.role !== 'superadmin' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteStaffMember(member)}
                                                            disabled={saving}
                                                            className="size-8 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors border-none bg-transparent cursor-pointer disabled:opacity-50"
                                                            title="Eliminar colaborador permanentemente"
                                                        >
                                                            <Icon name="delete" className="!text-sm" />
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB: Admins (Usuarios Administradores) */}
            {activeTab === 'admins' && canManageGlobalAdminsAndSmtp && (
                <div className="space-y-8 animate-slide">
                    {/* Header with Title and Create Button */}
                    <div className="bg-white rounded-[2.5rem] border border-slate-200/80 shadow-sm p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="space-y-1.5">
                            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#F59E0B] flex items-center gap-2">
                                <Icon name="security" className="!text-sm text-[#F59E0B]" />
                                GOBERNANZA & CREDENCIALES DE ACCESO
                            </span>
                            <h2 className="text-3xl font-black text-slate-900 uppercase tracking-tight font-display">
                                Usuarios Administradores
                            </h2>
                            <p className="text-xs text-slate-400 font-medium max-w-2xl">
                                Cuentas con acceso autorizado a la consola de administración (<code className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded text-[11px] font-mono">/admin</code>), con gestión de privilegios RBAC por sede y control de sesión.
                            </p>
                        </div>

                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => setShowAddAdminModal(true)}
                                className="px-6 py-3.5 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2.5 shadow-xl hover:scale-105 active:scale-95 cursor-pointer border-none font-display"
                            >
                                <Icon name="person_add" className="!text-base" />
                                Nuevo Administrador
                            </button>
                        </div>
                    </div>

                    {/* 4 Metric Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        <div className="bg-white p-6 rounded-[2rem] border border-slate-200/80 shadow-sm flex items-center gap-4">
                            <div className="size-14 rounded-2xl bg-[#11171D] text-[#FDE910] flex items-center justify-center shrink-0 shadow-md">
                                <Icon name="admin_panel_settings" className="!text-2xl" />
                            </div>
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total Admins</p>
                                <p className="text-2xl font-black text-slate-900 font-display mt-0.5">{adminUsers.length} Cuentas</p>
                                <p className="text-[10px] font-bold text-emerald-600 mt-0.5">Acceso Activo</p>
                            </div>
                        </div>

                        <div className="bg-white p-6 rounded-[2rem] border border-slate-200/80 shadow-sm flex items-center gap-4">
                            <div className="size-14 rounded-2xl bg-amber-50 text-[#F59E0B] flex items-center justify-center shrink-0 border border-amber-200/50">
                                <Icon name="shield" className="!text-2xl" />
                            </div>
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Súper Admins</p>
                                <p className="text-2xl font-black text-slate-900 font-display mt-0.5">{adminUsers.filter(a => a.adminRoleKey === 'superadmin').length} Directivos</p>
                                <p className="text-[10px] font-bold text-slate-400 mt-0.5">Acceso Sin Restricciones</p>
                            </div>
                        </div>

                        <div className="bg-white p-6 rounded-[2rem] border border-slate-200/80 shadow-sm flex items-center gap-4">
                            <div className="size-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-200/50">
                                <Icon name="storefront" className="!text-2xl" />
                            </div>
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Sedes Buró</p>
                                <p className="text-2xl font-black text-slate-900 font-display mt-0.5">Costa del Este & Casco</p>
                                <p className="text-[10px] font-bold text-slate-400 mt-0.5">MMG Tower & Plaza Herrera</p>
                            </div>
                        </div>

                        <div className="bg-white p-6 rounded-[2rem] border border-slate-200/80 shadow-sm flex items-center gap-4">
                            <div className="size-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-200/50">
                                <Icon name="verified_user" className="!text-2xl" />
                            </div>
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Seguridad Auth</p>
                                <p className="text-2xl font-black text-slate-900 font-display mt-0.5">Supabase JWT</p>
                                <p className="text-[10px] font-bold text-emerald-600 mt-0.5">Tokens Encriptados</p>
                            </div>
                        </div>
                    </div>

                    {/* Administrators Table */}
                    <div className="bg-white rounded-[2.5rem] border border-slate-200/80 shadow-sm p-8 space-y-6">
                        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 border-b border-slate-100 pb-5">
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#F59E0B] block mb-1">
                                    REGISTRO DE OPERADORES
                                </span>
                                <h3 className="text-xl font-black text-slate-900 font-display">
                                    Directorio de Cuentas Administrativas
                                </h3>
                            </div>
                            <div className="text-xs font-bold text-slate-400">
                                {adminUsers.filter(a => a.status === 'active').length} administradores autorizados
                            </div>
                        </div>

                        {/* Mobile Admin Cards (< 768px) */}
                        <div className="md:hidden space-y-3">
                            {adminUsers.map((admin) => (
                                <div key={admin.id} className="p-4 rounded-2xl border border-stone-200/80 bg-stone-50/50 space-y-3.5">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="size-10 rounded-xl bg-[#11171D] text-[#FDE910] font-black flex items-center justify-center font-display text-xs shrink-0">
                                                {admin.name.substring(0, 2).toUpperCase() || 'AD'}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-bold text-[#11171D] text-sm truncate">{admin.name}</p>
                                                <p className="text-xs text-stone-600 font-mono truncate">{admin.email}</p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleToggleAdminStatus(admin.id)}
                                            className={`px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider border-none cursor-pointer shrink-0 ${
                                                admin.status === 'active'
                                                    ? 'bg-emerald-100 text-emerald-800'
                                                    : 'bg-stone-200 text-stone-600'
                                            }`}
                                        >
                                            {admin.status === 'active' ? 'Activo' : 'Suspendido'}
                                        </button>
                                    </div>

                                    <div className="grid grid-cols-1 gap-2.5">
                                        <select
                                            aria-label={`Rol de ${admin.name}`}
                                            value={admin.adminRoleKey}
                                            onChange={e => handleUpdateAdminRole(admin.id, e.target.value as SystemRoleKey)}
                                            className="w-full min-h-[44px] border border-stone-200 rounded-xl px-3 text-xs font-bold text-[#11171D] bg-white"
                                        >
                                            <option value="superadmin">Súper Administrador</option>
                                            <option value="admin">Administrador</option>
                                            <option value="community_manager">Community Manager</option>
                                            <option value="reception">Recepción / Front Desk</option>
                                            <option value="finance">Finanzas & Contabilidad</option>
                                        </select>
                                        <select
                                            aria-label={`Sede de ${admin.name}`}
                                            value={admin.venue}
                                            onChange={e => handleUpdateAdminVenue(admin.id, e.target.value)}
                                            className="w-full min-h-[44px] border border-stone-200 rounded-xl px-3 text-xs font-bold text-stone-700 bg-white"
                                        >
                                            <option value="Todas las Sedes">Todas las Sedes</option>
                                            <option value="Sede Costa del Este • MMG Tower">Costa del Este (MMG Tower)</option>
                                            <option value="Sede Casco Antiguo">Casco Antiguo</option>
                                        </select>
                                    </div>

                                    {admin.email !== 'workspace_admin@buropanama.com' && (
                                        <div className="flex items-center gap-2 pt-1">
                                            <button
                                                type="button"
                                                onClick={() => handleRevokeAdmin(admin.id)}
                                                disabled={saving}
                                                className="flex-1 min-h-[44px] px-3 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-xl text-xs font-bold uppercase tracking-wider border border-amber-200/70 cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                                            >
                                                <Icon name="person_remove" className="!text-sm" />
                                                Revocar
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteAdmin(admin.id)}
                                                disabled={saving}
                                                className="flex-1 min-h-[44px] px-3 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white rounded-xl text-xs font-bold uppercase tracking-wider border border-rose-200/70 cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                                            >
                                                <Icon name="delete" className="!text-sm" />
                                                Eliminar
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>

                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="border-b border-slate-100 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                        <th className="pb-3 px-4">Administrador</th>
                                        <th className="pb-3 px-4">Rol en el Sistema</th>
                                        <th className="pb-3 px-4">Sede Operativa</th>
                                        <th className="pb-3 px-4">Privilegios</th>
                                        <th className="pb-3 px-4 text-center">Estado</th>
                                        <th className="pb-3 px-4 text-right">Acción</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {adminUsers.map((admin) => (
                                        <tr key={admin.id} className="hover:bg-slate-50/60 transition-colors">
                                            <td className="py-4 px-4">
                                                <div className="flex items-center gap-3.5">
                                                    <div className="size-11 rounded-2xl bg-[#11171D] text-[#FDE910] font-black flex items-center justify-center font-display text-sm shadow-md shrink-0">
                                                        {admin.name.substring(0, 2).toUpperCase() || 'AD'}
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <p className="font-bold text-slate-900 text-sm">{admin.name}</p>
                                                            {admin.email === 'workspace_admin@buropanama.com' && (
                                                                <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-md text-[8px] font-black uppercase tracking-wider">
                                                                    Principal
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-[11px] text-slate-400 font-medium font-mono">{admin.email}</p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="py-4 px-4">
                                                <select
                                                    value={admin.adminRoleKey}
                                                    onChange={e => handleUpdateAdminRole(admin.id, e.target.value as SystemRoleKey)}
                                                    className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:border-[#11171D] shadow-sm"
                                                >
                                                    <option value="superadmin">Súper Administrador</option>
                                                    <option value="admin">Administrador</option>
                                                    <option value="community_manager">Community Manager</option>
                                                    <option value="reception">Recepción / Front Desk</option>
                                                    <option value="finance">Finanzas & Contabilidad</option>
                                                </select>
                                            </td>

                                            <td className="py-4 px-4">
                                                <select
                                                    value={admin.venue}
                                                    onChange={e => handleUpdateAdminVenue(admin.id, e.target.value)}
                                                    className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 bg-white focus:outline-none focus:border-[#11171D] shadow-sm"
                                                >
                                                    <option value="Todas las Sedes">Todas las Sedes</option>
                                                    <option value="Sede Costa del Este • MMG Tower">Costa del Este (MMG Tower)</option>
                                                    <option value="Sede Casco Antiguo">Casco Antiguo</option>
                                                </select>
                                            </td>

                                            <td className="py-4 px-4 font-semibold text-slate-600">
                                                {admin.adminRoleKey === 'superadmin' ? (
                                                    <span className="px-2.5 py-1 bg-[#11171D] text-[#FDE910] rounded-lg text-[10px] font-black uppercase tracking-wider whitespace-nowrap inline-block">
                                                        Acceso Total
                                                    </span>
                                                ) : admin.adminRoleKey === 'admin' ? (
                                                    <span className="px-2.5 py-1 bg-indigo-50 text-indigo-800 border border-indigo-200/70 rounded-lg text-[10px] font-bold whitespace-nowrap inline-block">
                                                        Operación Completa
                                                    </span>
                                                ) : admin.adminRoleKey === 'community_manager' ? (
                                                    <span className="px-2.5 py-1 bg-amber-50 text-amber-900 border border-amber-200/60 rounded-lg text-[10px] font-bold whitespace-nowrap inline-block">
                                                        Operaciones & Agenda
                                                    </span>
                                                ) : admin.adminRoleKey === 'reception' ? (
                                                    <span className="px-2.5 py-1 bg-blue-50 text-blue-800 border border-blue-200/60 rounded-lg text-[10px] font-bold whitespace-nowrap inline-block">
                                                        Front Desk & Check-In
                                                    </span>
                                                ) : (
                                                    <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200/60 rounded-lg text-[10px] font-bold whitespace-nowrap inline-block">
                                                        Finanzas & ITBMS
                                                    </span>
                                                )}
                                            </td>

                                            <td className="py-4 px-4 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleAdminStatus(admin.id)}
                                                    className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider border-none cursor-pointer transition-all ${
                                                        admin.status === 'active'
                                                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                                            : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                                                    }`}
                                                >
                                                    {admin.status === 'active' ? 'Activo' : 'Suspendido'}
                                                </button>
                                            </td>

                                            <td className="py-4 px-4 text-right">
                                                {admin.email !== 'workspace_admin@buropanama.com' && (
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRevokeAdmin(admin.id)}
                                                            disabled={saving}
                                                            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border border-amber-200/60 cursor-pointer flex items-center gap-1 disabled:opacity-50"
                                                            title="Revocar acceso de administrador (pasa a miembro regular)"
                                                        >
                                                            <Icon name="person_remove" className="!text-sm" />
                                                            Revocar
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteAdmin(admin.id)}
                                                            disabled={saving}
                                                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border border-rose-200/60 cursor-pointer flex items-center gap-1 disabled:opacity-50"
                                                            title="Eliminar usuario permanentemente de Supabase"
                                                        >
                                                            <Icon name="delete" className="!text-sm" />
                                                            Eliminar
                                                        </button>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 6: SMTP Infrastructure */}
            {activeTab === 'smtp' && canManageGlobalAdminsAndSmtp && (
                <div className="bg-white rounded-[2.5rem] border border-slate-200/80 shadow-sm p-8 sm:p-12 max-w-3xl mx-auto space-y-8 animate-slide">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-4 border-b border-slate-100 pb-5">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#F59E0B]">
                                    INFRAESTRUCTURA DE CORREO
                                </span>
                                {smtpVerifiedStatus === 'ok' && (
                                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-black uppercase tracking-wider">
                                        ● Conectado SSL/TLS
                                    </span>
                                )}
                                {smtpVerifiedStatus === 'error' && (
                                    <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[9px] font-black uppercase tracking-wider">
                                        ● Error de Conexión
                                    </span>
                                )}
                            </div>
                            <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight font-display">Servidor de Correo SMTP</h2>
                            <p className="text-xs text-slate-400 font-medium mt-1">Transmisión activa para alertas operativas, cotizaciones comerciales, confirmaciones de reserva y eventos RSVP.</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                            <button
                                type="button"
                                disabled={verifyingSmtp}
                                onClick={handleVerifySmtpHandshake}
                                className="px-4 py-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 rounded-xl text-xs font-black uppercase tracking-wider transition-all border border-emerald-200 cursor-pointer flex items-center gap-2 disabled:opacity-50"
                            >
                                <Icon name="verified" className="!text-sm" />
                                {verifyingSmtp ? 'Verificando...' : 'Verificar Handshake'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowTestModal(true)}
                                className="px-5 py-3 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-xs font-black uppercase tracking-wider transition-all border-none cursor-pointer flex items-center gap-2 shadow-sm"
                            >
                                <Icon name="mail" className="!text-sm" />
                                Probar Plantillas
                            </button>
                        </div>
                    </div>

                    {/* Active Transactional Channels Summary */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {[
                            { label: 'Alertas', desc: 'Recepción, socios y sistema', icon: 'notifications_active' },
                            { label: 'Cotizaciones', desc: 'Envío y firma digital', icon: 'request_quote' },
                            { label: 'Confirmaciones', desc: 'Salas, oficinas y pases', icon: 'calendar_month' },
                            { label: 'Eventos RSVP', desc: 'Cupos y recordatorios', icon: 'local_activity' },
                        ].map((ch) => (
                            <div key={ch.label} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                                <div className="size-8 rounded-xl bg-[#11171D] text-[#FDE910] flex items-center justify-center shrink-0">
                                    <Icon name={ch.icon} className="!text-sm" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[11px] font-black uppercase text-slate-900 truncate">{ch.label}</p>
                                    <p className="text-[10px] text-slate-400 font-medium leading-tight mt-0.5">{ch.desc}</p>
                                </div>
                            </div>
                        ))}
                    </div>

                    <form onSubmit={handleSaveSMTP} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Servidor SMTP (Host)</label>
                                <input
                                    type="text"
                                    required
                                    value={smtpData.host}
                                    onChange={(e) => setSmtpData({ ...smtpData, host: e.target.value })}
                                    className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-medium focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D]"
                                    placeholder="e.g. smtp.resend.com"
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Puerto SMTP</label>
                                <input
                                    type="number"
                                    required
                                    value={smtpData.port}
                                    onChange={(e) => setSmtpData({ ...smtpData, port: parseInt(e.target.value) || 587 })}
                                    className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-medium focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D]"
                                    placeholder="e.g. 587"
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Usuario SMTP</label>
                                <input
                                    type="text"
                                    required
                                    value={smtpData.username}
                                    onChange={(e) => setSmtpData({ ...smtpData, username: e.target.value })}
                                    className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-medium focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D]"
                                    placeholder="e.g. resend"
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Contraseña SMTP / API Key</label>
                                <div className="relative flex items-center">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        value={smtpData.password}
                                        onChange={(e) => setSmtpData({ ...smtpData, password: e.target.value })}
                                        className="w-full border border-slate-200 rounded-xl p-3.5 pr-10 text-xs font-medium focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D]"
                                        placeholder="API Key o Password"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3 text-slate-400 hover:text-slate-600 bg-transparent border-none cursor-pointer"
                                    >
                                        <Icon name={showPassword ? 'visibility_off' : 'visibility'} className="!text-lg" />
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Nombre del Remitente</label>
                                <input
                                    type="text"
                                    required
                                    value={smtpData.senderName}
                                    onChange={(e) => setSmtpData({ ...smtpData, senderName: e.target.value })}
                                    className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-medium focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D]"
                                    placeholder="e.g. BURÓ Panamá"
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Email de Envío (Remitente)</label>
                                <input
                                    type="email"
                                    required
                                    value={smtpData.senderEmail}
                                    onChange={(e) => setSmtpData({ ...smtpData, senderEmail: e.target.value })}
                                    className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-medium focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D]"
                                    placeholder="e.g. onboarding@resend.dev"
                                />
                            </div>
                        </div>

                        <div className="pt-6 border-t border-slate-100 flex justify-end">
                            <button
                                type="submit"
                                disabled={saving}
                                className="px-8 py-3.5 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border-none shadow-lg flex items-center justify-center min-w-[160px] font-display"
                            >
                                {saving ? 'Guardando...' : 'Guardar SMTP'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Invite Staff Member Modal */}
            {showInviteModal && (
                <div className="modal-backdrop" role="dialog" aria-modal="true">
                    <div className="modal-container max-w-md !rounded-[2.5rem] shadow-2xl p-8 bg-white border border-slate-200/80 relative">
                        <button 
                            type="button"
                            onClick={() => setShowInviteModal(false)}
                            className="modal-close-btn absolute right-6 top-6 size-10 rounded-full border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer transition-all hover:scale-105 shadow-sm"
                            title="Cerrar modal"
                        >
                            <Icon name="close" className="!text-lg text-slate-700" />
                        </button>

                        <div className="size-16 bg-[#11171D] text-[#FDE910] rounded-2xl flex items-center justify-center mx-auto shadow-md mb-6">
                            <Icon name="person_add" className="!text-3xl" />
                        </div>

                        <div className="space-y-1.5 text-center mb-6">
                            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#F59E0B] block">
                                GESTIÓN DE EQUIPO
                            </span>
                            <h3 className="text-2xl font-black uppercase tracking-tight text-slate-900 leading-tight font-display">
                                Invitar Colaborador
                            </h3>
                            <p className="text-slate-400 text-xs font-medium">
                                Asigna el rol operativo y la sede autorizada para el nuevo miembro del staff.
                            </p>
                        </div>

                        <form onSubmit={handleAddStaffMember} className="space-y-4">
                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest text-left mb-1.5">Nombre Completo</label>
                                <input
                                    type="text"
                                    required
                                    value={newStaffMember.name}
                                    onChange={e => setNewStaffMember({ ...newStaffMember, name: e.target.value })}
                                    placeholder="Ej. Ana Morales"
                                    className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-semibold focus:outline-none focus:border-[#11171D]"
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest text-left mb-1.5">Correo Electrónico</label>
                                <input
                                    type="email"
                                    required
                                    value={newStaffMember.email}
                                    onChange={e => setNewStaffMember({ ...newStaffMember, email: e.target.value })}
                                    placeholder="ana.morales@buropanama.com"
                                    className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-medium focus:outline-none focus:border-[#11171D]"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest text-left mb-1.5">Rol Inicial</label>
                                    <select
                                        value={newStaffMember.role}
                                        onChange={e => setNewStaffMember({ ...newStaffMember, role: e.target.value as SystemRoleKey })}
                                        className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:border-[#11171D]"
                                    >
                                        <option value="community_manager">Community Manager</option>
                                        <option value="reception">Recepción</option>
                                        <option value="finance">Finanzas</option>
                                        <option value="superadmin">Súper Admin</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest text-left mb-1.5">Sede</label>
                                    <select
                                        value={newStaffMember.venue}
                                        onChange={e => setNewStaffMember({ ...newStaffMember, venue: e.target.value })}
                                        className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:border-[#11171D]"
                                    >
                                        <option value="Sede Casco Antiguo">Casco Antiguo</option>
                                        <option value="Sede Costa del Este">Costa del Este</option>
                                        <option value="Todas las Sedes">Todas las Sedes</option>
                                    </select>
                                </div>
                            </div>

                            <div className="flex flex-col gap-3 pt-3">
                                <button
                                    type="submit"
                                    className="w-full h-14 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 border-none cursor-pointer font-display shadow-lg"
                                >
                                    <Icon name="check" className="!text-base" />
                                    Confirmar e Invitar
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowInviteModal(false)}
                                    className="w-full h-12 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs uppercase tracking-wider transition-all border-none cursor-pointer"
                                >
                                    Descartar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Create Admin Modal */}
            {showAddAdminModal && (
                <div className="modal-backdrop" role="dialog" aria-modal="true">
                    <div className="modal-container max-w-lg !rounded-[2.5rem] shadow-2xl p-8 bg-white border border-slate-200/80 relative">
                        <button 
                            type="button"
                            onClick={() => setShowAddAdminModal(false)}
                            className="modal-close-btn absolute right-6 top-6 size-10 rounded-full border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer transition-all hover:scale-105 shadow-sm"
                            title="Cerrar modal"
                        >
                            <Icon name="close" className="!text-lg text-slate-700" />
                        </button>

                        <div className="size-16 bg-[#11171D] text-[#FDE910] rounded-2xl flex items-center justify-center mx-auto shadow-md mb-6">
                            <Icon name="admin_panel_settings" className="!text-3xl" />
                        </div>

                        <div className="space-y-1.5 text-center mb-6">
                            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#F59E0B] block">
                                SEGURIDAD DE ACCESO
                            </span>
                            <h3 className="text-2xl font-black uppercase tracking-tight text-slate-900 leading-tight font-display">
                                Nuevo Administrador
                            </h3>
                            <p className="text-slate-400 text-xs font-medium">
                                Habilita credenciales con permisos de consola para un nuevo directivo o colaborador.
                            </p>
                        </div>

                        <form onSubmit={handleCreateAdminSubmit} className="space-y-4">
                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest text-left mb-1.5">Nombre Completo</label>
                                <input
                                    type="text"
                                    required
                                    value={newAdminForm.name}
                                    onChange={e => setNewAdminForm({ ...newAdminForm, name: e.target.value })}
                                    placeholder="Ej. Carlos Mendoza"
                                    className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-semibold focus:outline-none focus:border-[#11171D]"
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest text-left mb-1.5">Correo Electrónico Administrativo</label>
                                <input
                                    type="email"
                                    required
                                    value={newAdminForm.email}
                                    onChange={e => setNewAdminForm({ ...newAdminForm, email: e.target.value })}
                                    placeholder="carlos.mendoza@buropanama.com"
                                    className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-medium focus:outline-none focus:border-[#11171D]"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest text-left mb-1.5">Rol Administrativo</label>
                                    <select
                                        value={newAdminForm.role}
                                        onChange={e => setNewAdminForm({ ...newAdminForm, role: e.target.value as SystemRoleKey })}
                                        className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:border-[#11171D]"
                                    >
                                        <option value="superadmin">Súper Administrador</option>
                                        <option value="admin">Administrador</option>
                                        <option value="community_manager">Community Manager</option>
                                        <option value="reception">Recepción / Front Desk</option>
                                        <option value="finance">Finanzas & Contabilidad</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest text-left mb-1.5">Sede Asignada</label>
                                    <select
                                        value={newAdminForm.venue}
                                        onChange={e => setNewAdminForm({ ...newAdminForm, venue: e.target.value })}
                                        className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:border-[#11171D]"
                                    >
                                        <option value="Todas las Sedes">Todas las Sedes</option>
                                        <option value="Sede Costa del Este • MMG Tower">Costa del Este</option>
                                        <option value="Sede Casco Antiguo">Casco Antiguo</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest text-left mb-1.5">Contraseña Temporal</label>
                                <input
                                    type="password"
                                    value={newAdminForm.password}
                                    onChange={e => setNewAdminForm({ ...newAdminForm, password: e.target.value })}
                                    placeholder="••••••••••••"
                                    className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-medium focus:outline-none focus:border-[#11171D]"
                                />
                                <p className="text-[10px] text-slate-400 mt-1">Opcional. Si se deja vacía, se enviará invitación con enlace seguro.</p>
                            </div>

                            <div className="flex flex-col gap-3 pt-3">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="w-full h-14 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 border-none cursor-pointer font-display shadow-lg disabled:opacity-50"
                                >
                                    {saving ? (
                                        <div className="size-4 border-2 border-[#FDE910]/30 border-t-[#FDE910] rounded-full animate-spin"></div>
                                    ) : (
                                        <>
                                            <Icon name="verified_user" className="!text-base" />
                                            Crear y Autorizar Administrador
                                        </>
                                    )}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowAddAdminModal(false)}
                                    className="w-full h-12 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs uppercase tracking-wider transition-all border-none cursor-pointer"
                                >
                                    Descartar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Test Connection Modal */}
            {showTestModal && (
                <div className="modal-backdrop" role="dialog" aria-modal="true">
                    <div className="modal-container max-w-md !rounded-[2.5rem] shadow-2xl p-8 bg-white border border-slate-200/80 relative">
                        {/* Close button */}
                        <button 
                            type="button"
                            onClick={() => setShowTestModal(false)}
                            className="modal-close-btn absolute right-6 top-6 size-10 rounded-full border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer transition-all hover:scale-105 shadow-sm"
                            title="Cerrar modal"
                        >
                            <Icon name="close" className="!text-lg text-slate-700" />
                        </button>

                        <div className="size-16 bg-[#11171D] text-[#FDE910] rounded-2xl flex items-center justify-center mx-auto shadow-md mb-6">
                            <Icon name="mark_email_read" className="!text-3xl" />
                        </div>

                        <div className="space-y-2 text-center mb-6">
                            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#F59E0B] block">
                                TEST DE PROTOCOLO
                            </span>
                            <h3 className="text-2xl font-black uppercase tracking-tight text-slate-900 leading-tight font-display">Probar Servidor SMTP</h3>
                            <p className="text-slate-400 text-xs font-medium uppercase tracking-wider leading-relaxed">
                                Enviaremos un correo de bienvenida de prueba para validar la entrega.
                            </p>
                        </div>

                        <form onSubmit={handleSendTestEmail} className="space-y-4">
                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest text-left mb-1.5">Flujo / Plantilla a Validar</label>
                                <select
                                    value={testTemplateType}
                                    onChange={(e) => setTestTemplateType(e.target.value as any)}
                                    className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:border-[#11171D]"
                                >
                                    <option value="all">Todos los flujos (4 correos: Alerta, Cotización, Reserva, Evento)</option>
                                    <option value="alert">1. Alerta Operativa / Recepción</option>
                                    <option value="quote">2. Cotización / Propuesta Comercial</option>
                                    <option value="reservation">3. Confirmación de Reserva de Espacio</option>
                                    <option value="rsvp">4. Confirmación de Evento (RSVP)</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest text-left mb-1.5">Dirección de Destino</label>
                                <input
                                    type="email"
                                    required
                                    value={testEmail}
                                    onChange={(e) => setTestEmail(e.target.value)}
                                    placeholder="ejemplo@correo.com"
                                    className="w-full border border-slate-200 rounded-xl p-3.5 text-xs font-medium focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D]"
                                />
                            </div>

                            <div className="flex flex-col gap-3">
                                <button
                                    type="submit"
                                    disabled={testing}
                                    className="w-full h-14 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-3 border-none cursor-pointer font-display shadow-lg"
                                >
                                    {testing ? (
                                        <div className="size-5 border-2 border-[#FDE910] border-t-transparent rounded-full animate-spin"></div>
                                    ) : (
                                        <Icon name="send" className="!text-lg" />
                                    )}
                                    {testing ? 'PROBANDO...' : 'ENVIAR CORREO PRUEBA'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowTestModal(false)}
                                    className="w-full h-12 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs uppercase tracking-wider transition-all border-none cursor-pointer"
                                >
                                    Descartar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Settings;

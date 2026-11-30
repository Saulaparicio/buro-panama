import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabase';
import { useTenant } from '../../contexts/TenantContext';
import { toast } from 'react-hot-toast';
import confetti from 'canvas-confetti';
import { Icon } from '../../components/ui/Icon';
import { LabeledProgressIndicator } from '../../components/ui/LabeledProgressIndicator';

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

const Settings: React.FC = () => {
    const { tenant } = useTenant();
    const [activeTab, setActiveTab] = useState<'general' | 'locations' | 'policies' | 'billing' | 'smtp'>('general');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [testing, setTesting] = useState(false);
    const [testEmail, setTestEmail] = useState('');
    const [showTestModal, setShowTestModal] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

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

    const saveSettingsSection = async (updatedFields: Record<string, any>, successMessage: string) => {
        if (!tenant?.id) return;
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

    const handleSendTestEmail = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!testEmail) {
            toast.error('Ingresa una dirección de correo válida.');
            return;
        }

        setTesting(true);
        try {
            const { data, error } = await supabase.functions.invoke('send-email', {
                body: {
                    type: 'welcome',
                    to: testEmail,
                    memberName: 'Usuario de Prueba SMTP',
                    tenantId: tenant?.id,
                    smtp: {
                        host: smtpData.host,
                        port: smtpData.port,
                        username: smtpData.username,
                        password: smtpData.password,
                        sender_email: smtpData.senderEmail,
                        sender_name: smtpData.senderName
                    }
                }
            });

            if (error) throw error;
            if (data && data.error) throw new Error(data.error);

            toast.success('¡Correo de prueba enviado con éxito! Revisa tu bandeja.');
            setShowTestModal(false);
        } catch (err: any) {
            console.error('SMTP test error:', err);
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

    return (
        <div className="max-w-[1240px] mx-auto space-y-10 animate-fade pb-32 px-4 sm:px-6">
            {/* Header */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-4">
                <div>
                    <div className="text-[10px] font-extrabold text-[#F59E0B] uppercase tracking-widest flex items-center gap-2 mb-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#F59E0B]"></span>
                        GOBERNANZA OPERACIONAL • BURÓ PANAMÁ
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 font-display">
                        Configuración Global
                    </h1>
                    <p className="text-xs text-slate-400 font-medium mt-1">
                        Ajustes de marca, sedes físicas, políticas de reserva, cumplimiento fiscal y correo.
                    </p>
                </div>

                {/* Navigation Tabs Bar */}
                <div className="flex flex-wrap bg-slate-100 p-1.5 rounded-2xl border border-slate-200/80 shadow-inner gap-1">
                    <button
                        onClick={() => setActiveTab('general')}
                        className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border-none font-display flex items-center gap-2 ${activeTab === 'general' ? 'bg-[#11171D] text-[#FDE910] shadow-md' : 'text-slate-600 hover:text-slate-900 bg-transparent'}`}
                    >
                        <Icon name="palette" className="!text-sm" />
                        Marca
                    </button>
                    <button
                        onClick={() => setActiveTab('locations')}
                        className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border-none font-display flex items-center gap-2 ${activeTab === 'locations' ? 'bg-[#11171D] text-[#FDE910] shadow-md' : 'text-slate-600 hover:text-slate-900 bg-transparent'}`}
                    >
                        <Icon name="location_on" className="!text-sm" />
                        Sedes & WiFi
                    </button>
                    <button
                        onClick={() => setActiveTab('policies')}
                        className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border-none font-display flex items-center gap-2 ${activeTab === 'policies' ? 'bg-[#11171D] text-[#FDE910] shadow-md' : 'text-slate-600 hover:text-slate-900 bg-transparent'}`}
                    >
                        <Icon name="event_available" className="!text-sm" />
                        Políticas
                    </button>
                    <button
                        onClick={() => setActiveTab('billing')}
                        className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border-none font-display flex items-center gap-2 ${activeTab === 'billing' ? 'bg-[#11171D] text-[#FDE910] shadow-md' : 'text-slate-600 hover:text-slate-900 bg-transparent'}`}
                    >
                        <Icon name="payments" className="!text-sm" />
                        Fiscal & ITBMS
                    </button>
                    <button
                        onClick={() => setActiveTab('smtp')}
                        className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border-none font-display flex items-center gap-2 ${activeTab === 'smtp' ? 'bg-[#11171D] text-[#FDE910] shadow-md' : 'text-slate-600 hover:text-slate-900 bg-transparent'}`}
                    >
                        <Icon name="mail" className="!text-sm" />
                        SMTP
                    </button>
                </div>
            </div>

            {/* TAB 1: General (Brand Identity) */}
            {activeTab === 'general' && (
                <div className="bg-white rounded-[2.5rem] border border-slate-200/80 shadow-sm p-8 sm:p-12 max-w-3xl mx-auto space-y-8 animate-slide">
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

            {/* TAB 5: SMTP Infrastructure */}
            {activeTab === 'smtp' && (
                <div className="bg-white rounded-[2.5rem] border border-slate-200/80 shadow-sm p-8 sm:p-12 max-w-3xl mx-auto space-y-8 animate-slide">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-4 border-b border-slate-100 pb-5">
                        <div>
                            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#F59E0B] block mb-1">
                                INFRAESTRUCTURA DE CORREO
                            </span>
                            <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight font-display">Servidor de Correo SMTP</h2>
                            <p className="text-xs text-slate-400 font-medium mt-1">Configura las credenciales SMTP para el envío global de notificaciones y cotizaciones.</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowTestModal(true)}
                            className="px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold uppercase tracking-wider transition-all border border-slate-200 cursor-pointer flex items-center gap-2 self-start sm:self-auto"
                        >
                            <Icon name="mail" className="!text-sm" />
                            Probar Conexión
                        </button>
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

                        <form onSubmit={handleSendTestEmail} className="space-y-6">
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

import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabase';
import { Member, Quote } from '../types';
import { useTranslation } from 'react-i18next';
import { useTenant } from '../contexts/TenantContext';
import { Icon } from '../components/ui/Icon';
import { LabeledProgressIndicator } from '../components/ui/LabeledProgressIndicator';

interface HomeProps {
    profile?: Member | null;
}

const Home: React.FC<HomeProps> = ({ profile: initialProfile }) => {
    const { t, i18n } = useTranslation();
    const { tenant } = useTenant();
    const [profile, setProfile] = useState<Member | null>(initialProfile ?? null);
    const [pendingQuotes, setPendingQuotes] = useState<Quote[]>([]);
    const [upcomingReservations, setUpcomingReservations] = useState<any[]>([]);
    const [nextEvent, setNextEvent] = useState<any | null>(null);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState<string | null>(null);

    useEffect(() => {
        if (initialProfile) {
            setProfile(initialProfile);
        }
    }, [initialProfile]);

    const fetchDashboardData = useCallback(async () => {
        if (!tenant) {
            setLoading(false);
            return;
        }
        setLoading(true);
        setFetchError(null);
        try {
            let activeProfile = initialProfile ?? profile;
            let userId = activeProfile?.id;
            let userEmail = activeProfile?.email;

            if (!userId) {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    userId = user.id;
                    userEmail = user.email;
                    const { data: profileData } = await supabase
                        .from('profiles')
                        .select('*')
                        .eq('id', user.id)
                        .single();
                    if (profileData) {
                        activeProfile = profileData;
                        setProfile(profileData);
                    }
                }
            }

            if (userId) {
                const nowIso = new Date().toISOString();

                const quotesPromise = userEmail
                    ? supabase
                          .from('quotes')
                          .select('id, total, status, created_at')
                          .eq('tenant_id', tenant.id)
                          .eq('client_email', userEmail)
                          .eq('status', 'sent')
                    : Promise.resolve({ data: [], error: null });

                const reservationsPromise = supabase
                    .from('reservations')
                    .select('id, start_time, end_time, status, spaces(name, type)')
                    .eq('member_id', userId)
                    .gte('start_time', nowIso)
                    .neq('status', 'cancelled')
                    .order('start_time', { ascending: true })
                    .limit(4);

                const eventsPromise = supabase
                    .from('events')
                    .select('id, title, description, event_date, location')
                    .eq('tenant_id', tenant.id)
                    .gte('event_date', nowIso)
                    .order('event_date', { ascending: true })
                    .limit(1);

                const [quotesRes, reservationsRes, eventsRes] = await Promise.all([
                    quotesPromise,
                    reservationsPromise,
                    eventsPromise,
                ]);

                if (reservationsRes.error) {
                    throw reservationsRes.error;
                }

                setPendingQuotes((quotesRes.data as Quote[]) || []);
                setUpcomingReservations(reservationsRes.data || []);
                setNextEvent(eventsRes.data?.[0] || null);
            }
        } catch (err) {
            console.error('Error loading dashboard data:', err);
            setFetchError(t('home_error_load'));
        } finally {
            setLoading(false);
        }
    }, [tenant, initialProfile, t]);

    useEffect(() => {
        fetchDashboardData();
    }, [fetchDashboardData]);

    if (loading) {
        return (
            <div className="min-h-[60vh] flex flex-col items-center justify-center gap-6">
                <LabeledProgressIndicator
                    labels={
                        i18n.language?.startsWith('en')
                            ? ['Syncing workspace...', 'Loading reservations & credits...']
                            : ['Sincronizando espacio de trabajo...', 'Obteniendo reservas y saldo...']
                    }
                    intervalMs={800}
                />
            </div>
        );
    }

    const localeTag = i18n.language?.startsWith('en') ? 'en-US' : 'es-PA';
    const todayFormatted = new Intl.DateTimeFormat(localeTag, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(new Date());

    const roleLabel =
        profile?.role === 'admin'
            ? t('home_role_admin')
            : profile?.role === 'staff'
            ? t('home_role_staff')
            : (profile as any)?.plan_name || t('home_role_member');

    const firstName = (profile?.name || 'Socio').split(' ')[0];
    const qrPayload = `BURO-PASS:${profile?.id || 'GUEST'}`;
    const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&color=11171D&bgcolor=FFFFFF&data=${encodeURIComponent(qrPayload)}`;

    const getStatusBadge = (status?: string) => {
        const normalized = (status || 'confirmed').toLowerCase();
        if (normalized === 'pending') {
            return { label: t('home_status_pending'), cls: 'bg-amber-50 text-amber-800 border-amber-200' };
        }
        if (normalized === 'cancelled') {
            return { label: t('home_status_cancelled'), cls: 'bg-rose-50 text-rose-800 border-rose-200' };
        }
        return { label: t('home_status_confirmed'), cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
    };

    return (
        <div className="space-y-8 max-w-7xl mx-auto animate-fade pb-16">
            {/* Top Architectural Header */}
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-7 border-b border-stone-200">
                <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-stone-600 capitalize">
                        {todayFormatted}
                    </p>
                    <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-[#11171D] font-display leading-tight">
                        {t('home_greeting')} {firstName}
                    </h1>
                    <p className="text-sm text-stone-600 font-medium">{t('home_subtitle')}</p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <div className="px-4 py-3 rounded-2xl bg-white border border-stone-200/80 shadow-sm flex items-center gap-3">
                        <div className="size-9 rounded-xl bg-stone-100 text-[#11171D] flex items-center justify-center shrink-0">
                            <Icon name="workspace_premium" size={18} />
                        </div>
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-600">
                                {t('nav_plans', 'Plan')}
                            </p>
                            <p className="text-xs font-black text-[#11171D]">{roleLabel}</p>
                        </div>
                    </div>

                    <div className="px-4 py-3 rounded-2xl bg-[#11171D] text-white shadow-sm flex items-center gap-3">
                        <div className="size-9 rounded-xl bg-[#FDE910]/15 text-[#FDE910] flex items-center justify-center shrink-0">
                            <Icon name="bolt" size={18} />
                        </div>
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-white/75">
                                {t('home_credits_label')}
                            </p>
                            <p className="text-xs font-black text-[#FDE910] tabular-nums">
                                {profile?.credits ?? 0} {t('home_credits_available')}
                            </p>
                        </div>
                    </div>
                </div>
            </header>

            {/* Error Alert with Retry */}
            {fetchError && (
                <div
                    role="alert"
                    className="p-4 sm:p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                    <div className="flex items-center gap-3">
                        <Icon name="error" size={20} className="text-rose-600 shrink-0" />
                        <p className="text-sm font-semibold">{fetchError}</p>
                    </div>
                    <button
                        type="button"
                        onClick={fetchDashboardData}
                        className="min-h-[44px] px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold uppercase tracking-wider border-none cursor-pointer shrink-0"
                    >
                        {t('home_retry')}
                    </button>
                </div>
            )}

            {/* Pending Commercial Quote Banner */}
            {pendingQuotes.length > 0 && (
                <section
                    aria-label={t('home_quote_badge')}
                    className="bg-[#11171D] text-white rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-md"
                >
                    <div className="space-y-1.5">
                        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FDE910]/15 text-[#FDE910] text-[11px] font-bold uppercase tracking-wider">
                            <span className="size-1.5 rounded-full bg-[#FDE910]" />
                            {t('home_quote_badge')}
                        </span>
                        <h2 className="text-xl font-black text-white font-display">
                            {t('home_quote_title')}
                        </h2>
                    </div>
                    <Link
                        to={`/quote/${pendingQuotes[0].id}`}
                        className="min-h-[44px] px-5 py-3 rounded-xl bg-[#FDE910] hover:bg-yellow-300 text-[#11171D] text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 shrink-0 transition-colors"
                    >
                        <span>{t('home_quote_cta')}</span>
                        <Icon name="arrow_forward" size={16} />
                    </Link>
                </section>
            )}

            {/* Main Bento Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left 8 Cols: Quick Booking + Upcoming Reservations */}
                <div className="lg:col-span-8 space-y-6">
                    {/* Quick Booking Presets */}
                    <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-7 shadow-sm space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                            <div>
                                <h2 className="text-xl font-black text-[#11171D] font-display">
                                    {t('home_quick_book_title')}
                                </h2>
                                <p className="text-xs text-stone-600 font-medium mt-0.5">
                                    {t('home_quick_book_subtitle')}
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            {[
                                {
                                    to: '/reservations?type=boardroom',
                                    icon: 'meeting_room',
                                    title: t('home_preset_boardroom'),
                                    desc: t('home_preset_boardroom_desc'),
                                },
                                {
                                    to: '/reservations?type=desk',
                                    icon: 'desk',
                                    title: t('home_preset_desk'),
                                    desc: t('home_preset_desk_desc'),
                                },
                                {
                                    to: '/reservations?type=booth',
                                    icon: 'noise_control_on',
                                    title: t('home_preset_booth'),
                                    desc: t('home_preset_booth_desc'),
                                },
                            ].map((preset) => (
                                <Link
                                    key={preset.to}
                                    to={preset.to}
                                    className="group p-4 sm:p-5 rounded-2xl bg-[#FBFBFA] hover:bg-stone-100 border border-stone-200/80 hover:border-[#11171D]/30 transition-all flex flex-col justify-between gap-4"
                                >
                                    <div className="size-10 rounded-xl bg-[#11171D] text-[#FDE910] flex items-center justify-center">
                                        <Icon name={preset.icon} size={20} />
                                    </div>
                                    <div className="space-y-1">
                                        <h3 className="text-sm font-black text-[#11171D] font-display">
                                            {preset.title}
                                        </h3>
                                        <p className="text-xs text-stone-600 leading-relaxed">
                                            {preset.desc}
                                        </p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </section>

                    {/* Upcoming Reservations */}
                    <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-7 shadow-sm space-y-5">
                        <div className="flex items-center justify-between gap-3">
                            <h2 className="text-xl font-black text-[#11171D] font-display">
                                {t('home_upcoming_title')}
                            </h2>
                            <Link
                                to="/reservations"
                                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-bold text-[#11171D] hover:bg-stone-100 transition-colors"
                            >
                                <span>{t('home_upcoming_view_all')}</span>
                                <Icon name="arrow_forward" size={14} />
                            </Link>
                        </div>

                        {upcomingReservations.length > 0 ? (
                            <div className="divide-y divide-stone-200/70">
                                {upcomingReservations.map((res) => {
                                    const badge = getStatusBadge(res.status);
                                    const startDate = new Date(res.start_time);
                                    const endDate = new Date(res.end_time);
                                    const dateLabel = new Intl.DateTimeFormat(localeTag, {
                                        weekday: 'short',
                                        day: 'numeric',
                                        month: 'short',
                                    }).format(startDate);
                                    const timeLabel = `${startDate.toLocaleTimeString(localeTag, {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                    })} – ${endDate.toLocaleTimeString(localeTag, {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                    })}`;

                                    return (
                                        <div
                                            key={res.id}
                                            className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                        >
                                            <div className="flex items-center gap-3.5 min-w-0">
                                                <div className="size-11 rounded-xl bg-stone-100 text-[#11171D] flex items-center justify-center shrink-0">
                                                    <Icon name="calendar_today" size={20} />
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className="text-sm font-black text-[#11171D] truncate">
                                                        {res.spaces?.name || 'Espacio BURÓ'}
                                                    </h3>
                                                    <p className="text-xs text-stone-600 font-medium capitalize">
                                                        {dateLabel} • <span className="font-mono">{timeLabel}</span>
                                                    </p>
                                                </div>
                                            </div>
                                            <span
                                                className={`self-start sm:self-center px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${badge.cls}`}
                                            >
                                                {badge.label}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="rounded-2xl bg-[#FBFBFA] border border-dashed border-stone-300 p-8 text-center space-y-3">
                                <div className="size-12 rounded-2xl bg-stone-100 text-stone-600 flex items-center justify-center mx-auto">
                                    <Icon name="calendar_month" size={24} />
                                </div>
                                <div className="space-y-1">
                                    <h3 className="text-sm font-black text-[#11171D]">
                                        {t('home_upcoming_empty_title')}
                                    </h3>
                                    <p className="text-xs text-stone-600 max-w-sm mx-auto">
                                        {t('home_upcoming_empty_desc')}
                                    </p>
                                </div>
                                <Link
                                    to="/reservations"
                                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#11171D] hover:bg-stone-800 text-[#FDE910] text-xs font-black uppercase tracking-wider transition-colors"
                                >
                                    <Icon name="add" size={16} />
                                    {t('home_upcoming_empty_cta')}
                                </Link>
                            </div>
                        )}
                    </section>
                </div>

                {/* Right 4 Cols: Digital Access Pass (Real Scannable QR) + Live Community Event */}
                <div className="lg:col-span-4 space-y-6">
                    {/* Digital Access Pass */}
                    <section className="bg-[#11171D] text-white rounded-2xl p-6 shadow-md space-y-5">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h2 className="text-lg font-black text-white font-display">
                                    {t('home_pass_title')}
                                </h2>
                                <p className="text-xs text-white/75 mt-1 leading-relaxed">
                                    {t('home_pass_subtitle')}
                                </p>
                            </div>
                            <span className="size-2.5 rounded-full bg-emerald-400 shrink-0 mt-1.5" aria-hidden="true" />
                        </div>

                        <div className="bg-white rounded-2xl p-4 flex flex-col items-center justify-center gap-2.5">
                            <img
                                src={qrImageUrl}
                                alt={`Código QR de acceso de ${profile?.name || 'Socio'}`}
                                width={160}
                                height={160}
                                loading="lazy"
                                decoding="async"
                                className="size-40 rounded-lg"
                            />
                            <p className="text-[11px] font-mono font-bold text-stone-700 tracking-wider">
                                ID: {(profile?.id || 'BURO').slice(0, 8).toUpperCase()}
                            </p>
                        </div>

                        <div className="space-y-3">
                            <p className="text-xs text-white/75 text-center">
                                {t('home_pass_valid')}
                            </p>
                            <Link
                                to="/checkin"
                                className="w-full min-h-[44px] px-4 rounded-xl bg-[#FDE910] hover:bg-yellow-300 text-[#11171D] text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                            >
                                <Icon name="qr_code_scanner" size={18} />
                                <span>{t('home_pass_cta')}</span>
                            </Link>
                        </div>
                    </section>

                    {/* Live Next Community Event */}
                    <section className="bg-white rounded-2xl border border-stone-200/80 p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between gap-3">
                            <h2 className="text-lg font-black text-[#11171D] font-display">
                                {t('home_community_title')}
                            </h2>
                            <Link
                                to="/events"
                                aria-label={t('home_community_link_label')}
                                className="size-11 rounded-xl bg-stone-100 hover:bg-[#11171D] text-[#11171D] hover:text-[#FDE910] flex items-center justify-center transition-colors shrink-0"
                            >
                                <Icon name="arrow_outward" size={18} />
                            </Link>
                        </div>

                        {nextEvent ? (
                            <div className="p-4 rounded-2xl bg-[#FBFBFA] border border-stone-200/80 space-y-2.5">
                                <p className="text-xs font-mono font-bold text-stone-600 uppercase">
                                    {new Intl.DateTimeFormat(localeTag, {
                                        weekday: 'short',
                                        day: 'numeric',
                                        month: 'short',
                                        hour: '2-digit',
                                        minute: '2-digit',
                                    }).format(new Date(nextEvent.event_date))}
                                </p>
                                <h3 className="text-base font-black text-[#11171D] font-display leading-snug">
                                    {nextEvent.title}
                                </h3>
                                {nextEvent.location && (
                                    <p className="text-xs text-stone-600 flex items-center gap-1.5">
                                        <Icon name="location_on" size={14} />
                                        <span>{nextEvent.location}</span>
                                    </p>
                                )}
                                <Link
                                    to="/events"
                                    className="inline-flex items-center justify-center min-h-[44px] w-full mt-2 rounded-xl bg-[#11171D] hover:bg-stone-800 text-white text-xs font-bold uppercase tracking-wider transition-colors"
                                >
                                    {t('home_community_cta')}
                                </Link>
                            </div>
                        ) : (
                            <div className="p-5 rounded-2xl bg-[#FBFBFA] border border-stone-200/80 space-y-3">
                                <p className="text-xs text-stone-600 leading-relaxed">
                                    {t('home_community_empty')}
                                </p>
                                <Link
                                    to="/community"
                                    className="inline-flex items-center justify-center min-h-[44px] w-full rounded-xl bg-stone-100 hover:bg-stone-200 text-[#11171D] text-xs font-bold uppercase tracking-wider transition-colors"
                                >
                                    {t('nav_community')}
                                </Link>
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </div>
    );
};

export default Home;

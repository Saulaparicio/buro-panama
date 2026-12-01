import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://ykzdknkvpbnpxxychzmj.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_r3JiEgvQRBxo0qNExXbkPw_cpKBKFZp';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

/**
 * Create a new Supabase Auth user using an ephemeral client so the
 * currently logged-in admin session is not replaced.
 */
export const signUpWithoutSessionSwitch = async (
    email: string,
    password: string,
    metadata?: Record<string, any>
) => {
    const ephemeralClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
        },
    });
    return ephemeralClient.auth.signUp({
        email,
        password,
        options: metadata ? { data: metadata } : undefined,
    });
};

export const signInWithoutSessionSwitch = async (email: string, password: string) => {
    const ephemeralClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
        },
    });
    return ephemeralClient.auth.signInWithPassword({ email, password });
};

// ─────────────────────────────────────────────
// Email Notification Helpers (SMTP via Supabase Edge Function `send-email`)
// ─────────────────────────────────────────────

const invokeEmail = async (body: Record<string, any>) => {
    const { data, error } = await supabase.functions.invoke('send-email', { body });
    if (error) {
        console.error('Email invoke error:', error);
        return { data: null, error };
    }
    if (data?.error) {
        console.error('SMTP delivery error:', data.error);
        return { data, error: new Error(data.error) };
    }
    return { data, error: null };
};

/** Verify SMTP server TCP/TLS/Auth handshake without sending an email */
export const verifySmtpConnection = async (params?: {
    tenantId?: string;
    smtp?: {
        host: string;
        port: number;
        username: string;
        password: string;
        sender_email: string;
        sender_name: string;
    };
}) => invokeEmail({ verifyOnly: true, ...params });

/** Send an operational, commercial or reception alert email */
export const sendAlertEmail = async (params: {
    to?: string;
    notifyAdmin?: boolean;
    subject?: string;
    alertCategory?: string;
    alertTitle: string;
    alertMessage: string;
    details?: { label: string; value: string }[];
    ctaLabel?: string;
    ctaUrl?: string;
    tenantId?: string;
}) => invokeEmail({ type: 'alert', ...params });

/** Notify admin & client when a quote/proposal is accepted */
export const sendQuoteAcceptedEmail = async (params: {
    quoteId: string;
    quoteUrl?: string;
    tenantId?: string;
}) => invokeEmail({ type: 'quote_accepted', ...params });

/** Send a quote/proposal email to a client */
export const sendQuoteEmail = async (params: {
    to: string;
    clientName: string;
    quoteId: string;
    items: { description: string; quantity: number; price: number }[];
    total: number;
    notes?: string;
    quoteUrl: string;
    tenantId?: string;
}) => invokeEmail({ type: 'quote', ...params });

/** Send a reservation confirmation email */
export const sendReservationEmail = async (params: {
    to: string;
    memberName: string;
    spaceName: string;
    reservationDate: string;
    referenceCode?: string;
    notes?: string;
    tenantId?: string;
}) => invokeEmail({ type: 'reservation', ...params });

/** Send an RSVP/event confirmation email */
export const sendRsvpEmail = async (params: {
    to: string;
    memberName: string;
    eventName: string;
    eventDate: string;
    eventLocation: string;
    tenantId?: string;
}) => invokeEmail({ type: 'rsvp', ...params });

/** Send a welcome email to a new member */
export const sendWelcomeEmail = async (params: {
    to: string;
    memberName: string;
    tenantId?: string;
}) => invokeEmail({ type: 'welcome', ...params });

// Legacy compat
export const sendEmailNotification = async (params: {
    to: string;
    subject: string;
    memberName: string;
    reservationDate: string;
    spaceName: string;
    eventLocation?: string;
    type?: 'reservation' | 'rsvp';
    tenantId?: string;
}) => {
    if (params.type === 'rsvp') {
        return sendRsvpEmail({
            to: params.to,
            memberName: params.memberName,
            eventName: params.subject.replace('Confirmación de Registro: ', ''),
            eventDate: params.reservationDate,
            eventLocation: params.eventLocation || params.spaceName,
            tenantId: params.tenantId,
        });
    }
    return sendReservationEmail({
        to: params.to,
        memberName: params.memberName,
        spaceName: params.spaceName,
        reservationDate: params.reservationDate,
        tenantId: params.tenantId,
    });
};

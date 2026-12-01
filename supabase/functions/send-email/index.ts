import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import nodemailer from "npm:nodemailer@6.9.16";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function escapeHtml(text: any): string {
  if (text === null || text === undefined) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatSmartDate(val: any): string {
  if (!val) return "Por confirmar";
  const str = String(val).trim();
  // Only parse as Date if it looks like an ISO timestamp or numeric date, not an already-formatted Spanish phrase
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) {
      return parsed.toLocaleString("es-PA", {
        timeZone: "America/Panama",
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  }
  return escapeHtml(str);
}

// ─────────────────────────────────────────────
// Branded Email Shell (Buró Panamá Design System)
// ─────────────────────────────────────────────

function emailShell(params: {
  tenantName: string;
  logoUrl?: string;
  brandColor?: string;
  badge: string;
  title: string;
  bodyHtml: string;
}) {
  const accent = escapeHtml(params.brandColor || "#FDE910");
  const tenantName = escapeHtml(params.tenantName || "BURÓ Panamá");

  return `
  <div style="background-color:#F4F4F2; padding:36px 16px; font-family:'Inter','Helvetica Neue',Arial,sans-serif; color:#11171D;">
    <div style="max-width:600px; margin:0 auto; background-color:#FFFFFF; border-radius:20px; overflow:hidden; border:1px solid #E5E7EB; box-shadow:0 10px 25px rgba(17,23,29,0.06);">
      <div style="background-color:#11171D; padding:32px 36px; text-align:center;">
        ${
          params.logoUrl
            ? `<img src="${escapeHtml(params.logoUrl)}" alt="${tenantName}" style="max-height:44px; margin:0 auto 14px; display:block;" />`
            : `<div style="width:44px; height:44px; line-height:44px; background-color:${accent}; color:#11171D; border-radius:12px; margin:0 auto 14px; font-size:20px; font-weight:900; text-align:center;">B</div>`
        }
        <p style="margin:0 0 6px; font-size:10px; font-weight:800; letter-spacing:2.5px; text-transform:uppercase; color:${accent};">${escapeHtml(params.badge)}</p>
        <h1 style="margin:0; font-size:24px; font-weight:900; letter-spacing:-0.4px; color:#FFFFFF;">${escapeHtml(params.title)}</h1>
      </div>
      <div style="padding:32px 36px; font-size:15px; line-height:1.65; color:#374151;">
        ${params.bodyHtml}
      </div>
      <div style="background-color:#F9FAFB; border-top:1px solid #F3F4F6; padding:20px 36px; text-align:center;">
        <p style="margin:0; font-size:11px; color:#9CA3AF; font-weight:600;">© ${new Date().getFullYear()} ${tenantName} • Costa del Este & Casco Antiguo, Ciudad de Panamá</p>
      </div>
    </div>
  </div>`;
}

function welcomeTemplate(data: any) {
  return emailShell({
    tenantName: data.tenant?.name,
    logoUrl: data.tenant?.logo_url,
    brandColor: data.tenant?.brand_color,
    badge: "BIENVENIDA & ACCESO",
    title: "¡Bienvenido a BURÓ Panamá!",
    bodyHtml: `
      <p style="margin-top:0;">Hola <strong style="color:#11171D;">${escapeHtml(data.memberName || "Socio")}</strong>,</p>
      <p>Tu conexión con el ecosistema de espacios ejecutivos de <strong>${escapeHtml(data.tenant?.name || "BURÓ Panamá")}</strong> está activa y operativa.</p>
      <div style="background-color:#F8FAFC; border:1px solid #E2E8F0; border-left:4px solid #11171D; border-radius:12px; padding:18px 20px; margin:24px 0;">
        <p style="margin:0; font-size:13px; color:#475569;"><strong>Estado del Servidor SMTP:</strong> Verificado y transmitiendo notificaciones transaccionales correctamente.</p>
      </div>
      <p style="margin-bottom:0;">Ya puedes gestionar tus reservas de salas, pases QR, eventos e invitados desde tu portal.</p>
    `,
  });
}

function alertTemplate(data: any) {
  const detailsRows = Array.isArray(data.details)
    ? data.details
        .map(
          (d: any) => `
        <tr>
          <td style="padding:8px 0; font-size:13px; color:#6B7280; font-weight:600; border-bottom:1px solid #F1F5F9;">${escapeHtml(d.label)}</td>
          <td style="padding:8px 0; font-size:13px; color:#11171D; font-weight:700; text-align:right; border-bottom:1px solid #F1F5F9;">${escapeHtml(d.value)}</td>
        </tr>`
        )
        .join("")
    : "";

  return emailShell({
    tenantName: data.tenant?.name,
    logoUrl: data.tenant?.logo_url,
    brandColor: data.tenant?.brand_color,
    badge: data.alertCategory || "ALERTA OPERATIVA",
    title: data.alertTitle || "Notificación del Sistema",
    bodyHtml: `
      <p style="margin-top:0;">${escapeHtml(data.alertMessage || "Se ha registrado un nuevo evento operativo en la plataforma.")}</p>
      ${
        detailsRows
          ? `<table style="width:100%; border-collapse:collapse; background-color:#F8FAFC; border-radius:12px; padding:16px; margin:20px 0;"><tbody>${detailsRows}</tbody></table>`
          : ""
      }
      ${
        data.ctaUrl
          ? `<div style="text-align:center; margin-top:28px;">
              <a href="${escapeHtml(data.ctaUrl)}" style="display:inline-block; background-color:#11171D; color:#FDE910; padding:14px 28px; text-decoration:none; border-radius:12px; font-weight:800; font-size:13px; letter-spacing:1px; text-transform:uppercase;">
                ${escapeHtml(data.ctaLabel || "ABRIR EN CONSOLA")}
              </a>
            </div>`
          : ""
      }
    `,
  });
}

function quoteTemplate(data: any) {
  const itemsHtml = (data.items || [])
    .map(
      (item: any) => `
    <tr>
      <td style="padding:12px 8px 12px 0; border-bottom:1px solid #E5E7EB; color:#11171D;">
        <strong style="display:block; font-size:14px;">${escapeHtml(item.description)}</strong>
      </td>
      <td style="padding:12px 8px; border-bottom:1px solid #E5E7EB; text-align:center; color:#4B5563;">${escapeHtml(item.quantity)}</td>
      <td style="padding:12px 8px; border-bottom:1px solid #E5E7EB; text-align:right; color:#4B5563;">$${Number(item.price || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
      <td style="padding:12px 0 12px 8px; border-bottom:1px solid #E5E7EB; text-align:right; font-weight:700; color:#11171D;">$${(Number(item.quantity || 1) * Number(item.price || 0)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
    </tr>`
    )
    .join("");

  const subtotal = Number(data.total || 0);
  const tax = subtotal * 0.07;
  const finalTotal = subtotal + tax;

  return emailShell({
    tenantName: data.tenant?.name,
    logoUrl: data.tenant?.logo_url,
    brandColor: data.tenant?.brand_color,
    badge: "PROPUESTA COMERCIAL",
    title: "Cotización de Espacios & Membresía",
    bodyHtml: `
      <p style="margin-top:0;">Hola <strong style="color:#11171D;">${escapeHtml(data.clientName)}</strong>,</p>
      <p>Presentamos a continuación nuestra propuesta personalizada de servicios en <strong>${escapeHtml(data.tenant?.name || "BURÓ Panamá")}</strong>:</p>
      ${
        data.notes
          ? `<div style="background-color:#F8FAFC; border-radius:12px; padding:16px 18px; margin:20px 0; border-left:4px solid #11171D;">
              <p style="margin:0; font-size:13px; color:#4B5563;"><strong>Notas:</strong> ${escapeHtml(data.notes)}</p>
            </div>`
          : ""
      }
      <table style="width:100%; border-collapse:collapse; margin:20px 0;">
        <thead>
          <tr>
            <th style="padding:10px 8px 10px 0; text-align:left; font-size:11px; color:#6B7280; border-bottom:2px solid #E5E7EB; text-transform:uppercase;">Concepto</th>
            <th style="padding:10px 8px; text-align:center; font-size:11px; color:#6B7280; border-bottom:2px solid #E5E7EB; text-transform:uppercase;">Cant.</th>
            <th style="padding:10px 8px; text-align:right; font-size:11px; color:#6B7280; border-bottom:2px solid #E5E7EB; text-transform:uppercase;">Tarifa</th>
            <th style="padding:10px 0 10px 8px; text-align:right; font-size:11px; color:#6B7280; border-bottom:2px solid #E5E7EB; text-transform:uppercase;">Total</th>
          </tr>
        </thead>
        <tbody>${itemsHtml}</tbody>
      </table>
      <div style="background-color:#F9FAFB; padding:18px 20px; border-radius:12px; margin:24px 0; text-align:right;">
        <div style="font-size:13px; color:#4B5563; margin-bottom:6px;">Subtotal: <strong>$${subtotal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></div>
        <div style="font-size:13px; color:#4B5563; margin-bottom:10px;">ITBMS (7%): <strong>$${tax.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></div>
        <div style="border-top:1px solid #E5E7EB; padding-top:10px; font-size:18px; font-weight:900; color:#11171D;">Total: $${finalTotal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
      </div>
      ${
        data.quoteUrl
          ? `<div style="text-align:center; margin-top:28px;">
              <a href="${escapeHtml(data.quoteUrl)}" style="display:inline-block; background-color:#11171D; color:#FDE910; padding:16px 32px; text-decoration:none; border-radius:12px; font-weight:800; font-size:14px; letter-spacing:0.8px; text-transform:uppercase;">
                REVISAR Y ACEPTAR PROPUESTA
              </a>
            </div>`
          : ""
      }
    `,
  });
}

function reservationTemplate(data: any) {
  return emailShell({
    tenantName: data.tenant?.name,
    logoUrl: data.tenant?.logo_url,
    brandColor: data.tenant?.brand_color,
    badge: "CONFIRMACIÓN DE ESPACIO",
    title: "Reserva Confirmada",
    bodyHtml: `
      <p style="margin-top:0;">Hola <strong style="color:#11171D;">${escapeHtml(data.memberName || "Socio")}</strong>,</p>
      <p>Tu reserva en <strong>${escapeHtml(data.tenant?.name || "BURÓ Panamá")}</strong> ha quedado registrada exitosamente:</p>
      <div style="background-color:#F8FAFC; border:1px solid #E2E8F0; padding:20px 22px; border-radius:14px; margin:22px 0;">
        <p style="margin:0 0 10px;"><strong>Espacio:</strong> ${escapeHtml(data.spaceName)}</p>
        <p style="margin:0 0 10px;"><strong>Fecha y Horario:</strong> ${formatSmartDate(data.reservationDate)}</p>
        ${data.referenceCode ? `<p style="margin:0 0 10px;"><strong>Código de Referencia:</strong> <code style="background:#11171D; color:#FDE910; padding:2px 8px; border-radius:6px; font-weight:700;">${escapeHtml(data.referenceCode)}</code></p>` : ""}
        ${data.notes ? `<p style="margin:0;"><strong>Notas:</strong> ${escapeHtml(data.notes)}</p>` : ""}
      </div>
      <p style="margin-bottom:0;">Recuerda presentar tu pase QR digital al ingresar a recepción. ¡Te esperamos!</p>
    `,
  });
}

function rsvpTemplate(data: any) {
  return emailShell({
    tenantName: data.tenant?.name,
    logoUrl: data.tenant?.logo_url,
    brandColor: data.tenant?.brand_color,
    badge: "AGENDA & COMUNIDAD",
    title: "Asistencia Confirmada (RSVP)",
    bodyHtml: `
      <p style="margin-top:0;">Hola <strong style="color:#11171D;">${escapeHtml(data.memberName || "Socio")}</strong>,</p>
      <p>Tu cupo ha sido reservado para el siguiente encuentro exclusivo en <strong>${escapeHtml(data.tenant?.name || "BURÓ Panamá")}</strong>:</p>
      <div style="background-color:#F8FAFC; border:1px solid #E2E8F0; padding:20px 22px; border-radius:14px; margin:22px 0;">
        <p style="margin:0 0 10px;"><strong>Evento:</strong> ${escapeHtml(data.eventName)}</p>
        <p style="margin:0 0 10px;"><strong>Fecha y Hora:</strong> ${formatSmartDate(data.eventDate)}</p>
        <p style="margin:0;"><strong>Ubicación:</strong> ${escapeHtml(data.eventLocation || "Sede Buró Panamá")}</p>
      </div>
      <p style="margin-bottom:0;">¡Será un gusto contar con tu participación!</p>
    `,
  });
}

// ─────────────────────────────────────────────
// Main Request Handler
// ─────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { type, to, subject, tenantId, verifyOnly, ...data } = body;

    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Configuración interna de Supabase incompleta en Edge Function.");
    }

    // Service client used strictly server-side to resolve tenant & SMTP secrets safely
    const adminSupabase = createClient(supabaseUrl, supabaseServiceKey);

    // Authenticate caller unless this is a verified public quote acceptance (`quote_accepted`)
    const authHeader = req.headers.get("Authorization");
    let callerUser: any = null;
    let callerRole: string | null = null;

    if (authHeader && supabaseAnonKey) {
      const userClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: userData } = await userClient.auth.getUser();
      callerUser = userData?.user || null;
      if (callerUser) {
        const { data: prof } = await adminSupabase
          .from("profiles")
          .select("role")
          .eq("id", callerUser.id)
          .maybeSingle();
        callerRole = prof?.role || "member";
      }
    }

    if (type !== "quote_accepted" && !callerUser) {
      return new Response(
        JSON.stringify({ error: "Sesión requerida para enviar notificaciones por correo." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Resolve Tenant & SMTP Credentials
    let resolvedTenantId = tenantId;
    if (!resolvedTenantId && type === "quote_accepted" && data.quoteId) {
      const { data: q } = await adminSupabase
        .from("quotes")
        .select("tenant_id")
        .eq("id", data.quoteId)
        .maybeSingle();
      resolvedTenantId = q?.tenant_id;
    }

    let tenantQuery = adminSupabase.from("tenants").select("id, name, settings");
    if (resolvedTenantId) {
      tenantQuery = tenantQuery.eq("id", resolvedTenantId);
    } else {
      tenantQuery = tenantQuery.eq("slug", "buro-panama");
    }
    const { data: tenantRecord } = await tenantQuery.limit(1).maybeSingle();

    const finalTenantId = tenantRecord?.id || resolvedTenantId;
    const tenantData = {
      name: tenantRecord?.name || "BURÓ Panamá",
      logo_url: tenantRecord?.settings?.logo_url,
      brand_color: tenantRecord?.settings?.brand_color || "#FDE910",
    };
    data.tenant = tenantData;

    let smtpConfig: any = null;

    // Only admins/staff may pass raw unsaved `body.smtp` credentials (for "Probar Conexión" in Settings)
    if (body.smtp && body.smtp.host && (callerRole === "admin" || callerRole === "staff")) {
      smtpConfig = body.smtp;
    } else if (finalTenantId) {
      const { data: secretData } = await adminSupabase
        .from("tenant_secrets")
        .select("*")
        .eq("tenant_id", finalTenantId)
        .maybeSingle();

      if (secretData && secretData.smtp_host) {
        smtpConfig = {
          host: secretData.smtp_host,
          port: Number(secretData.smtp_port) || 587,
          username: secretData.smtp_username,
          password: secretData.smtp_password,
          sender_name: secretData.smtp_sender_name,
          sender_email: secretData.smtp_sender_email,
        };
      } else if (tenantRecord?.settings?.smtp?.host) {
        smtpConfig = tenantRecord.settings.smtp;
      }
    }

    if (!smtpConfig || !smtpConfig.host) {
      throw new Error("No se encontraron credenciales SMTP configuradas para este workspace.");
    }

    const portNum = Number(smtpConfig.port) || 587;
    const transporter = nodemailer.createTransport({
      host: String(smtpConfig.host).trim(),
      port: portNum,
      secure: portNum === 465,
      auth: {
        user: String(smtpConfig.username || "").trim(),
        pass: String(smtpConfig.password || ""),
      },
      connectionTimeout: 12000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });

    // Optional handshake-only verification mode
    if (verifyOnly) {
      await transporter.verify();
      return new Response(
        JSON.stringify({
          success: true,
          verified: true,
          host: smtpConfig.host,
          port: portNum,
          sender: smtpConfig.sender_email,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
      );
    }

    // Special flow: Public Quote Accepted -> verify quote in DB, email both Admin Alert + Client Receipt
    if (type === "quote_accepted") {
      if (!data.quoteId) throw new Error("quoteId es requerido para confirmar una propuesta.");
      const { data: quoteRow, error: qErr } = await adminSupabase
        .from("quotes")
        .select("*")
        .eq("id", data.quoteId)
        .single();
      if (qErr || !quoteRow) throw new Error("Propuesta no encontrada.");

      const totalFormatted = `$${(Number(quoteRow.total || 0) * 1.07).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} (ITBMS incl.)`;

      const adminRecipient = smtpConfig.sender_email;
      const sentIds: string[] = [];

      if (adminRecipient) {
        const adminHtml = alertTemplate({
          tenant: tenantData,
          alertCategory: "PROPUESTA ACEPTADA",
          alertTitle: "¡Cotización Aceptada por el Cliente!",
          alertMessage: `${quoteRow.client_name} ha firmado y aceptado digitalmente su propuesta comercial.`,
          details: [
            { label: "Cliente", value: quoteRow.client_name },
            { label: "Correo", value: quoteRow.client_email },
            { label: "Monto Total", value: totalFormatted },
            { label: "ID Propuesta", value: String(quoteRow.id).slice(0, 8).toUpperCase() },
          ],
          ctaLabel: "Ver Cotizaciones",
          ctaUrl: data.quoteUrl || undefined,
        });
        const adminInfo = await transporter.sendMail({
          from: `"${smtpConfig.sender_name || "BURÓ Panamá"}" <${smtpConfig.sender_email}>`,
          to: adminRecipient,
          subject: `✅ Propuesta Aceptada: ${quoteRow.client_name} - BURÓ Panamá`,
          html: adminHtml,
        });
        sentIds.push(adminInfo.messageId);
      }

      if (quoteRow.client_email) {
        const clientHtml = alertTemplate({
          tenant: tenantData,
          alertCategory: "CONFIRMACIÓN COMERCIAL",
          alertTitle: "Hemos recibido tu aceptación",
          alertMessage: `Hola ${quoteRow.client_name}, confirmamos la aceptación formal de tu propuesta en ${tenantData.name}. Nuestro equipo administrativo se pondrá en contacto contigo para coordinar la activación inmediata.`,
          details: [
            { label: "Titular", value: quoteRow.client_name },
            { label: "Monto Aprobado", value: totalFormatted },
            { label: "Estado", value: "Aceptada Digitalmente" },
          ],
          ctaLabel: "Ver Propuesta Firmada",
          ctaUrl: data.quoteUrl || undefined,
        });
        const clientInfo = await transporter.sendMail({
          from: `"${smtpConfig.sender_name || "BURÓ Panamá"}" <${smtpConfig.sender_email}>`,
          to: quoteRow.client_email,
          subject: `Confirmación de Propuesta Aceptada - ${tenantData.name}`,
          html: clientHtml,
        });
        sentIds.push(clientInfo.messageId);
      }

      return new Response(
        JSON.stringify({ success: true, messageIds: sentIds }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
      );
    }

    // Resolve recipient (`to`, or fallback to admin email when `notifyAdmin: true`)
    const recipient = to || (data.notifyAdmin ? smtpConfig.sender_email : "");
    if (!recipient) {
      throw new Error("Destinatario de correo ('to') no especificado.");
    }

    let html = "";
    let emailSubject = subject || "";

    if (type === "welcome") {
      html = welcomeTemplate(data);
      emailSubject = subject || `Bienvenido a ${tenantData.name}`;
    } else if (type === "alert") {
      html = alertTemplate(data);
      emailSubject = subject || `[Alerta] ${data.alertTitle || "Notificación Operativa"} - ${tenantData.name}`;
    } else if (type === "quote") {
      html = quoteTemplate(data);
      emailSubject = subject || `Propuesta Comercial - ${tenantData.name}`;
    } else if (type === "reservation") {
      html = reservationTemplate(data);
      emailSubject = subject || `Confirmación de Reserva: ${data.spaceName || "Espacio"} - ${tenantData.name}`;
    } else if (type === "rsvp") {
      html = rsvpTemplate(data);
      emailSubject = subject || `Confirmación de Asistencia: ${data.eventName || "Evento"} - ${tenantData.name}`;
    } else {
      html = welcomeTemplate(data);
      emailSubject = subject || `Notificación - ${tenantData.name}`;
    }

    const info = await transporter.sendMail({
      from: `"${smtpConfig.sender_name || "BURÓ Panamá"}" <${smtpConfig.sender_email}>`,
      to: Array.isArray(recipient) ? recipient.join(",") : recipient,
      subject: emailSubject,
      html,
    });

    return new Response(
      JSON.stringify({ success: true, messageId: info.messageId, accepted: info.accepted }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error: any) {
    console.error("Error sending email:", error?.message || error);
    return new Response(
      JSON.stringify({ error: error?.message || "Error desconocido al conectar con el servidor SMTP." }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  }
});

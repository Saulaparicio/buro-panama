-- ========================================================================================
-- MIGRACIÓN DE PARCHES DE SEGURIDAD (SECURITY FIXES)
-- Proyecto: BURÓ Panamá Workspace
-- ========================================================================================

-- 1. PROTECCIÓN DE ESCALADA DE PRIVILEGIOS EN PROFILES (ROLE Y CRÉDITOS)
-- Previene que cualquier usuario normal pueda auto-asignarse rol 'admin' o aumentar créditos.

CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_columns()
RETURNS TRIGGER AS $$
BEGIN
    -- Permitir solo si el ejecutor es service_role o un usuario con rol 'admin' / 'staff'
    IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.credits IS DISTINCT FROM OLD.credits) THEN
        IF (
            coalesce(auth.jwt() ->> 'role', '') <> 'service_role' 
            AND public.get_auth_user_role() NOT IN ('admin', 'staff')
        ) THEN
            RAISE EXCEPTION 'Operación denegada: no tienes autorización para modificar roles o saldo de créditos.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_protect_profile_sensitive_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_sensitive_columns
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.protect_profile_sensitive_columns();


-- 2. AISLAMIENTO Y PROTECCIÓN DE CREDENCIALES SMTP (TENANT SECRETS)
-- Las credenciales de SMTP nunca deben estar expuestas en tablas legibles por usuarios anónimos o miembros.

CREATE TABLE IF NOT EXISTS public.tenant_secrets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE UNIQUE NOT NULL,
    smtp_host TEXT,
    smtp_port INT DEFAULT 465,
    smtp_username TEXT,
    smtp_password TEXT,
    smtp_sender_name TEXT,
    smtp_sender_email TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.tenant_secrets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_secrets_admin_only" ON public.tenant_secrets;
CREATE POLICY "tenant_secrets_admin_only" ON public.tenant_secrets
FOR ALL USING (
    tenant_id = public.get_auth_tenant_id() AND 
    (public.get_auth_user_role() IN ('admin', 'staff') OR coalesce(auth.jwt() ->> 'role', '') = 'service_role')
);

-- Migrar datos de SMTP existentes desde tenants.settings hacia tenant_secrets de forma segura
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN SELECT id, settings FROM public.tenants WHERE settings->'smtp' IS NOT NULL
    LOOP
        INSERT INTO public.tenant_secrets (
            tenant_id, 
            smtp_host, 
            smtp_port, 
            smtp_username, 
            smtp_password, 
            smtp_sender_name, 
            smtp_sender_email
        )
        VALUES (
            r.id,
            r.settings->'smtp'->>'host',
            (r.settings->'smtp'->>'port')::INT,
            r.settings->'smtp'->>'username',
            r.settings->'smtp'->>'password',
            r.settings->'smtp'->>'sender_name',
            r.settings->'smtp'->>'sender_email'
        )
        ON CONFLICT (tenant_id) DO UPDATE SET
            smtp_host = EXCLUDED.smtp_host,
            smtp_port = EXCLUDED.smtp_port,
            smtp_username = EXCLUDED.smtp_username,
            smtp_password = EXCLUDED.smtp_password,
            smtp_sender_name = EXCLUDED.smtp_sender_name,
            smtp_sender_email = EXCLUDED.smtp_sender_email,
            updated_at = now();

        -- Limpiar el campo sensible de la tabla tenants pública
        UPDATE public.tenants 
        SET settings = settings - 'smtp'
        WHERE id = r.id;
    END LOOP;
END $$;


-- 3. HOMOGENEIZACIÓN DE POLÍTICAS RLS EN TABLAS ADMINISTRATIVAS
-- Reemplazar dependencia de app_metadata (no confiable en cliente) por public.get_auth_tenant_id()

DO $$
DECLARE
    t TEXT;
    admin_tables TEXT[] := ARRAY['membership_tiers', 'benefits', 'events', 'memberships', 'payments', 'guests', 'quotes'];
BEGIN
    FOREACH t IN ARRAY admin_tables
    LOOP
        IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = t) THEN
            EXECUTE format('DROP POLICY IF EXISTS "%I_read" ON %I', t, t);
            EXECUTE format('DROP POLICY IF EXISTS "%I_write" ON %I', t, t);
            
            EXECUTE format('CREATE POLICY "%I_read" ON %I FOR SELECT USING (tenant_id = public.get_auth_tenant_id())', t, t);
            EXECUTE format('CREATE POLICY "%I_write" ON %I FOR ALL USING (tenant_id = public.get_auth_tenant_id() AND public.get_auth_user_role() IN (''admin'', ''staff''))', t, t);
        END IF;
    END LOOP;
END $$;

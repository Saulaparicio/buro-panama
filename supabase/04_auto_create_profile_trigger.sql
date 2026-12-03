-- ========================================================================================
-- TRIGGER AUTOMÁTICO DE PERFIL AL CREAR USUARIOS EN SUPABASE AUTH
-- Garantiza que todo usuario creado (desde /admin/settings, /registro o Supabase Dashboard)
-- tenga automáticamente su fila sincronizada en public.profiles con el tenant_id correcto.
-- Ejecutar una sola vez en el SQL Editor de Supabase Dashboard.
-- ========================================================================================

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER AS $$
DECLARE
    v_tenant_id UUID;
    v_role TEXT;
    v_name TEXT;
    v_settings JSONB;
BEGIN
    -- 1. Resolver tenant_id (metadata -> admin principal -> primer tenant)
    BEGIN
        v_tenant_id := NULLIF(NEW.raw_user_meta_data->>'tenant_id', '')::UUID;
    EXCEPTION WHEN invalid_text_representation THEN
        v_tenant_id := NULL;
    END;

    IF v_tenant_id IS NULL THEN
        SELECT tenant_id INTO v_tenant_id
        FROM public.profiles
        WHERE lower(email) = 'workspace_admin@buropanama.com'
        LIMIT 1;
    END IF;

    IF v_tenant_id IS NULL THEN
        SELECT id INTO v_tenant_id
        FROM public.tenants
        ORDER BY created_at ASC
        LIMIT 1;
    END IF;

    -- 2. Resolver rol y nombre desde metadata
    v_role := LOWER(COALESCE(NULLIF(NEW.raw_user_meta_data->>'role', ''), 'member'));
    IF v_role NOT IN ('admin', 'staff', 'member') THEN
        v_role := 'member';
    END IF;

    v_name := COALESCE(
        NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
        NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''),
        SPLIT_PART(COALESCE(NEW.email, 'usuario'), '@', 1)
    );

    -- 3. Settings iniciales según rol
    IF v_role IN ('admin', 'staff') THEN
        v_settings := jsonb_build_object(
            'admin_role', COALESCE(NULLIF(NEW.raw_user_meta_data->>'admin_role', ''), 'superadmin'),
            'venue', COALESCE(NULLIF(NEW.raw_user_meta_data->>'venue', ''), 'Todas las Sedes'),
            'onboardingCompleted', true
        );
    ELSE
        v_settings := jsonb_build_object('onboardingCompleted', false);
    END IF;

    -- 4. Limpiar posible perfil huérfano previo con el mismo correo y otro UUID
    IF NEW.email IS NOT NULL THEN
        DELETE FROM public.profiles
        WHERE lower(email) = lower(NEW.email)
          AND id <> NEW.id;
    END IF;

    -- 5. Insertar o actualizar el perfil sincronizado
    INSERT INTO public.profiles (id, email, name, role, status, tenant_id, settings)
    VALUES (
        NEW.id,
        LOWER(NEW.email),
        v_name,
        v_role,
        'active',
        v_tenant_id,
        v_settings
    )
    ON CONFLICT (id) DO UPDATE SET
        email = COALESCE(EXCLUDED.email, public.profiles.email),
        name = COALESCE(NULLIF(public.profiles.name, ''), EXCLUDED.name),
        tenant_id = COALESCE(public.profiles.tenant_id, EXCLUDED.tenant_id),
        settings = COALESCE(public.profiles.settings, '{}'::jsonb) || EXCLUDED.settings;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_auth_user();

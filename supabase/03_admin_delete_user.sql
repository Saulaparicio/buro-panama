-- ========================================================================================
-- ELIMINACIÓN COMPLETA DE USUARIOS DESDE ADMIN (PROFILES + AUTH.USERS)
-- Ejecutar en el SQL Editor de Supabase Dashboard
-- ========================================================================================

-- 1. Política RLS DELETE en profiles para administradores del mismo tenant
DROP POLICY IF EXISTS "profiles_delete_admin" ON public.profiles;
CREATE POLICY "profiles_delete_admin" ON public.profiles
FOR DELETE USING (
    tenant_id = public.get_auth_tenant_id()
    AND public.get_auth_user_role() IN ('admin', 'staff')
    AND id <> auth.uid()
);

-- 2. Función RPC SECURITY DEFINER para eliminar tanto de profiles como de auth.users
CREATE OR REPLACE FUNCTION public.admin_delete_user(target_user_id UUID)
RETURNS VOID AS $$
DECLARE
    caller_role TEXT;
    caller_tenant UUID;
    target_tenant UUID;
    target_email TEXT;
    deleted_profiles INT := 0;
    deleted_auth INT := 0;
BEGIN
    caller_role := public.get_auth_user_role();
    caller_tenant := public.get_auth_tenant_id();

    IF auth.uid() IS NULL OR caller_role IS NULL OR caller_role NOT IN ('admin', 'staff') THEN
        RAISE EXCEPTION 'Acceso denegado: solo administradores pueden eliminar usuarios.';
    END IF;

    IF target_user_id = auth.uid() THEN
        RAISE EXCEPTION 'No puedes eliminar tu propia cuenta de administrador.';
    END IF;

    SELECT tenant_id, email INTO target_tenant, target_email
    FROM public.profiles
    WHERE id = target_user_id;

    IF target_email IS NULL THEN
        SELECT email INTO target_email
        FROM auth.users
        WHERE id = target_user_id;
    END IF;

    IF target_tenant IS NOT NULL AND caller_tenant IS NOT NULL AND target_tenant <> caller_tenant THEN
        RAISE EXCEPTION 'Acceso denegado: el usuario pertenece a otro workspace.';
    END IF;

    IF target_email = 'workspace_admin@buropanama.com' THEN
        RAISE EXCEPTION 'No se puede eliminar al Administrador Principal del Workspace.';
    END IF;

    DELETE FROM public.profiles WHERE id = target_user_id;
    GET DIAGNOSTICS deleted_profiles = ROW_COUNT;

    DELETE FROM auth.users WHERE id = target_user_id;
    GET DIAGNOSTICS deleted_auth = ROW_COUNT;

    IF deleted_profiles = 0 AND deleted_auth = 0 THEN
        RAISE EXCEPTION 'No se encontró el usuario en Supabase.';
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth;

REVOKE ALL ON FUNCTION public.admin_delete_user(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(UUID) TO authenticated;

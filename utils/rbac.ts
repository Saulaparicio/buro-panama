export type SystemRoleKey = 'superadmin' | 'admin' | 'community_manager' | 'reception' | 'finance';

export type ModuleKey =
  | 'dashboard'
  | 'members'
  | 'reservations'
  | 'spaces'
  | 'plans'
  | 'events'
  | 'inventory'
  | 'reports'
  | 'quotes'
  | 'settings';

export interface ModulePermission {
  read: boolean;
  write: boolean;
  delete: boolean;
}

export interface RoleDefinition {
  id: SystemRoleKey;
  name: string;
  description: string;
  badgeColor: string;
  isSystem: boolean;
  permissions: Record<string, ModulePermission>;
}

export const VALID_SYSTEM_ROLES: SystemRoleKey[] = [
  'superadmin',
  'admin',
  'community_manager',
  'reception',
  'finance',
];

export const DEFAULT_ROLES: RoleDefinition[] = [
  {
    id: 'superadmin',
    name: 'Súper Administrador',
    description:
      'Control absoluto sin restricciones sobre finanzas, base de datos, planes, administradores y llaves SMTP del sistema.',
    badgeColor: 'bg-black text-[#FDE910]',
    isSystem: true,
    permissions: {
      dashboard: { read: true, write: true, delete: true },
      members: { read: true, write: true, delete: true },
      reservations: { read: true, write: true, delete: true },
      spaces: { read: true, write: true, delete: true },
      plans: { read: true, write: true, delete: true },
      events: { read: true, write: true, delete: true },
      inventory: { read: true, write: true, delete: true },
      reports: { read: true, write: true, delete: true },
      quotes: { read: true, write: true, delete: true },
      settings: { read: true, write: true, delete: true },
    },
  },
  {
    id: 'admin',
    name: 'Administrador',
    description:
      'Operación completa sobre socios, reservas, espacios, planes, eventos, inventario, reportes y cotizaciones. Configuración Global en solo lectura (sin gestionar Súper Admins ni SMTP).',
    badgeColor: 'bg-indigo-100 text-indigo-800',
    isSystem: false,
    permissions: {
      dashboard: { read: true, write: true, delete: true },
      members: { read: true, write: true, delete: true },
      reservations: { read: true, write: true, delete: true },
      spaces: { read: true, write: true, delete: true },
      plans: { read: true, write: true, delete: true },
      events: { read: true, write: true, delete: true },
      inventory: { read: true, write: true, delete: true },
      reports: { read: true, write: true, delete: true },
      quotes: { read: true, write: true, delete: true },
      settings: { read: true, write: false, delete: false },
    },
  },
  {
    id: 'community_manager',
    name: 'Community Manager',
    description:
      'Gestión integral de miembros, eventos, agenda de reservas, cotizaciones y abastecimiento de sede.',
    badgeColor: 'bg-amber-100 text-amber-800',
    isSystem: false,
    permissions: {
      dashboard: { read: true, write: false, delete: false },
      members: { read: true, write: true, delete: false },
      reservations: { read: true, write: true, delete: true },
      spaces: { read: true, write: true, delete: false },
      plans: { read: true, write: false, delete: false },
      events: { read: true, write: true, delete: true },
      inventory: { read: true, write: true, delete: false },
      reports: { read: true, write: false, delete: false },
      quotes: { read: true, write: true, delete: false },
      settings: { read: false, write: false, delete: false },
    },
  },
  {
    id: 'reception',
    name: 'Recepción / Front Desk',
    description:
      'Atención presencial, registro y check-in de invitados, verificación de salas y entrega de insumos.',
    badgeColor: 'bg-blue-100 text-blue-800',
    isSystem: false,
    permissions: {
      dashboard: { read: true, write: false, delete: false },
      members: { read: true, write: false, delete: false },
      reservations: { read: true, write: true, delete: false },
      spaces: { read: true, write: false, delete: false },
      plans: { read: false, write: false, delete: false },
      events: { read: true, write: false, delete: false },
      inventory: { read: true, write: true, delete: false },
      reports: { read: false, write: false, delete: false },
      quotes: { read: false, write: false, delete: false },
      settings: { read: false, write: false, delete: false },
    },
  },
  {
    id: 'finance',
    name: 'Finanzas & Contabilidad',
    description:
      'Auditoría de ingresos, emisión de cotizaciones formales, liquidación de ITBMS y control de cobros.',
    badgeColor: 'bg-emerald-100 text-emerald-800',
    isSystem: false,
    permissions: {
      dashboard: { read: true, write: false, delete: false },
      members: { read: true, write: false, delete: false },
      reservations: { read: true, write: false, delete: false },
      spaces: { read: true, write: false, delete: false },
      plans: { read: true, write: true, delete: false },
      events: { read: false, write: false, delete: false },
      inventory: { read: true, write: false, delete: false },
      reports: { read: true, write: true, delete: true },
      quotes: { read: true, write: true, delete: true },
      settings: { read: true, write: false, delete: false },
    },
  },
];

/**
 * Merge saved roles_config from tenant settings with DEFAULT_ROLES so newly introduced
 * roles (e.g. `admin`) automatically appear in existing workspaces while preserving
 * any customized permissions.
 */
export function mergeRolesWithDefaults(savedRoles?: RoleDefinition[] | null): RoleDefinition[] {
  if (!Array.isArray(savedRoles) || savedRoles.length === 0) {
    return DEFAULT_ROLES;
  }

  const savedById = new Map<string, RoleDefinition>();
  for (const r of savedRoles) {
    if (r && r.id) savedById.set(r.id, r);
  }

  const merged: RoleDefinition[] = DEFAULT_ROLES.map((def) => {
    const existing = savedById.get(def.id);
    if (!existing) return def;
    return {
      ...def,
      ...existing,
      permissions: {
        ...def.permissions,
        ...(existing.permissions || {}),
      },
    };
  });

  // Keep any custom extra roles that are not in DEFAULT_ROLES
  for (const r of savedRoles) {
    if (r && r.id && !DEFAULT_ROLES.some((d) => d.id === r.id)) {
      merged.push(r);
    }
  }

  return merged;
}

export function getEffectiveAdminRole(profile: any): SystemRoleKey | null {
  if (!profile) return null;
  if (profile.email?.toLowerCase() === 'workspace_admin@buropanama.com') {
    return 'superadmin';
  }
  const explicit = profile.settings?.admin_role as SystemRoleKey | undefined;
  if (explicit && VALID_SYSTEM_ROLES.includes(explicit)) {
    return explicit;
  }
  if (profile.role === 'admin') return 'superadmin';
  if (profile.role === 'staff') return 'reception';
  return null;
}

export function isSuperAdmin(profile: any): boolean {
  return getEffectiveAdminRole(profile) === 'superadmin';
}

export function canAccessModule(
  profile: any,
  moduleKey: ModuleKey,
  action: keyof ModulePermission = 'read',
  customRoles?: RoleDefinition[] | null
): boolean {
  const roleKey = getEffectiveAdminRole(profile);
  if (!roleKey) return false;
  if (roleKey === 'superadmin') return true;

  const roles = mergeRolesWithDefaults(customRoles);
  const def = roles.find((r) => r.id === roleKey);
  if (!def) return false;
  return Boolean(def.permissions?.[moduleKey]?.[action]);
}

import { ROLES, type RoleName } from "./roles";
import type { FeatureFlag } from "./features";

export type MenuItemId =
  | "dashboard"
  | "patients"
  | "specialists"
  | "appointments"
  | "availability"
  | "settings";

export type MenuItem = {
  id: MenuItemId;
  label: string;
  icon: string;
  /** Roles que ven el menú. Vacío = todos los usuarios autenticados. */
  roles: RoleName[];
  /** Si se define, el menú solo aparece con el flag habilitado. */
  feature?: FeatureFlag;
};

const CLINIC_MANAGERS: RoleName[] = [ROLES.TENANT_ADMIN, ROLES.TENANT_ASSISTANT];

export const MENU_ITEMS: MenuItem[] = [
  { id: "dashboard", label: "Dashboard", icon: "D", roles: [ROLES.TENANT_ADMIN] },
  {
    id: "patients",
    label: "Pacientes",
    icon: "P",
    roles: [...CLINIC_MANAGERS, ROLES.SPECIALIST],
  },
  { id: "specialists", label: "Especialistas", icon: "E", roles: CLINIC_MANAGERS },
  {
    id: "appointments",
    label: "Citas",
    icon: "C",
    roles: [...CLINIC_MANAGERS, ROLES.SPECIALIST],
    feature: "scheduling",
  },
  {
    id: "availability",
    label: "Mi disponibilidad",
    icon: "D",
    roles: [ROLES.SPECIALIST],
    feature: "scheduling",
  },
  { id: "settings", label: "Configuración", icon: "⚙", roles: CLINIC_MANAGERS },
];

export const PERMISSIONS = {
  "clinical.read": [ROLES.TENANT_ADMIN, ROLES.SPECIALIST],
  "clinical.write": [ROLES.SPECIALIST],
  "patients.create": CLINIC_MANAGERS,
  "patients.changeStatus": CLINIC_MANAGERS,
  "patients.edit": [...CLINIC_MANAGERS, ROLES.SPECIALIST],
  "patients.deactivate": CLINIC_MANAGERS,
  "patients.assignSpecialist": CLINIC_MANAGERS,
  "settings.users": CLINIC_MANAGERS,
  // Crear, promover, degradar, editar o dar de baja administradores de clínica.
  // El backend aplica la misma regla; esto solo evita mostrar acciones que fallarían.
  "users.manageAdmins": [ROLES.TENANT_ADMIN],
  "settings.plans": CLINIC_MANAGERS,
  "specialists.access": CLINIC_MANAGERS,
  "locations.manage": [ROLES.TENANT_ADMIN, ROLES.TENANT_ASSISTANT],
  "availability.manage": CLINIC_MANAGERS,
  "availability.view": [...CLINIC_MANAGERS, ROLES.SPECIALIST],
  "settings.changePassword": [...CLINIC_MANAGERS, ROLES.SPECIALIST],
} satisfies Record<string, RoleName[]>;

export type Permission = keyof typeof PERMISSIONS;

export function hasAnyRole(roleNames: string[], allowed: RoleName[]) {
  return allowed.length === 0 || allowed.some((r) => roleNames.includes(r));
}

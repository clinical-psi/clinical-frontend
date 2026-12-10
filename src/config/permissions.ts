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

const CLINIC_MANAGERS: RoleName[] = [ROLES.ADMIN, ROLES.TENANT_ADMIN, ROLES.TENANT_ASSISTANT];
const STAFF: RoleName[] = [...CLINIC_MANAGERS, ROLES.USER];

export const MENU_ITEMS: MenuItem[] = [
  { id: "dashboard", label: "Dashboard", icon: "D", roles: [ROLES.ADMIN, ROLES.TENANT_ADMIN] },
  {
    id: "patients",
    label: "Pacientes",
    icon: "P",
    roles: [...STAFF, ROLES.SPECIALIST],
  },
  { id: "specialists", label: "Especialistas", icon: "E", roles: STAFF },
  {
    id: "appointments",
    label: "Citas",
    icon: "C",
    roles: [...STAFF, ROLES.SPECIALIST],
    feature: "scheduling",
  },
  {
    id: "availability",
    label: "Mi disponibilidad",
    icon: "D",
    roles: [ROLES.SPECIALIST],
    feature: "scheduling",
  },
  { id: "settings", label: "Configuración", icon: "⚙", roles: STAFF },
];

export const PERMISSIONS = {
  "clinical.read": [ROLES.TENANT_ADMIN, ROLES.SPECIALIST],
  "clinical.write": [ROLES.SPECIALIST],
  "patients.create": CLINIC_MANAGERS,
  "patients.changeStatus": CLINIC_MANAGERS,
  "patients.edit": [...STAFF, ROLES.SPECIALIST],
  "patients.deactivate": STAFF,
  "patients.assignSpecialist": STAFF,
  "settings.users": CLINIC_MANAGERS,
  "settings.plans": CLINIC_MANAGERS,
  "specialists.access": CLINIC_MANAGERS,
  "locations.manage": [ROLES.TENANT_ADMIN, ROLES.TENANT_ASSISTANT],
  "availability.manage": CLINIC_MANAGERS,
  "availability.view": [...CLINIC_MANAGERS, ROLES.SPECIALIST],
  "settings.changePassword": [...STAFF, ROLES.SPECIALIST],
} satisfies Record<string, RoleName[]>;

export type Permission = keyof typeof PERMISSIONS;

export function hasAnyRole(roleNames: string[], allowed: RoleName[]) {
  return allowed.length === 0 || allowed.some((r) => roleNames.includes(r));
}

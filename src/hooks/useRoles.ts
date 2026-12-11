import { useMemo } from "react";
import { useAuth } from "./useAuth";
import { ROLES, getPrimaryRole } from "../config/roles";
import {
  MENU_ITEMS,
  PERMISSIONS,
  hasAnyRole,
  type Permission,
} from "../config/permissions";
import { isFeatureEnabled } from "../config/features";

export function useRoles() {
  const { user } = useAuth();

  return useMemo(() => {
    // Una sesión sin roles no recibe ningún permiso ni menú.
    const roleNames = user?.roles?.map((role) => role.roleName) ?? [];
    const primaryRole = getPrimaryRole(roleNames);
    const can = (permission: Permission) =>
      hasAnyRole(roleNames, PERMISSIONS[permission]);
    const menuItems = MENU_ITEMS.filter(
      (item) =>
        hasAnyRole(roleNames, item.roles) &&
        (!item.feature || isFeatureEnabled(item.feature)),
    );

    return {
      roleNames,
      primaryRole,
      // Operational management, not access to clinical records or dashboard.
      isAdmin:
        primaryRole === ROLES.TENANT_ADMIN || primaryRole === ROLES.TENANT_ASSISTANT,
      isSpecialist: primaryRole === ROLES.SPECIALIST,
      can,
      menuItems,
    };
  }, [user]);
}

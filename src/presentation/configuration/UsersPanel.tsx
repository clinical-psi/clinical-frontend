import { useCallback, useEffect, useState } from "react";
import { EMAIL_REGEX, ROLES_CONFIG } from "../../util/constants";
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Group,
  Loader,
  Modal,
  Pagination,
  Stack,
  Switch,
  Table,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { IconEdit, IconUserOff } from "@tabler/icons-react";
import { userService } from "../../services/userService";
import type { CreateUser } from "../../types/create-user";
import type { GetUser } from "../../types/get-user";
import {
  useConfirm,
  useToast,
} from "../../components/feedback/feedbackContext";
import { ModalActions } from "../../components/feedback/ModalActions";
import { useRoles } from "../../hooks/useRoles";
import { useAuth } from "../../hooks/useAuth";

const PAGE_SIZE = 10;
const TENANT_ADMIN_ROLE = "TENANT_ADMIN";
const TENANT_ASSISTANT_ROLE = "TENANT_ASSISTANT";
const SPECIALIST_ROLE = "SPECIALIST";
const CLINIC_ROLES = [TENANT_ADMIN_ROLE, TENANT_ASSISTANT_ROLE];
// Roles que esta pantalla conoce. Especialista solo se conserva: se gestiona desde Especialistas.
const MANAGEABLE_ROLES = [...CLINIC_ROLES, SPECIALIST_ROLE];

/**
 * Modelo de roles: un rol base (Especialista o Asistente) más roles de clínica adicionales.
 * El interruptor de Asistente solo aparece cuando no es el rol base: especialistas y
 * administradores sin rol base (p. ej. quien registró la clínica).
 */
function assistantIsOptional(originalRoles: string[]) {
  return (
    originalRoles.includes(SPECIALIST_ROLE) ||
    !originalRoles.includes(TENANT_ASSISTANT_ROLE)
  );
}

// Especialistas no se pueden editar por este medio
function canEditProperties(roles: string[]) {
  return !roles.includes("SPECIALIST");
}

function isTenantAdmin(user: GetUser) {
  return user.roles?.some((role) => role.roleName === TENANT_ADMIN_ROLE) ?? false;
}

const ADMIN_ONLY_HINT = "Solo un administrador de clínica puede modificar a otro administrador";

function RoleBadges({ roles }: { roles?: { roleName: string }[] }) {
  if (!roles || roles.length === 0) {
    return (
      <Text size="sm" c="dimmed">
        Sin roles
      </Text>
    );
  }
  return (
    <Group gap={4}>
      {roles.map((role) => {
        const option = ROLES_CONFIG.find((o) => o.value === role.roleName);
        return (
          <Badge
            key={role.roleName}
            variant="light"
            size="sm"
            color={option?.color ?? "gray"}
          >
            {option?.label ?? role.roleName}
          </Badge>
        );
      })}
    </Group>
  );
}

export function UsersPanel() {
  const [users, setUsers] = useState<GetUser[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [editing, setEditing] = useState<GetUser | null | undefined>(undefined);
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "" });
  const [originalRoles, setOriginalRoles] = useState<string[]>([]);
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [detailRefresh, setDetailRefresh] = useState(0);
  const [formError, setFormError] = useState("");
  const toast = useToast();
  const confirm = useConfirm();
  const { can } = useRoles();
  const { user: sessionUser } = useAuth();
  // Solo un administrador de clínica cambia roles o toca a otro administrador
  // (regla aplicada también en el backend).
  const canManageAdmins = can("users.manageAdmins");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await userService.getAll(query, page - 1, PAGE_SIZE);
      setUsers(data.content);
      setTotalPages(data.totalPages);
      setTotal(data.totalElements);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Error al cargar usuarios",
      );
    } finally {
      setLoading(false);
    }
  }, [query, page]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  useEffect(() => {
    if (!editing) return;
    let live = true;
    userService
      .getById(editing.userId)
      .then((detail) => {
        if (!live) return;
        const roles = (detail.roles ?? []).map((role) => role.roleName);
        setOriginalRoles(roles);
        setSelectedRoles(roles);
        setDetailError("");
      })
      .catch((err: Error) => {
        if (live) setDetailError(err.message);
      })
      .finally(() => {
        if (live) setDetailLoading(false);
      });
    return () => {
      live = false;
    };
  }, [editing, detailRefresh]);

  async function buildRequest(
    user: GetUser,
    values: { firstName: string; lastName: string; email: string },
    isActive: boolean,
    rolesOverride?: string[],
  ): Promise<CreateUser> {
    let names = rolesOverride;
    if (!names) {
      const detail = await userService.getById(user.userId);
      names = (detail.roles ?? []).map((role) => role.roleName);
    }
    return {
      ...values,
      isActive,
      roles: names.map((roleName) => ({ roleName })),
    };
  }

  function openEdit(user: GetUser) {
    setEditing(user);
    setForm({
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
    });
    const listedRoles = (user.roles ?? []).map((role) => role.roleName);
    setOriginalRoles(listedRoles);
    setSelectedRoles(listedRoles);
    setDetailLoading(true);
    setDetailError("");
    setFormError("");
  }

  function openCreate() {
    setEditing(null);
    setForm({ firstName: "", lastName: "", email: "" });
    setOriginalRoles([]);
    setSelectedRoles(["TENANT_ASSISTANT"]);
    setDetailLoading(false);
    setDetailError("");
    setFormError("");
  }

  function toggleRole(roleName: string, enabled: boolean) {
    setSelectedRoles((roles) =>
      enabled
        ? [...roles.filter((role) => role !== roleName), roleName]
        : roles.filter((role) => role !== roleName),
    );
  }

  const specialistEditable = canEditProperties(originalRoles);
  const isSpecialistTarget = originalRoles.includes(SPECIALIST_ROLE);
  const isSelf =
    !!editing && sessionUser != null && String(sessionUser.userId) === String(editing.userId);
  const rolesEditable =
    canManageAdmins &&
    !isSelf &&
    (editing === null || originalRoles.every((role) => MANAGEABLE_ROLES.includes(role)));
  const showAssistantSwitch = editing !== null && assistantIsOptional(originalRoles);
  const selectedClinicRoles = selectedRoles.filter((role) => CLINIC_ROLES.includes(role));
  // Quien no es especialista debe conservar al menos un rol de clínica.
  const isLastClinicRole = (roleName: string) =>
    !isSpecialistTarget &&
    selectedClinicRoles.length === 1 &&
    selectedClinicRoles[0] === roleName;
  const rolesLockedReason = isSelf
    ? "No puedes modificar tus propios roles."
    : !canManageAdmins
      ? editing === null
        ? "El usuario se creará como Asistente de clínica."
        : "Solo un administrador de clínica puede cambiar roles."
      : "Los roles de este usuario no se pueden modificar.";

  function roleSwitch(roleName: string, label: string, description: string) {
    const checked = selectedRoles.includes(roleName);
    return (
      <Switch
        label={label}
        description={description}
        checked={checked}
        disabled={checked && isLastClinicRole(roleName)}
        onChange={(event) => toggleRole(roleName, event.currentTarget.checked)}
      />
    );
  }

  async function handleSave() {
    if (editing === undefined || saving || detailLoading || detailError) return;
    if (
      !form.firstName.trim() ||
      !form.lastName.trim() ||
      !EMAIL_REGEX.test(form.email.trim())
    ) {
      setFormError("Nombre, apellido y un email válido son requeridos");
      return;
    }
    if (selectedRoles.length === 0) {
      setFormError("Selecciona al menos un rol");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const values = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
      };
      if (editing) {
        const request = await buildRequest(
          editing,
          values,
          true,
          selectedRoles,
        );
        await userService.update(editing.userId, request);
      } else {
        if (!selectedRoles.every((role) => CLINIC_ROLES.includes(role))) {
          setFormError(
            "Selecciona Administrador de clínica o Asistente de clínica.",
          );
          return;
        }
        await userService.create({
          ...values,
          isActive: true,
          roles: selectedRoles.map((roleName) => ({ roleName })),
        });
      }
      setEditing(undefined);
      toast.success(
        editing
          ? "Usuario actualizado satisfactoriamente"
          : "Usuario creado satisfactoriamente. Recibirá sus credenciales temporales por correo.",
      );
      await load();
    } catch (requestError) {
      setFormError(
        requestError instanceof Error
          ? requestError.message
          : "No se pudo guardar el usuario",
      );
    } finally {
      setSaving(false);
    }
  }

  function handleDeactivate(user: GetUser) {
    setError("");
    void confirm({
      title: "Dar de baja",
      message: `Se eliminará la cuenta de ${user.firstName} ${user.lastName} en esta clínica. El historial se conservará.`,
      confirmLabel: "Dar de baja",
      destructive: true,
      onConfirm: async () => {
        const request = await buildRequest(
          user,
          {
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
          },
          false,
        );
        await userService.update(user.userId, request);
        toast.success("Usuario dado de baja satisfactoriamente");
        await load();
      },
    });
  }

  return (
    <Stack gap="md">
      <Group justify="space-between" mb="lg">
        <div>
          <Title order={3}>Usuarios</Title>
          <Text c="dimmed" size="sm">
            Total: {total} usuarios
          </Text>
        </div>
        <Button onClick={openCreate}>Nuevo usuario</Button>
      </Group>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setQuery(search.trim());
        }}
      >
        <Group>
          <TextInput
            type="search"
            name="search_query_users"
            autoComplete="off"
            aria-label="Buscar usuarios"
            placeholder="Buscar por nombres, apellidos o email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1 }}
          />
          <Button type="submit" variant="default">
            Buscar
          </Button>
        </Group>
      </form>

      {error && (
        <Alert color="red" title="Error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Group justify="center" mt="xl">
          <Loader />
        </Group>
      ) : users.length === 0 ? (
        <Alert title="Sin usuarios">No se encontraron usuarios.</Alert>
      ) : (
        <Table.ScrollContainer minWidth={650}>
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Nombre</Table.Th>
                <Table.Th>Apellido</Table.Th>
                <Table.Th>Email</Table.Th>
                <Table.Th>Roles</Table.Th>
                <Table.Th w={120}>Acciones</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {users.map((user) => (
                <Table.Tr key={user.userId}>
                  <Table.Td>{user.firstName}</Table.Td>
                  <Table.Td>{user.lastName}</Table.Td>
                  <Table.Td>{user.email}</Table.Td>
                  <Table.Td>
                    <RoleBadges roles={user.roles} />
                  </Table.Td>
                  <Table.Td>
                    {!canManageAdmins && isTenantAdmin(user) ? (
                      <Text size="xs" c="dimmed" title={ADMIN_ONLY_HINT}>
                        Solo administradores
                      </Text>
                    ) : (
                      <Group gap="xs" wrap="nowrap">
                        <ActionIcon
                          size="sm"
                          variant="default"
                          title="Editar usuario"
                          aria-label="Editar usuario"
                          onClick={() => openEdit(user)}
                        >
                          <IconEdit size={16} />
                        </ActionIcon>
                        <ActionIcon
                          size="sm"
                          variant="default"
                          color="red"
                          title={user.roles?.some((role) => role.roleName === "SPECIALIST")
                            ? "Revoca el acceso desde Especialistas" : "Dar de baja"}
                          aria-label="Dar de baja"
                          disabled={user.roles?.some((role) => role.roleName === "SPECIALIST")}
                          onClick={() => handleDeactivate(user)}
                        >
                          <IconUserOff size={16} />
                        </ActionIcon>
                      </Group>
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}

      {totalPages > 1 && (
        <Group justify="center">
          <Pagination value={page} onChange={setPage} total={totalPages} />
        </Group>
      )}

      <Modal
        opened={editing !== undefined}
        onClose={() => {
          if (!saving) setEditing(undefined);
        }}
        title={editing ? "Editar usuario" : "Nuevo usuario"}
        closeOnClickOutside={!saving}
        closeOnEscape={!saving}
        withCloseButton={!saving}
      >
        {detailLoading && <Loader size="sm" />}
        {detailError && (
          <Alert color="red" title="No se pudieron cargar los roles">
            {detailError}
            <Button
              variant="subtle"
              onClick={() => {
                setDetailLoading(true);
                setDetailRefresh((value) => value + 1);
              }}
            >
              Reintentar
            </Button>
          </Alert>
        )}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleSave();
          }}
        >
          <fieldset
            disabled={saving || detailLoading || !!detailError}
            style={{ border: 0, padding: 0, margin: 0 }}
          >
            <Stack gap="md">
              {formError && (
                <Alert color="red" title="Error">
                  {formError}
                </Alert>
              )}
              <TextInput
                label="Nombre"
                required
                maxLength={255}
                disabled={!specialistEditable}
                value={form.firstName}
                onChange={(e) =>
                  setForm({ ...form, firstName: e.target.value })
                }
              />
              <TextInput
                label="Apellido"
                required
                maxLength={255}
                disabled={!specialistEditable}
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
              />
              <TextInput
                label="Email"
                type="email"
                required
                maxLength={255}
                disabled={!specialistEditable}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              <Stack gap={6}>
                <Text size="sm" fw={500}>
                  Roles
                </Text>
                <RoleBadges
                  roles={selectedRoles.map((roleName) => ({ roleName }))}
                />
                {rolesEditable ? (
                  <Stack gap="xs">
                    {showAssistantSwitch &&
                      roleSwitch(
                        TENANT_ASSISTANT_ROLE,
                        "Asistente de clínica",
                        "Gestiona pacientes, citas y especialistas de la clínica.",
                      )}
                    {roleSwitch(
                      TENANT_ADMIN_ROLE,
                      "Admin. de clínica",
                      "Permite gestionar usuarios, roles y configuración de la clínica.",
                    )}
                  </Stack>
                ) : (
                  <Text size="xs" c="dimmed">
                    {rolesLockedReason}
                  </Text>
                )}
              </Stack>
              {editing === null && (
                <Text size="sm" c="dimmed">
                  Se enviará una contraseña temporal al correo del usuario.
                  Deberá cambiarla al ingresar.
                </Text>
              )}
              <ModalActions
                onCancel={() => setEditing(undefined)}
                submitLabel="Guardar"
                loading={saving}
              />
            </Stack>
          </fieldset>
        </form>
      </Modal>
    </Stack>
  );
}

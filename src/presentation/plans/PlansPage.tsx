import { useEffect, useState, type FormEvent } from "react";
import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Group,
  Loader,
  Modal,
  NumberInput,
  Pagination,
  Select,
  Stack,
  Switch,
  Table,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { IconEdit } from "@tabler/icons-react";
import { ModalActions } from "../../components/feedback/ModalActions";
import {
  errorMessage,
  useToast,
} from "../../components/feedback/feedbackContext";
import {
  plansApi,
  type CurrencyCode,
  type Plan,
} from "../../data/http/plansApi";
import { useRoles } from "../../hooks/useRoles";
import {
  clinicServicesApi,
  type ClinicService,
} from "../../data/http/clinicServicesApi";

const PAGE_SIZE = 10;

export function PlansPage() {
  const { isAdmin } = useRoles();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [services, setServices] = useState<ClinicService[]>([]);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [servicesError, setServicesError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [editing, setEditing] = useState<Plan | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [sessions, setSessions] = useState<number | string>(1);
  const [amount, setAmount] = useState<number | string>("");
  const [currency, setCurrency] = useState<CurrencyCode>("PEN");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const toast = useToast();

  useEffect(() => {
    if (!isAdmin) return;
    let live = true;
    clinicServicesApi
      .list()
      .then((items) => {
        if (live) {
          setServices(items);
          setServicesError("");
        }
      })
      .catch((err: unknown) => {
        if (live)
          setServicesError(
            errorMessage(err, "No se pudieron cargar los servicios."),
          );
      });
    plansApi
      .list()
      .then((items) => {
        if (live) {
          setPlans(items);
          setError("");
          if (items.length === 0)
            toast.info(
              "No hay planes registrados. Crea un plan para comenzar.",
            );
        }
      })
      .catch((err: unknown) => {
        if (live) setError(errorMessage(err, "No se pudo cargar el catálogo."));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [isAdmin, refresh, toast]);

  const filteredPlans = plans.filter(
    (plan) =>
      plan.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()) &&
      (status === null || plan.active === (status === "active")),
  );
  const pages = Math.ceil(filteredPlans.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(1, pages));
  const visiblePlans = filteredPlans.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  function searchPlans(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextQuery = search.trim();
    setQuery(nextQuery);
    setPage(1);
    if (
      !plans.some(
        (plan) =>
          plan.name
            .toLocaleLowerCase()
            .includes(nextQuery.toLocaleLowerCase()) &&
          (status === null || plan.active === (status === "active")),
      )
    ) {
      toast.info("No hay planes que coincidan con tu búsqueda.");
    }
  }

  function openForm(plan: Plan | null) {
    setEditing(plan);
    setName(plan?.name ?? "");
    setSessions(plan?.sessionCount ?? 1);
    setAmount(plan?.amount ?? "");
    setCurrency(plan?.currencyCode ?? "PEN");
    setActive(plan?.active ?? true);
    setServiceId(plan?.serviceId == null ? null : String(plan.serviceId));
    setFormError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || editing === undefined) return;
    const count = Number(sessions);
    const amountText = String(amount);
    if (
      !serviceId ||
      !services.some(
        (service) =>
          String(service.id) === serviceId &&
          (service.active || String(editing?.serviceId) === serviceId),
      ) ||
      servicesError ||
      !name.trim() ||
      !Number.isSafeInteger(count) ||
      count < 1 ||
      !/^\d+(?:\.\d{1,2})?$/.test(amountText)
    ) {
      setFormError(
        "Selecciona un servicio activo e ingresa nombre, sesiones y monto válido.",
      );
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const input = {
        name: name.trim(),
        sessionCount: count,
        amount: amountText,
        currencyCode: currency,
        active,
        serviceId,
      };
      if (editing) await plansApi.update(editing.id, input);
      else await plansApi.create(input);
      toast.success(
        editing
          ? "Plan actualizado satisfactoriamente"
          : "Plan creado satisfactoriamente",
      );
      setEditing(undefined);
      setLoading(true);
      setRefresh((value) => value + 1);
    } catch (err) {
      setFormError(errorMessage(err, "No se pudo guardar el plan."));
    } finally {
      setSaving(false);
    }
  }

  if (!isAdmin) return null;
  return (
    <Box>
      <Group justify="space-between" mb="lg">
        <div>
          <Title order={3}>Planes y paquetes</Title>
          <Text c="dimmed" size="sm">
            Total: {plans.length} planes
          </Text>
        </div>
        <Button onClick={() => openForm(null)}>Nuevo plan</Button>
      </Group>
      {error && (
        <Alert color="red" title="Error" mb="md">
          {error}{" "}
          <Button
            size="xs"
            variant="subtle"
            onClick={() => {
              setLoading(true);
              setRefresh((v) => v + 1);
            }}
          >
            Reintentar
          </Button>
        </Alert>
      )}
      {servicesError && (
        <Alert color="red" mb="md">
          {servicesError}{" "}
          <Button
            variant="subtle"
            onClick={() => setRefresh((value) => value + 1)}
          >
            Reintentar
          </Button>
        </Alert>
      )}
      <Stack gap="md">
        <form onSubmit={searchPlans}>
          <Group align="flex-end">
            <TextInput
              type="search"
              aria-label="Buscar planes"
              placeholder="Buscar por nombre"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
              style={{ flex: 1 }}
            />
            <Select
              aria-label="Estado del plan"
              placeholder="Todos los estados"
              clearable
              data={[
                { value: "active", label: "Activo" },
                { value: "inactive", label: "Inactivo" },
              ]}
              value={status}
              onChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
            />
            <Button type="submit" variant="default">
              Buscar
            </Button>
          </Group>
        </form>
        {loading ? (
          <Group justify="center" mt="xl">
            <Loader />
          </Group>
        ) : (
          !error &&
          (filteredPlans.length === 0 ? (
            <Alert title="Sin resultados">
              {query || status
                ? "No hay planes que coincidan con tu búsqueda."
                : "No hay planes registrados. Haz clic en 'Nuevo plan' para crear uno."}
            </Alert>
          ) : (
            <>
              <Table.ScrollContainer minWidth={600}>
                <Table striped highlightOnHover verticalSpacing="sm">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Nombre</Table.Th>
                      <Table.Th>Sesiones</Table.Th>
                      <Table.Th>Monto</Table.Th>
                      <Table.Th>Estado</Table.Th>
                      <Table.Th>Acciones</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {visiblePlans.map((plan) => (
                      <Table.Tr key={plan.id}>
                        <Table.Td>
                          <strong>{plan.name}</strong>
                          <Text size="xs" c="dimmed">
                            {plan.serviceName ?? "Sin servicio asociado"}
                          </Text>
                        </Table.Td>
                        <Table.Td>{plan.sessionCount}</Table.Td>
                        <Table.Td>
                          {plan.currencyCode} {Number(plan.amount).toFixed(2)}
                        </Table.Td>
                        <Table.Td>
                          <Badge
                            variant="light"
                            size="sm"
                            color={plan.active ? "green" : "gray"}
                          >
                            {plan.active ? "Activo" : "Inactivo"}
                          </Badge>
                        </Table.Td>
                        <Table.Td>
                          <ActionIcon
                            variant="default"
                            size="sm"
                            title="Editar plan"
                            aria-label={`Editar plan ${plan.name}`}
                            onClick={() => openForm(plan)}
                          >
                            <IconEdit size={16} />
                          </ActionIcon>
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
              {pages > 1 && (
                <Group justify="center" mt="md">
                  <Pagination
                    value={currentPage}
                    total={pages}
                    onChange={setPage}
                  />
                </Group>
              )}
            </>
          ))
        )}
      </Stack>
      <Modal
        opened={editing !== undefined}
        onClose={() => {
          if (!saving) setEditing(undefined);
        }}
        title={editing ? "Editar plan" : "Nuevo plan"}
        closeOnClickOutside={!saving}
        closeOnEscape={!saving}
        withCloseButton={!saving}
      >
        <form onSubmit={save}>
          <fieldset
            disabled={saving}
            style={{ border: 0, padding: 0, margin: 0 }}
          >
            <Stack>
              {formError && <Alert color="red">{formError}</Alert>}
              <Select
                label="Servicio del plan"
                placeholder="Selecciona el servicio"
                required
                searchable
                allowDeselect={false}
                data={services
                  .filter(
                    (service) =>
                      service.active ||
                      String(service.id) === String(editing?.serviceId),
                  )
                  .map((service) => ({
                    value: String(service.id),
                    label: `${service.name}${service.active ? "" : " (inactivo)"}`,
                  }))}
                value={serviceId}
                onChange={setServiceId}
              />
              <Text size="sm" c="dimmed">
                La asociación se conserva en los paquetes adquiridos. Cambiarla
                afecta solo nuevas asignaciones.
              </Text>
              <TextInput
                label="Nombre"
                required
                value={name}
                onChange={(e) => setName(e.currentTarget.value)}
              />
              <NumberInput
                label="Cantidad de sesiones"
                required
                min={1}
                allowDecimal={false}
                value={sessions}
                onChange={setSessions}
              />
              <NumberInput
                label="Monto"
                required
                min={0}
                decimalScale={2}
                value={amount}
                onChange={setAmount}
              />
              <Select
                label="Moneda"
                required
                data={["PEN", "USD", "EUR"]}
                value={currency}
                onChange={(value) =>
                  setCurrency((value ?? "PEN") as CurrencyCode)
                }
              />
              <Switch
                label="Activo"
                checked={active}
                onChange={(e) => setActive(e.currentTarget.checked)}
              />
              <ModalActions
                onCancel={() => setEditing(undefined)}
                submitLabel="Guardar"
                loading={saving}
              />
            </Stack>
          </fieldset>
        </form>
      </Modal>
    </Box>
  );
}

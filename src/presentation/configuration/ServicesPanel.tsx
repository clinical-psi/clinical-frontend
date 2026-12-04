import { useEffect, useState, type FormEvent } from "react";
import {
  ActionIcon,
  Alert,
  Badge,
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
  clinicServicesApi,
  type ClinicService,
} from "../../data/http/clinicServicesApi";
import type { CurrencyCode } from "../../data/http/plansApi";

const PAGE_SIZE = 10;

export function ServicesPanel() {
  const [services, setServices] = useState<ClinicService[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [editing, setEditing] = useState<ClinicService | null | undefined>();
  const [name, setName] = useState("");
  const [virtualEnabled, setVirtualEnabled] = useState(true);
  const [inpersonEnabled, setInpersonEnabled] = useState(true);
  const [virtualAmount, setVirtualAmount] = useState<string | number>("");
  const [inpersonAmount, setInpersonAmount] = useState<string | number>("");
  const [currency, setCurrency] = useState<CurrencyCode>("PEN");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const toast = useToast();

  useEffect(() => {
    let live = true;
    clinicServicesApi
      .list()
      .then((items) => {
        if (live) {
          setServices(items);
          setLoadError("");
        }
      })
      .catch((err: unknown) => {
        if (live)
          setLoadError(
            errorMessage(err, "No se pudieron cargar los servicios."),
          );
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [refresh]);

  function openForm(service: ClinicService | null) {
    setEditing(service);
    setName(service?.name ?? "");
    setVirtualEnabled(service?.virtualEnabled ?? true);
    setInpersonEnabled(service?.inpersonEnabled ?? true);
    setVirtualAmount(service?.virtualAmount ?? "");
    setInpersonAmount(service?.inpersonAmount ?? "");
    setCurrency(service?.currencyCode ?? "PEN");
    setActive(service?.active ?? true);
    setFormError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || editing === undefined) return;
    const valid = (amount: string | number) =>
      amount === "" || /^\d{1,8}(?:\.\d{1,2})?$/.test(String(amount));
    if (
      !name.trim() ||
      name.trim().length > 150 ||
      (!virtualEnabled && !inpersonEnabled) ||
      (virtualEnabled && !valid(virtualAmount)) ||
      (inpersonEnabled && !valid(inpersonAmount))
    ) {
      setFormError(
        "Ingresa un nombre, habilita al menos una modalidad y utiliza precios con hasta dos decimales.",
      );
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const request = {
        name: name.trim(),
        virtualEnabled,
        inpersonEnabled,
        currencyCode: currency,
        active,
        virtualAmount:
          virtualEnabled && virtualAmount !== "" ? String(virtualAmount) : null,
        inpersonAmount:
          inpersonEnabled && inpersonAmount !== ""
            ? String(inpersonAmount)
            : null,
      };
      if (editing) await clinicServicesApi.update(editing.id, request);
      else await clinicServicesApi.create(request);
      toast.success(
        editing
          ? "Servicio actualizado satisfactoriamente"
          : "Servicio creado satisfactoriamente",
      );
      setEditing(undefined);
      setLoading(true);
      setRefresh((value) => value + 1);
    } catch (err: unknown) {
      setFormError(errorMessage(err, "No se pudo guardar el servicio."));
    } finally {
      setSaving(false);
    }
  }

  const filtered = services.filter((service) =>
    service.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  );
  const pages = Math.ceil(filtered.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(1, pages));
  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const price = (
    enabled: boolean,
    amount: number | null | undefined,
    code: string,
  ) =>
    !enabled
      ? "No ofrecida"
      : amount == null
        ? "Sin tarifa"
        : `${code} ${Number(amount).toFixed(2)}`;

  return (
    <Stack>
      <Group justify="space-between">
        <div>
          <Title order={3}>Servicios y tarifas</Title>
          <Text size="sm" c="dimmed">
            Total: {services.length} servicios
          </Text>
        </div>
        <Button onClick={() => openForm(null)}>Nuevo servicio</Button>
      </Group>
      {loadError && (
        <Alert color="red">
          {loadError}{" "}
          <Button
            variant="subtle"
            onClick={() => {
              setLoading(true);
              setRefresh((value) => value + 1);
            }}
          >
            Reintentar
          </Button>
        </Alert>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(search.trim());
          setPage(1);
        }}
      >
        <Group align="flex-end">
          <TextInput
            type="search"
            aria-label="Buscar servicios"
            placeholder="Buscar por nombre"
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
            style={{ flex: 1 }}
          />
          <Button type="submit" variant="default">
            Buscar
          </Button>
        </Group>
      </form>
      {loading ? (
        <Loader size="sm" />
      ) : (
        !loadError &&
        (visible.length === 0 ? (
          <Alert>
            {services.length === 0
              ? "No hay servicios. Crea uno para configurar las tarifas de tu clínica."
              : "No hay servicios que coincidan con la búsqueda."}
          </Alert>
        ) : (
          <>
            <Table.ScrollContainer minWidth={650}>
              <Table striped highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Servicio</Table.Th>
                    <Table.Th>Virtual</Table.Th>
                    <Table.Th>Presencial</Table.Th>
                    <Table.Th>Estado</Table.Th>
                    <Table.Th>Acciones</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {visible.map((service) => (
                    <Table.Tr key={service.id}>
                      <Table.Td>
                        <strong>{service.name}</strong>
                      </Table.Td>
                      <Table.Td>
                        {price(
                          service.virtualEnabled,
                          service.virtualAmount,
                          service.currencyCode,
                        )}
                      </Table.Td>
                      <Table.Td>
                        {price(
                          service.inpersonEnabled,
                          service.inpersonAmount,
                          service.currencyCode,
                        )}
                      </Table.Td>
                      <Table.Td>
                        <Badge
                          variant="light"
                          color={service.active ? "green" : "gray"}
                        >
                          {service.active ? "Activo" : "Inactivo"}
                        </Badge>
                      </Table.Td>
                      <Table.Td>
                        <ActionIcon
                          variant="default"
                          aria-label={`Editar servicio ${service.name}`}
                          title="Editar servicio"
                          onClick={() => openForm(service)}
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
              <Group justify="center">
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
      <Modal
        opened={editing !== undefined}
        onClose={() => {
          if (!saving) setEditing(undefined);
        }}
        title={editing ? "Editar servicio" : "Nuevo servicio"}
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
              <TextInput
                label="Nombre del servicio"
                value={name}
                maxLength={150}
                required
                onChange={(event) => setName(event.currentTarget.value)}
              />
              <Switch
                label="Ofrecer modalidad virtual"
                checked={virtualEnabled}
                onChange={(event) =>
                  setVirtualEnabled(event.currentTarget.checked)
                }
              />
              {virtualEnabled && (
                <NumberInput
                  label="Precio por sesión virtual"
                  value={virtualAmount}
                  onChange={setVirtualAmount}
                  placeholder="Sin tarifa configurada"
                  min={0}
                  max={99999999.99}
                  decimalScale={2}
                  allowNegative={false}
                />
              )}
              <Switch
                label="Ofrecer modalidad presencial"
                checked={inpersonEnabled}
                onChange={(event) =>
                  setInpersonEnabled(event.currentTarget.checked)
                }
              />
              {inpersonEnabled && (
                <NumberInput
                  label="Precio por sesión presencial"
                  value={inpersonAmount}
                  onChange={setInpersonAmount}
                  placeholder="Sin tarifa configurada"
                  min={0}
                  max={99999999.99}
                  decimalScale={2}
                  allowNegative={false}
                />
              )}
              <Select
                label="Moneda"
                data={["PEN", "USD", "EUR"]}
                value={currency}
                allowDeselect={false}
                required
                onChange={(value) => {
                  if (value === "PEN" || value === "USD" || value === "EUR")
                    setCurrency(value);
                }}
              />
              <Text size="sm" c="dimmed">
                Precio vacío significa sin tarifa; cero significa gratuito. Si
                falta tarifa, el administrador deberá ingresar el monto al
                agendar.
              </Text>
              <Switch
                label="Servicio activo"
                checked={active}
                onChange={(event) => setActive(event.currentTarget.checked)}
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
    </Stack>
  );
}

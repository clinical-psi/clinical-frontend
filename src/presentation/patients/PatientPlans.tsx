import { useEffect, useState } from "react";
import {
  Alert,
  ActionIcon,
  Badge,
  Button,
  Group,
  Loader,
  Select,
  Stack,
  Switch,
  Table,
  Text,
  Tooltip,
} from "@mantine/core";
import { IconTrash } from "@tabler/icons-react";
import {
  errorMessage,
  useConfirm,
  useToast,
} from "../../components/feedback/feedbackContext";
import {
  plansApi,
  type Plan,
  type PurchasedPlan,
} from "../../data/http/plansApi";
import { useRoles } from "../../hooks/useRoles";
import { clinicServicesApi, type ClinicService } from "../../data/http/clinicServicesApi";

export function PatientPlans({ patientId }: { patientId: string }) {
  const { isAdmin } = useRoles();
  const [purchases, setPurchases] = useState<PurchasedPlan[]>([]);
  const [catalog, setCatalog] = useState<Plan[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [catalogError, setCatalogError] = useState("");
  const [saving, setSaving] = useState(false);
  const [paid, setPaid] = useState(false);
  const [paymentSavingId, setPaymentSavingId] = useState<PurchasedPlan["id"] | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [services, setServices] = useState<ClinicService[]>([]);
  const [servicesError, setServicesError] = useState("");
  const toast = useToast();
  const confirm = useConfirm();

  useEffect(() => {
    let live = true;
    if (isAdmin) clinicServicesApi.options()
      .then((items) => { if (live) { setServices(items); setServicesError(""); } })
      .catch((err: unknown) => { if (live) setServicesError(errorMessage(err, "No se pudieron cargar los servicios.")); });
    plansApi
      .purchases(patientId)
      .then((items) => {
        if (live) {
          setPurchases(items);
          setError("");
        }
      })
      .catch((err: unknown) => {
        if (live)
          setError(
            errorMessage(err, "No se pudieron cargar los planes del paciente."),
          );
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    if (isAdmin)
      plansApi
        .list()
        .then((items) => {
          if (live) {
            setCatalog(items);
            setCatalogError("");
          }
        })
        .catch((err: unknown) => {
          if (live)
            setCatalogError(
              errorMessage(err, "No se pudo cargar el catálogo."),
            );
        });
    return () => {
      live = false;
    };
  }, [patientId, isAdmin, refresh]);

  const selectedPlan = catalog.find((item) => String(item.id) === selected && item.active && item.serviceId != null);

  function associateService(purchase: PurchasedPlan, serviceId: string) {
    if (saving || paymentSavingId !== null) return;
    const service = services.find((item) => String(item.id) === serviceId);
    if (!service) return;
    void confirm({
      title: "Asociar servicio al paquete",
      message: `¿Asociar ${purchase.name} #${purchase.packageNumber} a ${service.name}? No se cambiarán citas anteriores, precio ni sesiones. Esta asociación no podrá cambiarse.`,
      confirmLabel: "Asociar servicio",
      onConfirm: async () => {
        setPaymentSavingId(purchase.id);
        try {
          const updated = await plansApi.associateService(patientId, purchase.id, serviceId);
          setPurchases((items) => items.map((item) => item.id === updated.id ? updated : item));
          toast.success("Servicio del paquete asociado satisfactoriamente");
        } finally { setPaymentSavingId(null); }
      },
    });
  }

  async function save() {
    if (saving) return;
    if (!selectedPlan) {
      toast.error("Selecciona un plan activo.");
      return;
    }
    setSaving(true);
    try {
      await plansApi.purchase(patientId, selectedPlan.id, { paid, priorSessionNumbers: [] });
      toast.success("Plan asignado satisfactoriamente");
      setSelected(null);
      setPaid(false);
      setLoading(true);
      setRefresh((v) => v + 1);
    } catch (err) {
      toast.error(errorMessage(err, "No se pudo asignar el plan."));
    } finally {
      setSaving(false);
    }
  }

  function changePayment(purchase: PurchasedPlan) {
    if (paymentSavingId !== null || saving) return;
    const nextPaid = !purchase.paid;
    void confirm({
      title: "Actualizar pago del paquete",
      message: `¿Deseas marcar ${purchase.name} #${purchase.packageNumber} como ${nextPaid ? "pagado" : "pendiente de pago"}? Se actualizará el pago de sus citas no canceladas, incluidas las atendidas y no asistidas. Las citas canceladas conservarán su pago.`,
      confirmLabel: "Actualizar pago",
      onConfirm: async () => {
        setPaymentSavingId(purchase.id);
        try {
          const updated = await plansApi.updatePurchase(patientId, purchase.id, {
            paid: nextPaid,
            priorSessionNumbers: purchase.priorSessionNumbers,
          });
          setPurchases((items) => items.map((item) => item.id === updated.id ? updated : item));
          toast.success("Pago del paquete actualizado satisfactoriamente");
        } finally {
          setPaymentSavingId(null);
        }
      },
    });
  }

  function remove(purchase: PurchasedPlan) {
    void confirm({
      title: "Eliminar asignación",
      message: `¿Deseas eliminar la asignación del plan ${purchase.name}? Las citas canceladas conservarán su historial.`,
      confirmLabel: "Eliminar asignación",
      destructive: true,
      onConfirm: async () => {
        await plansApi.removePurchase(patientId, purchase.id);
        toast.success("Asignación eliminada satisfactoriamente");
        setLoading(true);
        setRefresh((v) => v + 1);
      },
    });
  }

  return (
    <Stack pt="md">
      {isAdmin && (
        <>
          {catalogError && <Alert color="red">{catalogError}</Alert>}
          {servicesError && <Alert color="red">{servicesError} <Button variant="subtle"
            onClick={() => setRefresh((value) => value + 1)}>Reintentar</Button></Alert>}
          <form onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <Group align="flex-end" wrap="wrap">
            <Select
              label="Asignar plan"
              placeholder="Selecciona un plan activo"
              data={catalog
                .filter((p) => p.active && p.serviceId != null)
                .map((p) => ({
                  value: String(p.id),
                  label: `${p.name} · ${p.serviceName ?? "Servicio"} · ${p.sessionCount} sesiones · ${p.currencyCode} ${Number(p.amount).toFixed(2)}`,
                }))}
              value={selected}
              onChange={setSelected}
              disabled={saving || paymentSavingId !== null || !!catalogError}
              style={{ flex: "1 1 260px" }}
            />
            <Switch label="Pago realizado" checked={paid}
              disabled={saving || paymentSavingId !== null}
              onChange={(event) => setPaid(event.currentTarget.checked)} />
            <Button
              type="submit"
              disabled={!selectedPlan || paymentSavingId !== null || !!catalogError}
              loading={saving}
            >
              Asignar plan
            </Button>
          </Group>
          </form>
        </>
      )}
      {error && (
        <Alert color="red">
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
      {catalogError && !error && (
        <Button
          variant="subtle"
          onClick={() => {
            setLoading(true);
            setRefresh((v) => v + 1);
          }}
        >
          Reintentar carga
        </Button>
      )}
      {loading ? (
        <Loader />
      ) : (
        !error &&
        (purchases.length === 0 ? (
          <Text c="dimmed">Este paciente no tiene planes asignados.</Text>
        ) : (
          <Table.ScrollContainer minWidth={900}>
            <Table striped>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Plan</Table.Th>
                  <Table.Th>Sesiones</Table.Th>
                  <Table.Th>Monto</Table.Th>
                  <Table.Th>Sesiones previas</Table.Th>
                  <Table.Th>Sesiones en citas</Table.Th>
                  <Table.Th>Pago</Table.Th>
                  <Table.Th>Estado</Table.Th>
                  {isAdmin && <Table.Th>Acciones</Table.Th>}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {purchases.map((p) => (
                  <Table.Tr key={p.id}>
                    <Table.Td>
                      {p.name} #{p.packageNumber}
                      <Text size="xs" c="dimmed">{p.serviceName ?? "Sin servicio asociado"}</Text>
                      {isAdmin && p.serviceId == null && (
                        <Select size="xs" mt="xs" placeholder="Asociar servicio" aria-label={`Servicio del paquete ${p.name} #${p.packageNumber}`}
                          data={services.map((service) => ({ value: String(service.id), label: service.name }))}
                          value={null} onChange={(value) => { if (value) associateService(p, value); }}
                          disabled={saving || paymentSavingId !== null || !!servicesError} searchable />
                      )}
                    </Table.Td>
                    <Table.Td>{p.sessionCount}</Table.Td>
                    <Table.Td>
                      {p.currencyCode} {Number(p.amount).toFixed(2)}
                    </Table.Td>
                    <Table.Td>{p.priorSessionNumbers.join(", ") || "Ninguna"}</Table.Td>
                    <Table.Td>{p.appointmentSessionNumbers.join(", ") || "Ninguna"}</Table.Td>
                    <Table.Td>
                      {isAdmin ? (
                        <Group gap="xs" wrap="nowrap">
                          <Switch checked={p.paid} label={p.paid ? "Pagado" : "Pendiente"}
                            aria-label={`Pago del paquete ${p.name} #${p.packageNumber}`}
                            disabled={saving || paymentSavingId !== null}
                            onChange={() => changePayment(p)} />
                          {paymentSavingId === p.id && <Loader size="xs" />}
                        </Group>
                      ) : <Badge variant="light" color={p.paid ? "green" : "gray"}>{p.paid ? "Pagado" : "Pendiente"}</Badge>}
                    </Table.Td>
                    <Table.Td>
                      <Badge color={p.active ? "green" : "gray"}>
                        {p.active ? "Activo" : "Inactivo"}
                      </Badge>
                    </Table.Td>
                    {isAdmin && <Table.Td>
                      <Group gap="xs" wrap="nowrap">
                      <Tooltip label={p.appointmentSessionNumbers.length
                        ? "Primero cancela las citas asociadas al plan."
                        : "Eliminar asignación"}>
                        <span style={{ display: "inline-flex" }}>
                          <ActionIcon size="sm" variant="default" color="red"
                            aria-label={`Eliminar asignación del plan ${p.name}`}
                            disabled={p.appointmentSessionNumbers.length > 0 || saving || paymentSavingId !== null}
                            onClick={() => remove(p)}>
                            <IconTrash size={16} />
                          </ActionIcon>
                        </span>
                      </Tooltip>
                      </Group>
                    </Table.Td>}
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        ))
      )}
    </Stack>
  );
}

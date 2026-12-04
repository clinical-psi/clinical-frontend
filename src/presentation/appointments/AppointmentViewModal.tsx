import { useEffect, useState } from "react";
import {
  Accordion,
  Alert,
  Anchor,
  Badge,
  Group,
  Loader,
  Modal,
  Select,
  Stack,
  Text,
  Textarea,
  Button,
  Menu,
  NumberInput,
  Switch,
} from "@mantine/core";
import { IconChevronDown } from "@tabler/icons-react";
import { ModalActions } from "../../components/feedback/ModalActions";
import { appointmentService } from "../../services/appointmentService";
import { formatAppointmentDateTime } from "../../util/utils";
import type { AppointmentViewModalProps } from "./AppointmentsPage";
import { formatLocationLabel } from "../../data/http/locationsApi";
import {
  errorMessage,
  useConfirm,
  useToast,
} from "../../components/feedback/feedbackContext";
import type {
  AppointmentStatusAction,
  AppointmentHistory,
  MeetLink,
  AppointmentTransition,
  CancellationReason,
  CancellationRequester,
  AppointmentAmounts,
  UpdateAppointmentAmounts,
} from "../../data/http/appointmentsApi";
import {
  APPOINTMENT_STATUSES,
  CANCELLATION_REASONS,
  CANCELLATION_REQUESTERS,
} from "./appointmentStatus";

export function AppointmentViewModal({
  appointment,
  onClose,
  onEdit,
  onChanged,
}: AppointmentViewModalProps) {
  const confirm = useConfirm();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentPaid, setPaymentPaid] = useState(false);
  const [paymentFee, setPaymentFee] = useState<string | number>("");
  const [paymentError, setPaymentError] = useState("");
  const [paymentAmounts, setPaymentAmounts] =
    useState<AppointmentAmounts | null>(null);
  const [amountsLoading, setAmountsLoading] = useState(false);
  const [amountsLoadError, setAmountsLoadError] = useState("");
  const [amountsRetry, setAmountsRetry] = useState(0);
  const [spaceCost, setSpaceCost] = useState<string | number>("");
  const [commissionCost, setCommissionCost] = useState<string | number>("");
  const [formAction, setFormAction] = useState<
    "CANCEL" | "COMPLETE" | "NO_SHOW" | null
  >(null);
  const [reasonCode, setReasonCode] = useState<CancellationReason | null>(null);
  const [requestedBy, setRequestedBy] = useState<CancellationRequester | null>(
    null,
  );
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState("");
  const [history, setHistory] = useState<{
    key: string;
    entries: AppointmentHistory[];
    error: string;
  }>({
    key: "",
    entries: [],
    error: "",
  });
  const [retry, setRetry] = useState(0);
  const [meetRetry, setMeetRetry] = useState(0);
  const [meetState, setMeetState] = useState<{
    key: string;
    result?: MeetLink;
    error?: string;
  }>({ key: "" });
  const meetKey = `${appointment.id}|${appointment.appointmentMode}|${appointment.status}|${meetRetry}`;
  const historyKey = `${appointment.id}|${appointment.status}|${appointment.paidIndicator}|${appointment.feeAmount}|${retry}`;
  const actions = appointment.allowedActions;
  const status = APPOINTMENT_STATUSES[appointment.status];
  const correction =
    appointment.status === "COMPLETED" || appointment.status === "NO_SHOW";
  const lastChange =
    history.key === historyKey
      ? history.entries.find(
          (entry) => !entry.financialChange && entry.toPaid === undefined,
        )
      : undefined;
  const currencySymbol: Record<string, string> = {
    USD: "$ ",
    PEN: "S/ ",
    EUR: "€ ",
  };
  const feeAmount = appointment.feeAmount;
  const formattedFee =
    feeAmount == null || feeAmount.trim() === ""
      ? "—"
      : Number.isFinite(Number(feeAmount))
        ? Number(feeAmount).toFixed(2)
        : feeAmount;
  useEffect(() => {
    if (!paymentOpen) return;
    let active = true;
    appointmentService
      .amounts(appointment.id)
      .then((result) => {
        if (!active) return;
        setPaymentAmounts(result);
        setPaymentFee(
          result.feeAmount == null ? "" : Number(result.feeAmount).toFixed(2),
        );
        setPaymentPaid(result.paidIndicator ?? false);
        setSpaceCost(
          result.costs.spaceCost == null
            ? ""
            : Number(result.costs.spaceCost).toFixed(2),
        );
        setCommissionCost(
          result.costs.commissionCost == null
            ? ""
            : Number(result.costs.commissionCost).toFixed(2),
        );
      })
      .catch((err: unknown) => {
        if (active)
          setAmountsLoadError(
            errorMessage(err, "No se pudieron cargar los importes."),
          );
      })
      .finally(() => {
        if (active) setAmountsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [paymentOpen, appointment.id, amountsRetry]);

  useEffect(() => {
    let active = true;
    appointmentService
      .history(appointment.id)
      .then((entries) => {
        if (active) setHistory({ key: historyKey, entries, error: "" });
      })
      .catch((err: unknown) => {
        if (active)
          setHistory({
            key: historyKey,
            entries: [],
            error: errorMessage(err, "No se pudo cargar el historial."),
          });
      });
    return () => {
      active = false;
    };
  }, [appointment.id, historyKey]);

  useEffect(() => {
    if (
      appointment.appointmentMode !== "ONLINE" ||
      appointment.status === "CANCELLED"
    )
      return;
    let active = true;
    appointmentService
      .meetLink(appointment.id)
      .then((result) => {
        if (active) setMeetState({ key: meetKey, result });
      })
      .catch((err: unknown) => {
        if (active)
          setMeetState({
            key: meetKey,
            error: errorMessage(err, "No se pudo consultar Google Meet."),
          });
      });
    return () => {
      active = false;
    };
  }, [
    appointment.id,
    appointment.appointmentMode,
    appointment.status,
    meetKey,
  ]);

  const execute = async (
    action: AppointmentStatusAction,
    payload: AppointmentTransition = {},
  ) => {
    if (saving) return;
    setSaving(true);
    try {
      const updated = await appointmentService.transition(
        appointment.id,
        action,
        payload,
      );
      onChanged(updated);
      toast.success(
        action === "CANCEL"
          ? "Cita cancelada satisfactoriamente"
          : "Estado de la cita actualizado satisfactoriamente",
      );
      setFormAction(null);
      if (action === "CANCEL") onClose();
    } finally {
      setSaving(false);
    }
  };

  const requestAction = (action: AppointmentStatusAction) => {
    if (saving) return;
    if (action === "CANCEL" || correction) {
      setReasonCode(null);
      setRequestedBy(null);
      setNote("");
      setFormError("");
      setFormAction(
        action === "CANCEL"
          ? action
          : action === "COMPLETE"
            ? "COMPLETE"
            : "NO_SHOW",
      );
      return;
    }
    const labels = {
      CONFIRM: "Confirmar asistencia",
      COMPLETE: "Marcar como atendida",
      NO_SHOW: "Marcar como no asistió",
      CANCEL: "Cancelar cita",
    };
    void confirm({
      title: labels[action],
      message: `¿Deseas ${labels[action].toLowerCase()}?`,
      confirmLabel: labels[action],
      onConfirm: () => execute(action),
    });
  };
  const updatePayment = () => {
    if (saving) return;
    setPaymentPaid(appointment.paidIndicator ?? false);
    setPaymentFee(
      appointment.feeAmount != null &&
        Number.isFinite(Number(appointment.feeAmount))
        ? Number(appointment.feeAmount).toFixed(2)
        : "",
    );
    setPaymentError("");
    setPaymentAmounts(null);
    setAmountsLoading(true);
    setAmountsLoadError("");
    setPaymentOpen(true);
  };
  const primaryAction =
    correction && actions.includes("UPDATE_PAYMENT")
      ? "UPDATE_PAYMENT"
      : actions.includes("CONFIRM")
        ? "CONFIRM"
        : !correction && actions.includes("COMPLETE")
          ? "COMPLETE"
          : actions.includes("EDIT")
            ? "EDIT"
            : null;
  const secondaryActions = actions.filter((action) => action !== primaryAction);
  const actionLabels = {
    CONFIRM: "Confirmar asistencia",
    COMPLETE: correction ? "Corregir a atendida" : "Marcar como atendida",
    NO_SHOW: correction ? "Corregir a no asistió" : "No se presentó",
    CANCEL: "Cancelar cita",
    EDIT: "Editar",
    UPDATE_PAYMENT: "Editar importes",
  };
  const patientName =
    `${appointment.patient?.firstName || ""} ${appointment.patient?.lastName || ""}`.trim();
  const specialistName =
    `${appointment.specialist?.firstName || ""} ${appointment.specialist?.lastName || ""}`.trim();
  const isOnline = appointment.appointmentMode === "ONLINE";
  const dateTimeFormatted = formatAppointmentDateTime(
    appointment.appointmentStartDate,
    appointment.appointmentEndDate,
  );
  const locationDisplay = appointment.locationHall
    ? formatLocationLabel({
        name: appointment.locationHall.name || "Sede",
        hallName: appointment.locationHall.hallName || "",
        appointmentMode: appointment.locationHall.appointmentMode,
      })
    : "No especificada";

  return (
    <>
      <Modal
        opened
        onClose={() => {
          if (!saving) onClose();
        }}
        closeOnClickOutside={!saving}
        closeOnEscape={!saving}
        withCloseButton={!saving}
        title="Detalles de la Cita"
        size="lg"
      >
        <Stack gap="md">
          <Badge color={status.color} variant="light">
            {status.label}
          </Badge>
          {/* Patient */}
          <div>
            <Text size="xs" fw={600} c="dimmed" tt="uppercase">
              Paciente
            </Text>
            <Text fw={500}>{patientName}</Text>
          </div>

          {/* Date and Time */}
          <div>
            <Text size="xs" fw={600} c="dimmed" tt="uppercase">
              Fecha y Hora
            </Text>
            <Text>{dateTimeFormatted}</Text>
          </div>

          {/* Mode */}
          <div>
            <Text size="xs" fw={600} c="dimmed" tt="uppercase">
              Modalidad de sesión
            </Text>
            <Text>{isOnline ? "Virtual" : "Presencial"}</Text>
          </div>

          {isOnline && appointment.status !== "CANCELLED" && (
            <div>
              <Text size="xs" fw={600} c="dimmed" tt="uppercase">
                Google Meet
              </Text>
              {meetState.key !== meetKey ? (
                <Text size="sm" c="dimmed">
                  Consultando enlace...
                </Text>
              ) : meetState.result?.status === "READY" &&
                meetState.result.url ? (
                <Anchor
                  href={meetState.result.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {meetState.result.url}
                </Anchor>
              ) : (
                <>
                  <Text size="sm" c="dimmed">
                    {meetState.error ??
                      {
                        PENDING: "Google está creando el enlace.",
                        NOT_CONNECTED:
                          "El especialista no tiene Google Calendar conectado.",
                        NOT_SYNCED:
                          "La cita aún no está sincronizada con Google Calendar.",
                        FAILED: "Google no pudo crear la sala de Meet.",
                        UNAVAILABLE:
                          "El enlace de Meet no está disponible en Google Calendar.",
                        READY: "Google no devolvió un enlace de Meet.",
                      }[meetState.result?.status ?? "UNAVAILABLE"]}
                  </Text>
                  <Button
                    size="compact-xs"
                    variant="subtle"
                    onClick={() => setMeetRetry((value) => value + 1)}
                  >
                    Volver a consultar
                  </Button>
                </>
              )}
            </div>
          )}

          {/* Location */}
          <div>
            <Text size="xs" fw={600} c="dimmed" tt="uppercase">
              Sede y sala
            </Text>
            <Text>{locationDisplay}</Text>
          </div>

          {/* Fee */}
          {appointment.serviceName && (
            <div>
              <Text size="xs" fw={600} c="dimmed" tt="uppercase">
                Servicio
              </Text>
              <Text>{appointment.serviceName}</Text>
            </div>
          )}
          {(appointment.purchaseId != null || appointment.plan?.id != null) && (
            <div>
              <Text size="xs" fw={600} c="dimmed" tt="uppercase">
                Paquete
              </Text>
              <Text>
                {appointment.purchaseId != null
                  ? `${appointment.packageName ?? "Paquete"}${appointment.packageNumber != null ? ` #${appointment.packageNumber}` : ""} · sesión ${appointment.sessionNumber ?? "—"}`
                  : "Paquete anterior"}
              </Text>
            </div>
          )}
          <div>
            <Text size="xs" fw={600} c="dimmed" tt="uppercase">
              Tarifa
            </Text>
            <Text>
              {currencySymbol[appointment.currencyCode || "PEN"]} {formattedFee}
            </Text>
          </div>

          {/* Specialist */}
          <div>
            <Text size="xs" fw={600} c="dimmed" tt="uppercase">
              Especialista
            </Text>
            <Text>{specialistName}</Text>
            {appointment.specialist?.shortName && (
              <Text size="sm" c="dimmed">
                {appointment.specialist.shortName}
              </Text>
            )}
          </div>

          {/* Notes */}
          {appointment.notes && (
            <div>
              <Text size="xs" fw={600} c="dimmed" tt="uppercase">
                Notas
              </Text>
              <Text style={{ whiteSpace: "pre-wrap" }}>
                {appointment.notes}
              </Text>
            </div>
          )}

          <Accordion variant="separated">
            <Accordion.Item value="history">
              <Accordion.Control>Historial de cambios</Accordion.Control>
              <Accordion.Panel>
                {history.key !== historyKey ? (
                  <Loader size="sm" />
                ) : history.error ? (
                  <Alert color="red">
                    {history.error}
                    <Button
                      variant="subtle"
                      onClick={() => setRetry((value) => value + 1)}
                    >
                      Reintentar
                    </Button>
                  </Alert>
                ) : (
                  <Stack gap="sm">
                    {history.entries.length === 0 && (
                      <Text size="sm" c="dimmed">
                        Sin cambios registrados.
                      </Text>
                    )}
                    {history.entries.map((entry) => (
                      <div key={entry.id}>
                        <Text size="sm" fw={600}>
                          {entry.financialChange ? (
                            "Importes actualizados"
                          ) : entry.toPaid !== undefined ? (
                            `Pago: ${entry.fromPaid ? "Pagado" : "Pendiente"} → ${entry.toPaid ? "Pagado" : "Pendiente"}`
                          ) : (
                            <>
                              {APPOINTMENT_STATUSES[entry.fromStatus].label} →{" "}
                              {APPOINTMENT_STATUSES[entry.toStatus].label}
                            </>
                          )}
                        </Text>
                        {entry.financialChange &&
                          entry.toPaid !== undefined && (
                            <Text size="sm">
                              Pago: {entry.fromPaid ? "Pagado" : "Pendiente"} →{" "}
                              {entry.toPaid ? "Pagado" : "Pendiente"}
                            </Text>
                          )}
                        {entry.visibleCostChanges && (
                          <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
                            {entry.visibleCostChanges}
                          </Text>
                        )}
                        {entry.toFeeAmount !== undefined && (
                          <Text size="sm">
                            Tarifa: {entry.feeCurrencyCode}{" "}
                            {entry.fromFeeAmount == null
                              ? "Sin importe"
                              : Number(entry.fromFeeAmount).toFixed(2)}
                            {" → "}
                            {entry.feeCurrencyCode}{" "}
                            {Number(entry.toFeeAmount).toFixed(2)}
                          </Text>
                        )}
                        <Text size="xs" c="dimmed">
                          {new Date(entry.createdAt).toLocaleString()} ·{" "}
                          {entry.actorName}
                        </Text>
                        {entry.reasonCode && (
                          <Text size="sm">
                            Motivo: {CANCELLATION_REASONS[entry.reasonCode]}
                          </Text>
                        )}
                        {entry.requestedBy && (
                          <Text size="sm">
                            Solicitado por:{" "}
                            {CANCELLATION_REQUESTERS[entry.requestedBy]}
                          </Text>
                        )}
                        {entry.note && (
                          <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
                            {entry.note}
                          </Text>
                        )}
                      </div>
                    ))}
                  </Stack>
                )}
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>
          <Group justify="flex-end">
            {secondaryActions.length > 0 && (
              <Menu position="bottom-end" withinPortal>
                <Menu.Target>
                  <Button
                    variant="default"
                    disabled={saving}
                    rightSection={<IconChevronDown size={16} />}
                  >
                    Más acciones
                  </Button>
                </Menu.Target>
                <Menu.Dropdown>
                  {secondaryActions
                    .filter((action) => action !== "CANCEL")
                    .map((action) => (
                      <Menu.Item
                        key={action}
                        onClick={() => {
                          if (action === "EDIT") onEdit();
                          else if (action === "UPDATE_PAYMENT") updatePayment();
                          else requestAction(action);
                        }}
                      >
                        {actionLabels[action]}
                      </Menu.Item>
                    ))}
                  {secondaryActions.includes("CANCEL") && (
                    <>
                      {secondaryActions.length > 1 && <Menu.Divider />}
                      <Menu.Item
                        color="red"
                        onClick={() => requestAction("CANCEL")}
                      >
                        Cancelar cita
                      </Menu.Item>
                    </>
                  )}
                </Menu.Dropdown>
              </Menu>
            )}
            {primaryAction && (
              <Button
                disabled={saving}
                onClick={() => {
                  if (primaryAction === "UPDATE_PAYMENT") updatePayment();
                  else if (primaryAction === "EDIT") onEdit();
                  else requestAction(primaryAction);
                }}
              >
                {actionLabels[primaryAction]}
              </Button>
            )}
          </Group>
        </Stack>
      </Modal>
      <Modal
        opened={paymentOpen}
        onClose={() => {
          if (!saving) setPaymentOpen(false);
        }}
        title="Editar importes"
        closeOnClickOutside={!saving}
        closeOnEscape={!saving}
        withCloseButton={!saving}
      >
        {amountsLoading ? (
          <Loader size="sm" />
        ) : amountsLoadError ? (
          <Alert color="red">
            {amountsLoadError}
            <Button
              variant="subtle"
              onClick={() => {
                setAmountsLoadError("");
                setAmountsLoading(true);
                setAmountsRetry((value) => value + 1);
              }}
            >
              Reintentar
            </Button>
          </Alert>
        ) : (
          paymentAmounts && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (saving) return;
                const amount = String(paymentFee);
                if (
                  !paymentAmounts.packageVisit &&
                  !/^\d{1,8}(?:\.\d{1,2})?$/.test(amount)
                ) {
                  setPaymentError(
                    "Ingresa una tarifa válida con hasta dos decimales.",
                  );
                  return;
                }
                if (
                  appointment.locationHall &&
                  spaceCost !== "" &&
                  !/^\d{1,14}(?:\.\d{1,2})?$/.test(String(spaceCost))
                ) {
                  setPaymentError(
                    "Ingresa un costo de sala/sede válido con hasta dos decimales.",
                  );
                  return;
                }
                if (
                  paymentAmounts.costs.compensationMode === "PER_SESSION" &&
                  commissionCost !== "" &&
                  !/^\d{1,8}(?:\.\d{1,2})?$/.test(String(commissionCost))
                ) {
                  setPaymentError(
                    "Ingresa una comisión válida con hasta dos decimales.",
                  );
                  return;
                }
                setSaving(true);
                setPaymentError("");
                const originalFee =
                  paymentAmounts.feeAmount == null
                    ? null
                    : Number(paymentAmounts.feeAmount);
                const feeChanged =
                  originalFee === null ||
                  !Number.isFinite(originalFee) ||
                  Number(amount) !== Number(originalFee.toFixed(2));
                const request: UpdateAppointmentAmounts = {
                  version: paymentAmounts.version,
                  costSignature: paymentAmounts.costSignature,
                };
                if (!paymentAmounts.packageVisit) {
                  if (paymentPaid !== Boolean(paymentAmounts.paidIndicator))
                    request.paid = paymentPaid;
                  if (feeChanged) request.feeAmount = amount;
                }
                if (
                  appointment.locationHall &&
                  spaceCost !== "" &&
                  (paymentAmounts.costs.spaceCost == null ||
                    Number(spaceCost) !==
                      Number(paymentAmounts.costs.spaceCost))
                )
                  request.spaceCost = String(spaceCost);
                if (
                  paymentAmounts.costs.compensationMode === "PER_SESSION" &&
                  commissionCost !== "" &&
                  (paymentAmounts.costs.commissionCost == null ||
                    Number(commissionCost) !==
                      Number(paymentAmounts.costs.commissionCost))
                ) {
                  request.commissionCost = String(commissionCost);
                }
                void appointmentService
                  .updatePayment(appointment.id, request)
                  .then((updated) => {
                    onChanged(updated);
                    setRetry((value) => value + 1);
                    setPaymentOpen(false);
                    toast.success(
                      "Importes de la cita actualizados satisfactoriamente",
                    );
                  })
                  .catch((err: unknown) =>
                    setPaymentError(
                      errorMessage(
                        err,
                        "No se pudieron actualizar los importes.",
                      ),
                    ),
                  )
                  .finally(() => setSaving(false));
              }}
            >
              <Stack>
                <NumberInput
                  label={`Tarifa total (${paymentAmounts.currencyCode ?? "sin moneda"})`}
                  value={paymentFee}
                  onChange={setPaymentFee}
                  required
                  min={0}
                  max={99999999.99}
                  decimalScale={2}
                  fixedDecimalScale
                  allowNegative={false}
                  disabled={saving || paymentAmounts.packageVisit}
                />
                <Switch
                  label="Pago realizado"
                  checked={paymentPaid}
                  disabled={saving || paymentAmounts.packageVisit}
                  onChange={(event) =>
                    setPaymentPaid(event.currentTarget.checked)
                  }
                />
                {paymentAmounts.packageVisit && (
                  <Text size="sm" c="dimmed">
                    La tarifa y el pago se gestionan desde el paquete del
                    paciente.
                  </Text>
                )}
                {appointment.locationHall && (
                  <NumberInput
                    label={`Costo total de sala/sede (${paymentAmounts.costs.spaceCurrency ?? "sin moneda"})`}
                    description="Costo de esta cita, no la tarifa por hora. Vacío conserva lo registrado."
                    value={spaceCost}
                    onChange={setSpaceCost}
                    min={0}
                    max={99999999999999}
                    decimalScale={2}
                    fixedDecimalScale
                    allowNegative={false}
                    disabled={saving}
                  />
                )}
                {appointment.locationHall &&
                  paymentAmounts.costs.spaceCost == null && (
                    <Text size="sm" c="orange">
                      No se pudo calcular el costo de espacio con la duración
                      registrada. El resultado seguirá incompleto hasta
                      corregirlo.
                    </Text>
                  )}
                {paymentAmounts.costs.compensationMode === "PER_SESSION" ? (
                  <NumberInput
                    label={`Comisión de esta sesión (${paymentAmounts.costs.commissionCurrency ?? "sin moneda"})`}
                    description={
                      paymentAmounts.costs.commissionCost == null
                        ? "Sin comisión registrada; dejarla vacía mantiene el resultado incompleto."
                        : undefined
                    }
                    value={commissionCost}
                    onChange={setCommissionCost}
                    min={0}
                    max={99999999.99}
                    decimalScale={2}
                    fixedDecimalScale
                    allowNegative={false}
                    disabled={saving}
                  />
                ) : paymentAmounts.costs.compensationMode ? (
                  <Text size="sm" c="dimmed">
                    El sueldo{" "}
                    {paymentAmounts.costs.compensationMode === "MONTHLY"
                      ? "mensual"
                      : "quincenal"}{" "}
                    se descuenta una sola vez por mes (dos quincenas si
                    corresponde). Se modifica en Editar especialista → Pago al
                    especialista.
                  </Text>
                ) : (
                  <Alert color="yellow">
                    Configura el pago al especialista para completar el costo de
                    esta cita.
                  </Alert>
                )}
                {paymentAmounts.usesCurrentDefaults && (
                  <Alert color="blue">
                    Faltan costos registrados. Al guardar se completarán los
                    datos disponibles con la configuración actual que se muestra
                    aquí.
                  </Alert>
                )}
                <Alert color="yellow">
                  Los cambios quedarán en el historial.
                </Alert>
                {paymentError && <Alert color="red">{paymentError}</Alert>}
                <ModalActions
                  onCancel={() => setPaymentOpen(false)}
                  submitLabel="Guardar cambios"
                  loading={saving}
                />
              </Stack>
            </form>
          )
        )}
      </Modal>
      <Modal
        opened={formAction !== null}
        onClose={() => {
          if (!saving) setFormAction(null);
        }}
        title={
          formAction === "CANCEL" ? "Cancelar cita" : "Corregir cierre de cita"
        }
        closeOnClickOutside={!saving}
        closeOnEscape={!saving}
        withCloseButton={!saving}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (saving || !formAction) return;
            if (formAction === "CANCEL" && (!reasonCode || !requestedBy)) {
              setFormError(
                "Selecciona el motivo y quién solicitó la cancelación.",
              );
              return;
            }
            if (
              (formAction !== "CANCEL" || reasonCode === "OTHER") &&
              !note.trim()
            ) {
              setFormError("Escribe el motivo.");
              return;
            }
            void execute(formAction, {
              reasonCode: reasonCode ?? undefined,
              requestedBy: requestedBy ?? undefined,
              note: note.trim(),
            }).catch((err: unknown) =>
              toast.error(errorMessage(err, "No se pudo actualizar la cita.")),
            );
          }}
        >
          <Stack>
            {formAction === "CANCEL" ? (
              <>
                <Text size="sm">
                  La cita se ocultará del calendario y liberará el horario. Esta
                  acción no se puede deshacer.
                  {appointment.purchaseId != null &&
                    " La sesión del paquete quedará disponible para otra cita."}
                  {correction &&
                    " Se conservará el registro del estado anterior en el historial."}
                </Text>
                <Select
                  label="Motivo"
                  required
                  disabled={saving}
                  value={reasonCode}
                  data={Object.entries(CANCELLATION_REASONS).map(
                    ([value, label]) => ({ value, label }),
                  )}
                  onChange={(value) =>
                    setReasonCode(value as CancellationReason | null)
                  }
                />
                <Select
                  label="Solicitado por"
                  required
                  disabled={saving}
                  value={requestedBy}
                  data={Object.entries(CANCELLATION_REQUESTERS).map(
                    ([value, label]) => ({ value, label }),
                  )}
                  onChange={(value) =>
                    setRequestedBy(value as CancellationRequester | null)
                  }
                />
              </>
            ) : (
              <Text size="sm">
                Se corregirá el cierre a «
                {formAction === "COMPLETE" ? "Atendida" : "No asistió"}». El
                cambio quedará registrado en el historial.
              </Text>
            )}
            <Textarea
              label={
                formAction === "CANCEL" ? "Nota" : "Motivo de la corrección"
              }
              required={formAction !== "CANCEL" || reasonCode === "OTHER"}
              value={note}
              onChange={(event) => setNote(event.currentTarget.value)}
              maxLength={1000}
              disabled={saving}
            />
            {formError && <Alert color="red">{formError}</Alert>}
            <ModalActions
              onCancel={() => setFormAction(null)}
              loading={saving}
              cancelLabel="Volver"
              submitLabel={
                formAction === "CANCEL" ? "Cancelar cita" : "Guardar corrección"
              }
              destructive={formAction === "CANCEL"}
            />
          </Stack>
        </form>
      </Modal>
    </>
  );
}

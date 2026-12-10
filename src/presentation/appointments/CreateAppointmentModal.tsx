import {
  Modal,
  Stack,
  Select as MantineSelect,
  NumberInput,
  Textarea,
  Text,
  Switch,
  TextInput,
  Alert,
  Button,
  Loader,
  SimpleGrid,
  Accordion,
} from "@mantine/core";
import { ModalActions } from "../../components/feedback/ModalActions";
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { patientService } from "../../services/patientService";
import { useRoles } from "../../hooks/useRoles";
import type { GetPatient } from "../../types/get-patient";
import type { AppointmentMode } from "../../data/http/appointmentsApi";
import { TagInput } from "./AppointmentsPage";
import type { Specialist } from "../../data/http/specialistsApi";
import {
  formatLocationLabel,
  type LocationHallOption,
} from "../../data/http/locationsApi";
import type { FormEvent } from "react";
import { AvailableSlotPicker } from "./AvailableSlotPicker";
import { plansApi, type PurchasedPlan } from "../../data/http/plansApi";
import { errorMessage } from "../../components/feedback/feedbackContext";
import {
  clinicServicesApi,
  serviceAmount,
  serviceEnabled,
  type ClinicService,
} from "../../data/http/clinicServicesApi";

type AppointmentFormData = CreateAppointmentModalProps["formData"];

function withService(
  data: AppointmentFormData,
  service: ClinicService,
  mode = data.appointmentMode,
): AppointmentFormData {
  return {
    ...data,
    serviceId: String(service.id),
    appointmentMode: mode,
    feeAmount: serviceEnabled(service, mode)
      ? (serviceAmount(service, mode) ?? "")
      : "",
    currencyCode: service.currencyCode,
  };
}

function estimatedSessionAmount(
  amount: string | number,
  count: number,
): string {
  const text = String(amount);
  if (
    !/^\d+(?:\.\d+)?$/.test(text) ||
    !Number.isSafeInteger(count) ||
    count < 1
  )
    return "—";
  const [whole, fraction = ""] = text.split(".");
  const scale = 10n ** BigInt(fraction.length);
  const numerator = BigInt(whole + fraction) * 100n;
  const divisor = scale * BigInt(count);
  const cents = (numerator * 2n + divisor) / (divisor * 2n);
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}

export function CreateAppointmentModal({
  open,
  specialists,
  locations,
  formData,
  onFormDataChange,
  onClose,
  onSubmit,
  editing = false,
  saving = false,
}: CreateAppointmentModalProps) {
  const specialistOptions = specialists.map((s) => ({
    value: String(s.id),
    label: `${s.firstName} ${s.lastName}`,
  }));

  const locationOptions = locations.map((l) => ({
    value: String(l.id),
    label: formatLocationLabel(l),
  }));

  const { roleNames, can, isAdmin } = useRoles();
  const [patientQuery, setPatientQuery] = useState("");
  const [patientResults, setPatientResults] = useState<GetPatient[]>([]);
  const [purchasesState, setPurchasesState] = useState<{
    patientId: string;
    items: PurchasedPlan[];
    error: string;
  }>({ patientId: "", items: [], error: "" });
  const [retryPlans, setRetryPlans] = useState(0);
  const [planError, setPlanError] = useState("");
  const [servicesState, setServicesState] = useState<{
    items: ClinicService[] | null;
    error: string;
  }>({ items: null, error: "" });
  const [serviceRetry, setServiceRetry] = useState(0);
  const [serviceError, setServiceError] = useState("");

  useEffect(() => {
    if (!open) return;
    let live = true;
    clinicServicesApi
      .options()
      .then((items) => {
        if (!live) return;
        setServicesState({ items, error: "" });
        if (!editing && items.length === 1) {
          onFormDataChange((data) =>
            !data.purchaseId && !data.legacyPlan && !data.serviceId
              ? withService(data, items[0])
              : data,
          );
        }
      })
      .catch((err: unknown) => {
        if (live)
          setServicesState({
            items: null,
            error: errorMessage(err, "No se pudieron cargar las tarifas."),
          });
      });
    return () => {
      live = false;
    };
  }, [open, editing, serviceRetry, onFormDataChange]);

  const services = servicesState.items ?? [];
  const selectedService = services.find(
    (service) => String(service.id) === formData.serviceId,
  );
  const individual = !formData.purchaseId && !formData.legacyPlan;
  const preservingService =
    editing &&
    formData.serviceId === formData.initialServiceId &&
    (!formData.serviceId ||
      formData.appointmentMode === formData.initialAppointmentMode);
  const serviceOptions: { value: string; label: string; disabled?: boolean }[] =
    services.map((service) => ({
      value: String(service.id),
      label: service.name,
    }));
  if (
    formData.initialServiceId &&
    !serviceOptions.some((option) => option.value === formData.initialServiceId)
  ) {
    serviceOptions.push({
      value: formData.initialServiceId,
      label: `${formData.initialServiceName || "Servicio anterior"} (inactivo)`,
      disabled: true,
    });
  }

  function changeMode(mode: AppointmentMode) {
    if (mode === formData.appointmentMode) return;
    setServiceError("");
    onFormDataChange(
      selectedService && individual
        ? withService(formData, selectedService, mode)
        : { ...formData, appointmentMode: mode },
    );
  }

  useEffect(() => {
    if (!open || !formData.patientId || formData.legacyPlan) return;
    let live = true;
    plansApi
      .purchases(formData.patientId)
      .then((items) => {
        if (live)
          setPurchasesState({
            patientId: formData.patientId,
            items,
            error: "",
          });
      })
      .catch((err: unknown) => {
        if (live)
          setPurchasesState({
            patientId: formData.patientId,
            items: [],
            error: errorMessage(
              err,
              "No se pudieron cargar los planes del paciente.",
            ),
          });
      });
    return () => {
      live = false;
    };
  }, [open, formData.patientId, formData.legacyPlan, retryPlans]);

  const plansLoading =
    !!formData.patientId && purchasesState.patientId !== formData.patientId;
  const purchases = plansLoading ? [] : purchasesState.items;
  const selectedPurchase = purchases.find(
    (p) => String(p.id) === formData.purchaseId,
  );
  const packageOptions = purchases.filter((purchase) =>
    (purchase.active && purchase.serviceId != null && String(purchase.serviceId) === formData.serviceId
      && purchase.usedSessionNumbers.length < purchase.sessionCount)
    || (String(purchase.id) === formData.initialPurchaseId
      && (purchase.serviceId == null ? formData.serviceId === formData.initialServiceId
        : String(purchase.serviceId) === formData.serviceId)),
  );
  const hasPackageOptions = packageOptions.length > 0 || !!formData.purchaseId;
  const serviceReadOnly = services.length === 1 && selectedService
    && !(editing && !formData.initialServiceId);
  const isOriginalPurchase =
    formData.purchaseId !== "" &&
    formData.purchaseId === formData.initialPurchaseId;
  const sessionOptions = selectedPurchase
    ? Array.from(
      { length: selectedPurchase.sessionCount },
      (_, index) => index + 1,
    )
      .filter(
        (number) =>
          !selectedPurchase.usedSessionNumbers.includes(number) ||
          (isOriginalPurchase &&
            String(number) === formData.initialSessionNumber),
      )
      .map((number) => ({ value: String(number), label: `Sesión ${number}` }))
    : [];
  const sameOriginalSession =
    isOriginalPurchase &&
    formData.sessionNumber === formData.initialSessionNumber;

  function submit(event: FormEvent<HTMLFormElement>) {
    if (!formData.legacyPlan && formData.serviceId && !preservingService
      && (!selectedService || !serviceEnabled(selectedService, formData.appointmentMode))) {
      event.preventDefault();
      setServiceError("Selecciona un servicio disponible para la modalidad de la cita.");
      return;
    }
    if (formData.purchaseId && selectedPurchase?.serviceId != null
      && String(selectedPurchase.serviceId) !== formData.serviceId) {
      event.preventDefault();
      setPlanError("El paquete no corresponde al servicio seleccionado.");
      return;
    }
    if (individual) {
      if (servicesState.items === null || servicesState.error) {
        event.preventDefault();
        setServiceError("Carga el catálogo de servicios antes de guardar.");
        return;
      }
      if (
        !preservingService &&
        ((services.length > 0 && !selectedService) ||
          (selectedService &&
            !serviceEnabled(selectedService, formData.appointmentMode)))
      ) {
        event.preventDefault();
        setServiceError(
          "Selecciona un servicio disponible para la modalidad de la cita.",
        );
        return;
      }
      const fee = String(formData.feeAmount);
      if (
        !/^\d{1,8}(?:\.\d{1,2})?$/.test(fee) ||
        !["PEN", "USD", "EUR"].includes(formData.currencyCode)
      ) {
        event.preventDefault();
        setServiceError(
          "Ingresa una tarifa explícita y una moneda. No hay un precio automático de reemplazo.",
        );
        return;
      }
    }
    if (!formData.legacyPlan && formData.patientId) {
      if (formData.purchaseId && (plansLoading || purchasesState.error)) {
        event.preventDefault();
        setPlanError("Carga los planes del paciente antes de guardar.");
        return;
      }
      if (
        formData.purchaseId &&
        (!selectedPurchase ||
          (!selectedPurchase.active && !isOriginalPurchase) ||
          !sessionOptions.some(
            (option) => option.value === formData.sessionNumber,
          ))
      ) {
        event.preventDefault();
        setPlanError("Selecciona un paquete y una sesión disponible.");
        return;
      }
    }
    setPlanError("");
    setServiceError("");
    onSubmit(event);
  }

  // Debounce de la busqueda de pacientes
  useEffect(() => {
    const q = patientQuery.trim();
    if (!open || q.length < 2) {
      setPatientResults([]);
      return;
    }
    const timer = setTimeout(() => {
      patientService
        .getAll(roleNames, q)
        .then((result) => setPatientResults(result.content))
        .catch(() => setPatientResults([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [roleNames, patientQuery, open]);

  const patientOptions = patientResults.map((p) => ({
    value: String(p.id),
    label: `${p.firstName} ${p.lastName}`,
  }));
  // Mantine necesita la opcion seleccionada en `data` para mostrar su etiqueta
  if (
    formData.patientId &&
    !patientOptions.some((o) => o.value === formData.patientId)
  ) {
    patientOptions.push({
      value: formData.patientId,
      label: formData.patientLabel,
    });
  }

  return (
    <Modal
      opened={open}
      onClose={onClose}
      title={editing ? "Editar Cita" : "Agendar Nueva Cita"}
      size="lg"
      closeOnClickOutside={!saving}
      closeOnEscape={!saving}
      withCloseButton={!saving}
    >
      <form onSubmit={submit}>
        <fieldset
          disabled={saving}
          style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
        >
          <Stack gap="md">
            {editing && (
              <Text size="sm" c="dimmed">
                Si cambias el horario o el especialista de una cita confirmada,
                volverá a Agendada y requerirá una nueva confirmación.
              </Text>
            )}
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
              <MantineSelect
                label="Paciente"
                placeholder="Busca por nombre o apellido"
                data={patientOptions}
                value={formData.patientId || null}
                onChange={(value, option) => {
                  setPurchasesState({ patientId: "", items: [], error: "" });
                  setPlanError("");
                  const next = {
                    ...formData,
                    patientId: value || "",
                    patientLabel: option?.label ?? "",
                    purchaseId: "",
                    sessionNumber: "",
                  };
                  onFormDataChange(formData.purchaseId && selectedService
                    ? withService(next, selectedService) : next);
                }}
                searchValue={patientQuery}
                onSearchChange={setPatientQuery}
                filter={({ options }) => options}
                nothingFoundMessage={
                  patientQuery.trim().length < 2
                    ? "Escribe al menos 2 caracteres"
                    : "Sin resultados"
                }
                required
                searchable
                disabled={editing}
              />

              {/* Specialist */}
              <MantineSelect
                label="Especialista"
                placeholder="Selecciona especialista"
                data={specialistOptions}
                value={formData.specialistId}
                onChange={(value) =>
                  onFormDataChange({ ...formData, specialistId: value || "" })
                }
                required
                searchable
                disabled={!isAdmin}
              />
            </SimpleGrid>

            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
              {!formData.legacyPlan && (
                <Stack gap="xs">
                  {servicesState.error ? (
                    <Alert color="red">
                      {servicesState.error}
                      <Button
                        variant="subtle"
                        onClick={() => {
                          setServicesState({ items: null, error: "" });
                          setServiceRetry((value) => value + 1);
                        }}
                      >
                        Reintentar
                      </Button>
                    </Alert>
                  ) : servicesState.items === null ? (
                    <Loader size="sm" />
                  ) : serviceReadOnly ? (
                    <div>
                      <Text size="sm" fw={500}>Servicio</Text>
                      <Text size="sm" mt={6}>{selectedService.name}</Text>
                    </div>
                  ) : (
                    <MantineSelect
                      label="Servicio"
                      placeholder="Selecciona el servicio"
                      data={[
                        ...(editing && !formData.initialServiceId
                          ? [{ value: "", label: "Cita anterior sin servicio" }]
                          : []),
                        ...serviceOptions,
                      ]}
                      value={
                        formData.serviceId ||
                        (editing && !formData.initialServiceId ? "" : null)
                      }
                      allowDeselect={false}
                      searchable
                      required={
                        services.length > 0 &&
                        !(editing && !formData.initialServiceId)
                      }
                      disabled={
                        services.length === 0 && !formData.initialServiceId
                      }
                      onChange={(value) => {
                        setServiceError("");
                        const service = services.find(
                          (item) => String(item.id) === value,
                        );
                        if (service)
                          onFormDataChange(withService({
                            ...formData, purchaseId: "", sessionNumber: "",
                          }, service));
                        else if (value === "")
                          onFormDataChange({ ...formData, serviceId: "", purchaseId: "", sessionNumber: "" });
                      }}
                    />
                  )}
                  {servicesState.items?.length === 0 &&
                    !formData.initialServiceId && (
                      <Alert color="yellow">
                        No hay servicios activos. El administrador puede ingresar
                        un importe manual o configurar Servicios y tarifas.
                      </Alert>
                    )}
                  {selectedService &&
                    !serviceEnabled(selectedService, formData.appointmentMode) &&
                    !preservingService && (
                      <Alert color="yellow">
                        Este servicio no ofrece la modalidad seleccionada. Cambia
                        la modalidad o el servicio.
                      </Alert>
                    )}
                  {individual && selectedService &&
                    serviceEnabled(selectedService, formData.appointmentMode) &&
                    serviceAmount(selectedService, formData.appointmentMode) ==
                    null && (
                      <Alert color="yellow">
                        No hay tarifa configurada para esta modalidad. El
                        administrador debe ingresar el monto explícitamente.
                      </Alert>
                    )}
                  {serviceError && <Alert color="red">{serviceError}</Alert>}
                </Stack>
              )}
              <MantineSelect
                label="Modalidad de sesión"
                placeholder="Selecciona modalidad"
                data={[
                  { value: "ONLINE", label: "Virtual" },
                  { value: "INPERSON", label: "Presencial" },
                ]}
                value={formData.appointmentMode}
                onChange={(value) => {
                  if (value === "ONLINE" || value === "INPERSON")
                    changeMode(value);
                }}
                required
              />
            </SimpleGrid>

            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
              <TextInput
                type="datetime-local"
                label="Fecha y hora inicio"
                value={formData.appointmentStartDate}
                onChange={(e) =>
                  onFormDataChange({
                    ...formData,
                    appointmentStartDate: e.currentTarget.value,
                  })
                }
                required
              />
              <TextInput
                type="datetime-local"
                label="Fecha y hora fin"
                value={formData.appointmentEndDate}
                min={formData.appointmentStartDate}
                onChange={(e) =>
                  onFormDataChange({
                    ...formData,
                    appointmentEndDate: e.currentTarget.value,
                  })
                }
                required
              />
            </SimpleGrid>

            {can("availability.view") && formData.specialistId && (
              <AvailableSlotPicker
                specialistId={formData.specialistId}
                date={formData.appointmentStartDate}
                appointmentMode={formData.appointmentMode}
                locationHallId={formData.locationHallId}
                selectedStart={formData.appointmentStartDate}
                onPick={(start, end) =>
                  onFormDataChange({
                    ...formData,
                    appointmentStartDate: start,
                    appointmentEndDate: end,
                  })
                }
              />
            )}

            <MantineSelect
              label="Sede y sala (opcional)"
              placeholder="Sin sede ni sala"
              data={locationOptions}
              value={formData.locationHallId || null}
              onChange={(value) =>
                onFormDataChange({ ...formData, locationHallId: value || "" })
              }
              clearable
              searchable
            />

            {formData.legacyPlan ? (
              <Alert color="yellow" title="Paquete anterior">
                Esta cita conserva su asociación y monto anteriores sin
                migrarlos.
              </Alert>
            ) : (
              formData.patientId && (
                <Stack gap="sm">
                  {purchasesState.error && !plansLoading && (
                    <Alert color="red">
                      {purchasesState.error}{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setPurchasesState({
                            patientId: "",
                            items: [],
                            error: "",
                          });
                          setRetryPlans((v) => v + 1);
                        }}
                      >
                        Reintentar
                      </button>
                    </Alert>
                  )}
                  {planError && <Alert color="red">{planError}</Alert>}
                  {plansLoading ? <Text size="sm" c="dimmed">Cargando paquetes…</Text>
                    : !purchasesState.error && !hasPackageOptions ? (
                      <Text size="sm" c="dimmed">Cobro por sesión.
                        {purchases.some((purchase) => purchase.serviceId == null)
                          && " Hay paquetes antiguos sin servicio asociado; asígnalo desde Planes del paciente."}
                      </Text>
                    ) : null}
                  {hasPackageOptions && <SimpleGrid cols={{ base: 1, sm: formData.purchaseId ? 2 : 1 }} spacing="md">
                    <MantineSelect
                      label="Paquete (opcional)"
                      allowDeselect={false}
                      data={[
                        { value: "", label: "Sin paquete — cobro por sesión" },
                        ...packageOptions
                          .map((p) => ({
                            value: String(p.id),
                            label: `${p.name} · #${p.packageNumber}${p.serviceId == null ? " · sin servicio asociado" : ""}${p.active ? "" : " (inactivo)"}`,
                          })),
                      ]}
                      value={formData.purchaseId}
                      disabled={plansLoading || !!purchasesState.error}
                      onChange={(value) => {
                        setPlanError("");
                        const purchase = purchases.find((item) => String(item.id) === value);
                        const next = {
                          ...formData,
                          purchaseId: value ?? "",
                          feeAmount: purchase
                            ? value === formData.initialPurchaseId && formData.initialFeeAmount
                              ? formData.initialFeeAmount
                              : estimatedSessionAmount(purchase.amount, purchase.sessionCount)
                            : formData.feeAmount,
                          currencyCode: purchase?.currencyCode ?? formData.currencyCode,
                          paidIndicator:
                            purchases.find((p) => String(p.id) === value)?.paid ??
                            (editing && formData.initialPurchaseId
                              ? purchases.find(
                                (p) =>
                                  String(p.id) === formData.initialPurchaseId,
                              )?.paid
                              : selectedPurchase?.paid) ??
                            formData.paidIndicator,
                          sessionNumber:
                            value === formData.initialPurchaseId
                              ? formData.initialSessionNumber
                              : "",
                        };
                        const individualService =
                          selectedService ??
                          (services.length === 1 ? services[0] : undefined);
                        onFormDataChange(
                          !value && individualService
                            ? withService(next, individualService)
                            : next,
                        );
                      }}
                    />
                    {formData.purchaseId && (
                      <>
                        <MantineSelect
                          label="Sesión del paquete"
                          placeholder="Selecciona una sesión disponible"
                          required
                          allowDeselect={false}
                          data={sessionOptions}
                          value={formData.sessionNumber || null}
                          onChange={(value) =>
                            onFormDataChange({
                              ...formData,
                              sessionNumber: value ?? "",
                            })
                          }
                          nothingFoundMessage="No hay sesiones disponibles"
                        />
                      </>
                    )}
                  </SimpleGrid>}
                  {selectedPurchase && formData.purchaseId && (
                    <Text size="sm">
                      {sameOriginalSession
                        ? `Importe: ${formData.currencyCode} ${Number(formData.feeAmount).toFixed(2)}`
                        : `Importe estimado: ${selectedPurchase.currencyCode} ${estimatedSessionAmount(selectedPurchase.amount, selectedPurchase.sessionCount)}`}
                      {" · "}{selectedPurchase.paid ? "Pago realizado" : "Pago pendiente"} (heredado del paquete).
                    </Text>
                  )}
                </Stack>
              )
            )}

            {!formData.purchaseId && !formData.legacyPlan && (
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md" style={{ alignItems: "center" }}>
                <Stack gap={4}>
                  <NumberInput
                    label={`Tarifa (${formData.currencyCode || "selecciona moneda"})`}
                    placeholder="Ingresa el monto"
                    value={formData.feeAmount}
                    onChange={(value) => {
                      onFormDataChange({
                        ...formData,
                        feeAmount: value,
                      });
                    }}
                    min={0}
                    step={0.01}
                    max={99999999.99}
                    decimalScale={2}
                    allowNegative={false}
                    required
                    disabled={
                      !!formData.purchaseId || formData.legacyPlan || !isAdmin
                    }
                  />
                  {isAdmin && (
                    <details open={formData.currencyCode ? undefined : true}>
                      <summary style={{ cursor: "pointer", fontSize: "var(--mantine-font-size-xs)" }}>Cambiar moneda</summary>
                      <MantineSelect label="Moneda de la tarifa" data={["PEN", "USD", "EUR"]}
                        value={formData.currencyCode || null} allowDeselect={false}
                        onChange={(value) => {
                          if (value === "PEN" || value === "USD" || value === "EUR")
                            onFormDataChange({ ...formData, currencyCode: value });
                        }} />
                    </details>
                  )}
                </Stack>

                <Switch
                  label="Pago realizado"
                  description={
                    formData.purchaseId
                      ? "Se hereda del pago del paquete."
                      : editing && formData.initialPurchaseId
                        ? "Se conserva el pago del paquete; podrás editarlo después de guardar."
                        : undefined
                  }
                  checked={
                    formData.purchaseId
                      ? (selectedPurchase?.paid ?? formData.paidIndicator)
                      : formData.paidIndicator
                  }
                  disabled={
                    !!formData.purchaseId ||
                    (editing && !!formData.initialPurchaseId)
                  }
                  onChange={(e) =>
                    onFormDataChange({
                      ...formData,
                      paidIndicator: e.currentTarget.checked,
                    })
                  }
                />
              </SimpleGrid>
            )}
            <Accordion key={`${open}|${editing}|${formData.patientId}`} variant="separated"
              defaultValue={formData.notes || formData.tags.length > 0 ? "additional" : null}>
              <Accordion.Item value="additional">
                <Accordion.Control>Información adicional</Accordion.Control>
                <Accordion.Panel>
                  <Stack gap="sm">
                    <Textarea
                      label="Notas Adicionales"
                      placeholder="Información relevante para la cita"
                      rows={4}
                      value={formData.notes}
                      onChange={(e) =>
                        onFormDataChange({ ...formData, notes: e.currentTarget.value })
                      }
                    />

                    {/* Tags */}
                    <div>
                      <Text size="sm" fw={500} mb="xs">
                        Etiquetas
                      </Text>
                      <TagInput
                        tags={formData.tags}
                        onChange={(tags) => onFormDataChange({ ...formData, tags })}
                      />
                      <Text size="xs" c="dimmed" mt="xs">
                        Pulsa coma o Enter para crear una etiqueta.
                      </Text>
                    </div>
                  </Stack>
                </Accordion.Panel>
              </Accordion.Item>
            </Accordion>

            {/* Actions */}
            <ModalActions
              onCancel={onClose}
              submitLabel={editing ? "Guardar cambios" : "Agendar Cita"}
              loading={saving}
            />
          </Stack>
        </fieldset>
      </form>
    </Modal>
  );
}

export interface CreateAppointmentModalProps {
  open: boolean;
  editing?: boolean;
  saving?: boolean;
  specialists: Specialist[];
  locations: LocationHallOption[];
  formData: {
    feeAmount: number | string;
    currencyCode: string;
    appointmentMode: AppointmentMode;
    specialistId: string;
    locationHallId: string;
    patientId: string;
    patientLabel: string;
    appointmentStartDate: string;
    appointmentEndDate: string;
    notes: string;
    tags: string[];
    paidIndicator: boolean;
    purchaseId: string;
    sessionNumber: string;
    initialPurchaseId: string;
    initialSessionNumber: string;
    legacyPlan: boolean;
    serviceId: string;
    initialServiceId: string;
    initialServiceName: string;
    initialAppointmentMode: AppointmentMode;
    initialFeeAmount: string;
  };
  onFormDataChange: Dispatch<SetStateAction<AppointmentFormData>>;
  onClose: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}

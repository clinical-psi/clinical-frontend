import { useEffect, useState, type FormEvent } from "react";
import {
  ActionIcon,
  Alert,
  Button,
  Checkbox,
  Grid,
  Group,
  Loader,
  NumberInput,
  Paper,
  Select,
  Stack,
  TextInput,
  Title,
  Tooltip,
} from "@mantine/core";
import { IconInfoCircle, IconPlus, IconTrash } from "@tabler/icons-react";
import type {
  LocationCurrency,
  WriteLocationRequest,
} from "../../data/http/locationsApi";
import { locationService } from "../../services/locationService";
import { useConfirm } from "../../components/feedback/feedbackContext";

type Props = {
  locationId: number | null;
  onCancel: () => void;
  onSaved: (message: string) => void;
};

type HallRow = WriteLocationRequest["halls"][number] & { key: string };
type LocationForm = Omit<WriteLocationRequest, "halls"> & { halls: HallRow[] };

const newHallRow = (): HallRow => ({
  key: crypto.randomUUID(),
  hallName: "",
  hourlyPrice: null,
  currencyCode: "PEN",
  appointmentMode: "INPERSON",
});

const CURRENCIES = [
  { value: "PEN", label: "PEN - Soles" },
  { value: "USD", label: "USD - Dólares" },
  { value: "EUR", label: "EUR - Euros" },
] satisfies { value: LocationCurrency; label: string }[];

function isCurrency(value: string | null): value is LocationCurrency {
  return CURRENCIES.some((currency) => currency.value === value);
}

function PriceFields({
  price,
  currency,
  disabled,
  onPriceChange,
  onCurrencyChange,
}: {
  price: number | null;
  currency: LocationCurrency;
  disabled?: boolean;
  onPriceChange: (price: number | null) => void;
  onCurrencyChange: (currency: LocationCurrency) => void;
}) {
  return (
    <Group grow align="flex-start">
      <NumberInput
        label="Precio por hora (opcional)"
        placeholder="Sin precio"
        value={price ?? ""}
        onChange={(value) => onPriceChange(value === "" ? null : Number(value))}
        min={0}
        max={99999999.99}
        decimalScale={2}
        allowNegative={false}
        disabled={disabled}
      />
      <Select
        label="Moneda"
        data={CURRENCIES}
        value={currency}
        onChange={(value) => {
          if (isCurrency(value)) onCurrencyChange(value);
        }}
        allowDeselect={false}
        disabled={disabled}
      />
    </Group>
  );
}

export function LocationEditForm({ locationId, onCancel, onSaved }: Props) {
  const [form, setForm] = useState<LocationForm>(() => ({
    name: "",
    halls: [newHallRow()],
    address: "",
    hourlyPrice: null,
    currencyCode: "PEN",
    applyPriceToAllHalls: false,
  }));
  const [loading, setLoading] = useState(locationId !== null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const confirm = useConfirm();

  useEffect(() => {
    if (locationId === null) return;
    let cancelled = false;
    locationService
      .getById(locationId)
      .then((location) => {
        if (!cancelled) {
          setForm({
            name: location.name ?? "",
            hourlyPrice: location.hourlyPrice,
            currencyCode: location.currencyCode,
            applyPriceToAllHalls: false,
            halls: location.halls.map((hall) => ({
              key: `hall-${hall.id}`,
              id: hall.id,
              hallName: hall.hallName,
              hourlyPrice: hall.hourlyPrice,
              currencyCode: hall.currencyCode,
              appointmentMode: hall.appointmentMode,
            })),
            address: location.address ?? "",
          });
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setLoadError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [locationId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || loading || loadError) return;
    const request: WriteLocationRequest = {
      name: form.name.trim(),
      hourlyPrice: form.hourlyPrice,
      currencyCode: form.currencyCode,
      applyPriceToAllHalls: form.applyPriceToAllHalls,
      halls: form.halls.map(({ id, hallName, hourlyPrice, currencyCode, appointmentMode }) => ({
        id,
        hallName: hallName.trim(),
        appointmentMode,
        hourlyPrice: form.applyPriceToAllHalls ? form.hourlyPrice : hourlyPrice,
        currencyCode: form.applyPriceToAllHalls
          ? form.currencyCode
          : currencyCode,
      })),
      address: form.address.trim(),
    };
    if (
      !request.name ||
      !request.address ||
      request.halls.length === 0 ||
      request.halls.some((hall) => !hall.hallName)
    ) {
      setError(
        "Completa el nombre, la dirección y al menos una sala de la sede.",
      );
      return;
    }
    if (
      new Set(request.halls.map((hall) => hall.hallName.toLocaleLowerCase()))
        .size !== request.halls.length
    ) {
      setError("Los nombres de las salas de una sede no pueden repetirse.");
      return;
    }
    if (form.applyPriceToAllHalls && form.hourlyPrice === null) {
      setError(
        "Ingresa el precio de la sede para aplicarlo a todas las salas.",
      );
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (locationId === null) {
        await locationService.create(request);
      } else {
        await locationService.update(locationId, request);
      }
      onSaved(
        locationId === null
          ? "Sede registrada satisfactoriamente"
          : "Sede actualizada satisfactoriamente",
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar la sede.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Paper shadow="sm" p="lg" radius="md" mb="lg">
      <Group justify="space-between" mb="lg">
        <Title order={2}>
          {locationId === null ? "Nueva Sede" : "Editar Sede"}
        </Title>
        <Button variant="default" onClick={onCancel} disabled={saving}>
          Volver a sedes
        </Button>
      </Group>
      {loading ? (
        <Group justify="center">
          <Loader />
        </Group>
      ) : loadError ? (
        <Alert color="red" title="No se pudo cargar la sede">
          {loadError}
        </Alert>
      ) : (
        <form onSubmit={handleSubmit}>
          <fieldset
            disabled={saving}
            style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
          >
            <Stack gap="md">
              {error && (
                <Alert color="red" title="Error">
                  {error}
                </Alert>
              )}
              <TextInput
                label="Nombre de la sede"
                placeholder="Nombre del edificio o nombre comercial"
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.currentTarget.value })
                }
                maxLength={255}
                required
              />
              <TextInput
                label="Dirección completa"
                placeholder="Calle, número, distrito y ciudad"
                value={form.address}
                onChange={(event) =>
                  setForm({ ...form, address: event.currentTarget.value })
                }
                maxLength={255}
                required
              />
              <Stack gap="sm">
                <Group gap="xs">
                  <Title order={4}>Precio de la sede</Title>
                  <Tooltip
                    label="Los precios son informativos y no modifican los cobros de las citas. Después de guardar puedes editar el precio de cada sala individualmente."
                    multiline
                    w={300}
                    withArrow
                    events={{ hover: true, focus: true, touch: true }}
                  >
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      aria-label="Información sobre el precio de la sede"
                    >
                      <IconInfoCircle size={18} />
                    </ActionIcon>
                  </Tooltip>
                </Group>
                <PriceFields
                  price={form.hourlyPrice}
                  currency={form.currencyCode}
                  onPriceChange={(hourlyPrice) =>
                    setForm((current) => ({ ...current, hourlyPrice }))
                  }
                  onCurrencyChange={(currencyCode) =>
                    setForm((current) => ({ ...current, currencyCode }))
                  }
                />
                <Checkbox
                  label="Aplicar el precio de la sede a todas las salas"
                  checked={form.applyPriceToAllHalls}
                  onChange={(event) => {
                    const applyPriceToAllHalls = event.currentTarget.checked;
                    setForm((current) => ({
                      ...current,
                      applyPriceToAllHalls,
                    }));
                  }}
                />
              </Stack>
              <Stack gap="sm">
                <Group justify="space-between">
                  <Group gap="xs">
                    <Title order={4}>Oficinas o salas</Title>
                    <Tooltip
                      label="La sede debe tener al menos una sala. Al retirar una sala se conserva en las citas existentes."
                      multiline
                      w={300}
                      withArrow
                      events={{ hover: true, focus: true, touch: true }}
                    >
                      <ActionIcon
                        variant="subtle"
                        color="gray"
                        aria-label="Información sobre oficinas o salas"
                      >
                        <IconInfoCircle size={18} />
                      </ActionIcon>
                    </Tooltip>
                  </Group>
                  <Button
                    variant="light"
                    leftSection={<IconPlus size={16} />}
                    disabled={saving}
                    onClick={() =>
                      setForm({ ...form, halls: [...form.halls, newHallRow()] })
                    }
                  >
                    Agregar sala
                  </Button>
                </Group>
                {form.halls.map((hall, index) => (
                  <Paper key={hall.key} withBorder p="md" radius="md">
                    <Grid align="flex-end">
                      <Grid.Col span={{ base: 12, md: 3 }}>
                        <Group align="flex-end" wrap="nowrap">
                          <TextInput
                            label={`Sala ${index + 1}`}
                            placeholder="Ej. Oficina 402"
                            value={hall.hallName}
                            onChange={(event) => {
                              const hallName = event.currentTarget.value;
                              setForm({
                                ...form,
                                halls: form.halls.map((item, position) =>
                                  position === index
                                    ? { ...item, hallName }
                                    : item,
                                ),
                              });
                            }}
                            maxLength={255}
                            style={{ flex: 1 }}
                            disabled={saving}
                            required
                          />
                        </Group>
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, md: 2 }}>
                        <Select
                          label="Modalidad de sala"
                          data={[
                            { value: "ONLINE", label: "Virtual" },
                            { value: "INPERSON", label: "Presencial" },
                          ]}
                          value={hall.appointmentMode}
                          allowDeselect={false}
                          required
                          disabled={saving}
                          onChange={(value) => {
                            if (value !== "ONLINE" && value !== "INPERSON") return;
                            setForm((current) => ({
                              ...current,
                              halls: current.halls.map((item) => item.key === hall.key
                                ? { ...item, appointmentMode: value } : item),
                            }));
                          }}
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 10, md: 6 }}>
                        <PriceFields
                          price={
                            form.applyPriceToAllHalls
                              ? form.hourlyPrice
                              : hall.hourlyPrice
                          }
                          currency={
                            form.applyPriceToAllHalls
                              ? form.currencyCode
                              : hall.currencyCode
                          }
                          disabled={saving || form.applyPriceToAllHalls}
                          onPriceChange={(hourlyPrice) =>
                            setForm((current) => ({
                              ...current,
                              halls: current.halls.map((item) =>
                                item.key === hall.key
                                  ? { ...item, hourlyPrice }
                                  : item,
                              ),
                            }))
                          }
                          onCurrencyChange={(currencyCode) =>
                            setForm((current) => ({
                              ...current,
                              halls: current.halls.map((item) =>
                                item.key === hall.key
                                  ? { ...item, currencyCode }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 2, md: 1 }}>
                        <Group justify="flex-end">
                          <ActionIcon
                            variant="default"
                            color="red"
                            size="lg"
                            title="Retirar sala"
                            aria-label={`Retirar sala ${index + 1}`}
                            disabled={saving || form.halls.length <= 1}
                            onClick={() => {
                              const remove = () =>
                                setForm((current) => ({
                                  ...current,
                                  halls: current.halls.filter(
                                    (item) => item.key !== hall.key,
                                  ),
                                }));
                              if (!hall.id) return remove();
                              void confirm({
                                title: "Retirar sala",
                                message: `¿Deseas retirar la sala ${hall.hallName}? Las citas existentes se conservarán.`,
                                confirmLabel: "Retirar",
                                destructive: true,
                                onConfirm: remove,
                              });
                            }}
                          >
                            <IconTrash size={16} />
                          </ActionIcon>
                        </Group>
                      </Grid.Col>
                    </Grid>
                  </Paper>
                ))}
              </Stack>
              <Group justify="flex-end">
                <Button variant="default" onClick={onCancel} disabled={saving}>
                  Cancelar
                </Button>
                <Button type="submit" loading={saving}>
                  Guardar sede
                </Button>
              </Group>
            </Stack>
          </fieldset>
        </form>
      )}
    </Paper>
  );
}

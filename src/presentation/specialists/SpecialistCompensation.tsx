import { useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Group, Loader, NumberInput, Paper, Radio, Select, Stack, Text, Title } from "@mantine/core";
import { errorMessage, useToast } from "../../components/feedback/feedbackContext";
import { specialistsApi, type CompensationMode } from "../../data/http/specialistsApi";
import type { CurrencyCode } from "../../data/http/plansApi";

export function SpecialistCompensation({ specialistId }: { specialistId: string }) {
  const [mode, setMode] = useState<CompensationMode | null>(null);
  const [amount, setAmount] = useState<number | string>("");
  const [virtualAmount, setVirtualAmount] = useState<number | string>("");
  const [inpersonAmount, setInpersonAmount] = useState<number | string>("");
  const [legacy, setLegacy] = useState<{ amount: number; currency: CurrencyCode } | null>(null);
  const [currency, setCurrency] = useState<CurrencyCode>("PEN");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(0);
  const toast = useToast();

  useEffect(() => {
    let active = true;
    specialistsApi.getCompensation(specialistId)
      .then((result) => {
        if (!active) return;
        setMode(result.mode);
        setAmount(result.mode === "PER_SESSION" ? "" : result.amount ?? "");
        setVirtualAmount(result.virtualSessionAmount ?? "");
        setInpersonAmount(result.inpersonSessionAmount ?? "");
        setLegacy(result.mode === "PER_SESSION" && result.amount !== null && result.currencyCode !== null
          ? { amount: result.amount, currency: result.currencyCode } : null);
        setCurrency(result.currencyCode ?? "PEN");
        setLoadError("");
      })
      .catch((err: unknown) => {
        if (active) setLoadError(errorMessage(err, "No se pudo cargar el modo de pago."));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [specialistId, retry]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const valid = (value: number | string) => /^\d{1,8}(?:\.\d{1,2})?$/.test(String(value));
    if (!mode || (mode === "PER_SESSION"
      ? !valid(virtualAmount) || !valid(inpersonAmount)
      : !valid(amount))) {
      setError("Selecciona un modo e ingresa los montos requeridos, con hasta dos decimales.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await specialistsApi.updateCompensation(specialistId, mode === "PER_SESSION"
        ? { mode, virtualSessionAmount: String(virtualAmount), inpersonSessionAmount: String(inpersonAmount), currencyCode: currency }
        : { mode, amount: String(amount), currencyCode: currency });
      setLegacy(null);
      toast.success("Modo de pago guardado satisfactoriamente");
    } catch (err) {
      setError(errorMessage(err, "No se pudo guardar el modo de pago."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Paper withBorder p="lg" radius="md">
      <Stack>
        <Title order={4}>Pago al especialista</Title>
        <Text size="sm" c="dimmed">
          Las comisiones se guardan en las nuevas citas. Cambiar el sueldo actualiza el mes
          en curso y conserva los meses anteriores. No se generan pagos automáticamente.
        </Text>
        {loading ? <Loader size="sm" /> : loadError ? (
          <Alert color="red">
            {loadError}{" "}
            <Button size="xs" variant="subtle" onClick={() => {
              setLoading(true);
              setRetry((value) => value + 1);
            }}>Reintentar</Button>
          </Alert>
        ) : (
          <form onSubmit={save} noValidate>
            <Stack>
              {error && <Alert color="red">{error}</Alert>}
              <Radio.Group label="Modo de pago" value={mode ?? ""} onChange={(value) => {
                if (value === "PER_SESSION" || value === "MONTHLY" || value === "FORTNIGHTLY") {
                  if (value !== mode) setAmount("");
                  setMode(value);
                }
              }} required>
                <Stack gap="sm" mt="sm">
                  <Radio value="PER_SESSION" label="Comisión por sesión" disabled={saving} />
                  <Radio value="MONTHLY" label="Sueldo fijo mensual" disabled={saving} />
                  <Radio value="FORTNIGHTLY" label="Sueldo fijo quincenal" disabled={saving} />
                </Stack>
              </Radio.Group>
              {mode && (
                <Group align="flex-end">
                  {mode === "PER_SESSION" ? (
                    <>
                      <NumberInput label="Monto por sesión virtual" required min={0} max={99999999.99}
                        decimalScale={2} allowNegative={false} value={virtualAmount}
                        onChange={setVirtualAmount} disabled={saving} />
                      <NumberInput label="Monto por sesión presencial" required min={0} max={99999999.99}
                        decimalScale={2} allowNegative={false} value={inpersonAmount}
                        onChange={setInpersonAmount} disabled={saving} />
                    </>
                  ) : (
                    <NumberInput label={mode === "MONTHLY" ? "Monto mensual" : "Monto por quincena"}
                      required min={0} max={99999999.99} decimalScale={2}
                      allowNegative={false} value={amount} onChange={setAmount} disabled={saving} />
                  )}
                  <Select label="Moneda" required allowDeselect={false}
                    data={["PEN", "USD", "EUR"]} value={currency} disabled={saving}
                    onChange={(value) => {
                      if (value === "PEN" || value === "USD" || value === "EUR") setCurrency(value);
                    }} />
                </Group>
              )}
              {mode === "PER_SESSION" && legacy !== null && (
                <Alert color="yellow">
                  La comisión anterior era {legacy.currency} {Number(legacy.amount).toFixed(2)} por sesión,
                  sin distinguir modalidad. Ingresa ambos importes para actualizarla.
                </Alert>
              )}
              <Group justify="flex-end">
                <Button type="submit" loading={saving}>Guardar modo de pago</Button>
              </Group>
            </Stack>
          </form>
        )}
      </Stack>
    </Paper>
  );
}

import { useEffect, useState } from "react";
import { Alert, Badge, Button, Group, Loader, Paper, Stack, Text, Title } from "@mantine/core";
import { specialistService } from "../../services/specialistService";
import type { SpecialistAccess, SpecialistAccessAction } from "../../data/http/specialistsApi";
import { useAuth } from "../../hooks/useAuth";
import { errorMessage, useConfirm, useToast } from "../../components/feedback/feedbackContext";

export function SpecialistAccessPanel({
  specialistId, disabled,
}: {
  specialistId: string; disabled: boolean;
}) {
  const { user, refreshSession } = useAuth();
  const [access, setAccess] = useState<SpecialistAccess | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<SpecialistAccessAction | null>(null);
  const toast = useToast();
  const confirm = useConfirm();

  useEffect(() => {
    let cancelled = false;
    specialistService.getAccess(specialistId)
      .then((response) => { if (!cancelled) setAccess(response); })
      .catch((err: Error) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [specialistId]);

  async function run(action: SpecialistAccessAction) {
    setPending(action);
    setError("");
    const ownAccount = access?.userId === user?.userId;
    try {
      setAccess(await specialistService.changeAccess(specialistId, action));
      if (ownAccount) await refreshSession();
      toast.success(action === "grant" ? "Acceso al sistema habilitado" : "Acceso revocado");
    } finally {
      setPending(null);
    }
  }

  async function grant() {
    try {
      await run("grant");
    } catch (err) {
      setError(errorMessage(err, "No se pudo brindar acceso."));
    }
  }

  const linked = access?.userId != null;
  const unavailable = disabled || loading || pending !== null || !access;
  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="sm">
        <Group justify="space-between">
          <Title order={4}>Acceso al sistema</Title>
          {access && <Badge variant="light" color={access.status === "ACTIVE" ? "green" : "gray"}>
            {access.status === "ACTIVE" ? "Con acceso" : "Sin acceso"}
          </Badge>}
        </Group>
        <Text size="sm">
          {access?.email || "Guarda un correo en el perfil del especialista."}
        </Text>
        {loading && <Loader size="sm" />}
        {error && <Alert color="red">{error}</Alert>}
        {linked ? (
          <Button color="red" variant="light" loading={pending === "revoke"} disabled={unavailable}
            onClick={() => void confirm({
              title: "¿Revocar acceso?",
              message: "Se eliminará su cuenta si no tiene otros roles. Sus citas e historial se conservarán.",
              confirmLabel: "Revocar acceso",
              destructive: true,
              onConfirm: () => run("revoke"),
            })}>
            Revocar acceso
          </Button>
        ) : (
          <>
            <Text size="sm" c="dimmed">
              Recibirá una contraseña temporal en su correo. Si ya tiene cuenta en esta clínica, conservará su contraseña.
            </Text>
            <Button variant="light" loading={pending === "grant"} disabled={unavailable || !access?.email}
              onClick={() => void grant()}>
              Brindar acceso al sistema
            </Button>
          </>
        )}
      </Stack>
    </Paper>
  );
}

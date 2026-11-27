import {
  Stack,
  Title,
  Text,
  Switch,
  Badge,
  Flex,
  Divider,
  Paper,
  Button,
  Alert,
  ActionIcon,
  Group,
  Tooltip,
} from "@mantine/core";
import {
  useConfirm,
  useToast,
} from "../../components/feedback/feedbackContext";
import { useEffect, useState, type FormEvent } from "react";
import { specialistService } from "../../services/specialistService";
import { GoogleCalendarSection } from "./GoogleCalendarSection";
import { useRoles } from "../../hooks/useRoles";
import { IconCheck, IconInfoCircle } from "@tabler/icons-react";

function InfoLabel({
  label,
  description,
}: {
  label: string;
  description: string;
}) {
  return (
    <Group gap="xs">
      <span>{label}</span>
      <Tooltip
        label={description}
        multiline
        w={300}
        withArrow
        events={{ hover: true, focus: true, touch: true }}
      >
        <ActionIcon
          variant="subtle"
          color="gray"
          aria-label={`Información: ${label}`}
        >
          <IconInfoCircle size={18} />
        </ActionIcon>
      </Tooltip>
    </Group>
  );
}

export function SpecialistConfig({
  editingSpecialistId,
  saving,
  onSaveSuccess,
}: {
  editingSpecialistId: string;
  saving: boolean;
  onCancel: () => void;
  onSaveSuccess: () => void;
}) {
  const [color, setColor] = useState("#4C6EF5");
  const [loadingColor, setLoadingColor] = useState(true);
  const [savingConfiguration, setSavingConfiguration] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [canScheduleAppointments, setCanScheduleAppointments] = useState(false);
  const [notifyOnAppointment, setNotifyOnAppointment] = useState(false);
  const [savedConfiguration, setSavedConfiguration] = useState<{
    color: string;
    canScheduleAppointments: boolean;
    notifyOnAppointment: boolean;
  } | null>(null);
  const { isAdmin } = useRoles();
  const toast = useToast();
  const confirm = useConfirm();

  useEffect(() => {
    let cancelled = false;
    specialistService
      .getById(editingSpecialistId)
      .then((specialist) => {
        if (!cancelled) {
          setColor(specialist.agendaColor ?? "#4C6EF5");
          setCanScheduleAppointments(
            specialist.canScheduleAppointments === true,
          );
          setNotifyOnAppointment(specialist.notifyOnAppointment === true);
          setSavedConfiguration({
            color: specialist.agendaColor ?? "#4C6EF5",
            canScheduleAppointments:
              specialist.canScheduleAppointments === true,
            notifyOnAppointment: specialist.notifyOnAppointment === true,
          });
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setLoadError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoadingColor(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editingSpecialistId]);

  const hasChanges =
    savedConfiguration !== null &&
    (color.toLowerCase() !== savedConfiguration.color.toLowerCase() ||
      (isAdmin &&
        canScheduleAppointments !==
          savedConfiguration.canScheduleAppointments));

  async function saveConfiguration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      savingConfiguration ||
      saving ||
      loadingColor ||
      loadError ||
      !hasChanges
    )
      return;
    setSavingConfiguration(true);
    setError("");
    try {
      const updated = await specialistService.updateConfiguration(
        editingSpecialistId,
        {
          agendaColor: color,
          notifyOnAppointment,
          ...(isAdmin ? { canScheduleAppointments } : {}),
        },
      );
      const next = {
        color: updated.agendaColor ?? color,
        notifyOnAppointment: updated.notifyOnAppointment === true,
        canScheduleAppointments: updated.canScheduleAppointments === true,
      };
      setColor(next.color);
      setNotifyOnAppointment(next.notifyOnAppointment);
      setCanScheduleAppointments(next.canScheduleAppointments);
      setSavedConfiguration(next);
      toast.success(
        "Configuración del especialista guardada satisfactoriamente",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo guardar la configuración.",
      );
    } finally {
      setSavingConfiguration(false);
    }
  }

  // Paleta de colores pastel/profesionales sugeridos para la agenda
  const agendaColors = [
    "#4C6EF5", // Azul
    "#12B886", // Verde teal
    "#82C91E", // Lime
    "#FAB005", // Amarillo/Ámbar
    "#FD7E14", // Naranja
    "#E599F7", // Orquídea/Morado
    "#15AABF", // Cyan
  ];

  const handleOpenDeleteModal = async () => {
    await confirm({
      title: "¿Estás seguro de archivar a este especialista?",
      message:
        "Archivar al especialista desactivará su acceso al sistema y cancelará sus citas pendientes.",
      confirmLabel: "Archivar especialista",
      destructive: true,
      onConfirm: async () => {
        await specialistService.deactivate(editingSpecialistId);
        toast.success("Especialista archivado satisfactoriamente");
        onSaveSuccess();
      },
    });
  };

  return (
    <Stack gap="xl" pt="md">
      <Paper withBorder p="lg" radius="md">
        <form onSubmit={saveConfiguration}>
          <fieldset
            disabled={
              saving || savingConfiguration || loadingColor || !!loadError
            }
            style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
          >
            <Stack gap="lg">
              <Title order={4}>Agenda y preferencias</Title>
              {(loadError || error) && (
                <Alert color="red">{loadError || error}</Alert>
              )}
              {isAdmin && (
                <Flex
                  direction={{ base: "column", sm: "row" }}
                  justify="space-between"
                  gap="sm"
                >
                  <Stack gap={4}>
                    <InfoLabel
                      label="Permitir agendar citas"
                      description="No modifica las acciones de confirmar, cancelar, marcar Atendida o No asistió."
                    />
                    <Text size="sm" c="dimmed">
                      Puede crear citas en su propia agenda.
                    </Text>
                  </Stack>
                  <Switch
                    aria-label="El especialista puede agendar citas"
                    checked={canScheduleAppointments}
                    onChange={(event) =>
                      setCanScheduleAppointments(event.currentTarget.checked)
                    }
                  />
                </Flex>
              )}
              <Divider />
              <Flex
                direction={{ base: "column", sm: "row" }}
                justify="space-between"
                gap="sm"
              >
                <Stack gap={4}>
                  <Group gap="xs">
                    <Text fw={500}>Notificaciones por correo</Text>
                    <Badge variant="light" color="gray" size="sm">
                      Próximamente
                    </Badge>
                  </Group>
                  <Text size="sm" c="dimmed">
                    Los avisos al agendar una cita aún no están disponibles.
                  </Text>
                </Stack>
                <Switch
                  aria-label="Notificar por correo cuando se agende una cita"
                  checked={notifyOnAppointment}
                  disabled
                />
              </Flex>
              <Divider />
              <Flex
                direction={{ base: "column", sm: "row" }}
                justify="space-between"
                gap="sm"
              >
                <Stack gap={4}>
                  <Text fw={500}>Color de agenda</Text>
                  <Text size="sm" c="dimmed">
                    Identifica sus citas y disponibilidad en el calendario.
                  </Text>
                </Stack>
                <Group gap="xs" role="group" aria-label="Color de agenda">
                  {[...new Set([...agendaColors, color])].map((item) => (
                    <ActionIcon
                      key={item}
                      variant="filled"
                      radius="xl"
                      size="lg"
                      aria-label={`Color ${item}`}
                      aria-pressed={item.toLowerCase() === color.toLowerCase()}
                      onClick={() => setColor(item)}
                      style={{
                        backgroundColor: item,
                        border:
                          item.toLowerCase() === color.toLowerCase()
                            ? "2px solid var(--mantine-color-text)"
                            : "2px solid transparent",
                      }}
                    >
                      {item.toLowerCase() === color.toLowerCase() && (
                        <IconCheck
                          size={18}
                          color="var(--mantine-color-black)"
                        />
                      )}
                    </ActionIcon>
                  ))}
                </Group>
              </Flex>
              <Divider />
              <Group justify="space-between">
                <Text size="sm" c="dimmed" aria-live="polite">
                  {hasChanges
                    ? "Cambios sin guardar"
                    : "Sin cambios pendientes"}
                </Text>
                <Button
                  type="submit"
                  loading={savingConfiguration}
                  disabled={
                    saving ||
                    loadingColor ||
                    !!loadError ||
                    !hasChanges ||
                    !/^#[0-9a-f]{6}$/i.test(color)
                  }
                >
                  Guardar Cambios
                </Button>
              </Group>
            </Stack>
          </fieldset>
        </form>
      </Paper>

      <Paper withBorder p="lg" radius="md">
        <GoogleCalendarSection specialistId={editingSpecialistId} />
      </Paper>

      <Divider />

      <Flex
        direction={{ base: "column", sm: "row" }}
        justify="space-between"
        gap="md"
        align={{ sm: "center" }}
      >
        <Stack>
          <Title order={5}>Archivar especialista</Title>
          <Text size="sm" c="dimmed">
            Archivar al especialista desactivará su acceso al sistema y
            cancelará sus citas pendientes.
          </Text>
        </Stack>
        <Button
          variant="subtle"
          color="red"
          onClick={() => void handleOpenDeleteModal()}
          disabled={saving || savingConfiguration}
        >
          Archivar especialista
        </Button>
      </Flex>
    </Stack>
  );
}

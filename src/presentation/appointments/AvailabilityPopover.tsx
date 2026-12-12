import { useEffect } from "react";
import { Button, Group, Popover, Stack, Text } from "@mantine/core";
import type { Specialist } from "../../data/http/specialistsApi";
import type { AvailabilitySegment } from "./availabilityAggregation";

export type AvailabilityPopoverTarget = {
  segment: AvailabilitySegment;
  x: number;
  y: number;
};

const DEFAULT_SLOT_MINUTES = 60;
const ROUND_MINUTES = 15;
const timeFormat = new Intl.DateTimeFormat("es", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const dayFormat = new Intl.DateTimeFormat("es", {
  weekday: "long",
  day: "numeric",
  month: "short",
});

/** Primer inicio agendable del tramo: no antes de ahora, redondeado a 15 minutos. */
function bookableRange(
  segment: AvailabilitySegment,
  now: number,
  slotMinutes = DEFAULT_SLOT_MINUTES,
) {
  const step = ROUND_MINUTES * 60_000;
  const nowRounded = Math.ceil(now / step) * step;
  const start = Math.max(segment.start.getTime(), nowRounded);
  if (start >= segment.end.getTime()) return null;
  const end = Math.min(start + slotMinutes * 60_000, segment.end.getTime());
  return { start: new Date(start), end: new Date(end) };
}

/**
 * Lista de especialistas libres en un tramo de la vista agregada.
 * Se ancla a la posición del clic: el contenido de FullCalendar se vuelve a montar
 * con frecuencia y un popover dentro del evento perdería su estado.
 */
export function AvailabilityPopover({
  target,
  specialists,
  canSchedule,
  now,
  onClose,
  onSchedule,
}: {
  target: AvailabilityPopoverTarget | null;
  now: number;
  specialists: Specialist[];
  canSchedule: boolean;
  onClose: () => void;
  onSchedule: (specialistId: string, start: Date, end: Date) => void;
}) {
  // El ancla es fija en pantalla: al desplazar la página el popover quedaría desfasado.
  useEffect(() => {
    if (!target) return;
    window.addEventListener("scroll", onClose, { capture: true, once: true });
    return () => window.removeEventListener("scroll", onClose, { capture: true });
  }, [target, onClose]);

  const segment = target?.segment;
  return (
    <Popover
      opened={!!target}
      onChange={(opened) => {
        if (!opened) onClose();
      }}
      onDismiss={onClose}
      position="bottom-start"
      shadow="md"
      withArrow
      trapFocus
    >
      <Popover.Target>
        <div
          aria-hidden="true"
          style={{
            position: "fixed",
            left: target?.x ?? 0,
            top: target?.y ?? 0,
            width: 1,
            height: 1,
            pointerEvents: "none",
          }}
        />
      </Popover.Target>
      <Popover.Dropdown maw={320}>
        {segment && (
          <Stack gap="xs">
            <div>
              <Text fw={600} size="sm">
                {segment.specialistIds.length === 1
                  ? "1 especialista disponible"
                  : `${segment.specialistIds.length} especialistas disponibles`}
              </Text>
              <Text size="xs" c="dimmed">
                {dayFormat.format(segment.start)} ·{" "}
                {timeFormat.format(segment.start)} – {timeFormat.format(segment.end)}
              </Text>
            </div>
            {segment.specialistIds.map((specialistId) => {
              const specialist = specialists.find(
                (item) => String(item.id) === specialistId,
              );
              const name = specialist
                ? `${specialist.firstName} ${specialist.lastName}`.trim()
                : `Especialista ${specialistId}`;
              const range = bookableRange(segment, now, segment.slotMinutes[specialistId]);
              return (
                <Group key={specialistId} justify="space-between" wrap="nowrap" gap="sm">
                  <Group gap={6} wrap="nowrap" miw={0}>
                    <span
                      className="availability-swatch"
                      style={{ backgroundColor: specialist?.agendaColor ?? "#4C6EF5" }}
                      aria-hidden="true"
                    />
                    <Text size="sm" truncate title={name}>
                      {name}
                    </Text>
                  </Group>
                  {canSchedule && range && (
                    <Button
                      size="compact-xs"
                      variant="light"
                      onClick={() => onSchedule(specialistId, range.start, range.end)}
                    >
                      Agendar
                    </Button>
                  )}
                </Group>
              );
            })}
          </Stack>
        )}
      </Popover.Dropdown>
    </Popover>
  );
}

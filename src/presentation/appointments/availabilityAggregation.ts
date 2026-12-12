import type { AvailabilityCalendarEvent } from "../../types/availability";

/** Tramo de tiempo con el conjunto de especialistas libres durante todo el tramo. */
export type AvailabilitySegment = {
  id: string;
  start: Date;
  end: Date;
  /** Especialistas libres, sin repetir. */
  specialistIds: string[];
  /** Duración de cupo configurada en el bloque de cada especialista, si existe. */
  slotMinutes: Record<string, number | undefined>;
};

type Interval = { start: number; end: number; slotMinutes?: number };

/** Intervalo ocupado de un especialista (p. ej. una cita agendada). */
export type BusyInterval = {
  specialistId: string;
  start: string | Date;
  end: string | Date;
};

const time = (value: string) => new Date(value).getTime();

export const dayKeyOf = (value: Date | number) => {
  const date = new Date(value);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};

function nextMidnight(value: number) {
  const date = new Date(value);
  date.setHours(24, 0, 0, 0);
  return date.getTime();
}

/**
 * Convierte los eventos de disponibilidad (por especialista) en tramos agregados:
 * a la disponibilidad de cada especialista se le restan sus bloqueos, y los tramos
 * contiguos del mismo día con el mismo grupo de especialistas se fusionan.
 * Función pura: no depende de React ni de FullCalendar.
 */
export function aggregateAvailability(
  events: AvailabilityCalendarEvent[],
  busy: BusyInterval[] = [],
): AvailabilitySegment[] {
  const available = new Map<string, Interval[]>();
  const blocked = new Map<string, Interval[]>();
  const boundaries = new Set<number>();

  // Una cita ocupa al especialista igual que un bloqueo: deja de contar como libre.
  for (const item of busy) {
    const start = new Date(item.start).getTime();
    const end = new Date(item.end).getTime();
    if (!(end > start)) continue;
    const list = blocked.get(item.specialistId) ?? [];
    list.push({ start, end });
    blocked.set(item.specialistId, list);
    boundaries.add(start);
    boundaries.add(end);
  }

  for (const event of events) {
    const start = time(event.start);
    const end = time(event.end);
    if (!(end > start)) continue;
    const specialistId = String(event.extendedProps.specialistId);
    const target = event.extendedProps.type === "BLOCKED" ? blocked : available;
    const slotMinutes = event.extendedProps.slotMinutes;
    const list = target.get(specialistId) ?? [];
    list.push({
      start,
      end,
      slotMinutes: typeof slotMinutes === "number" ? slotMinutes : undefined,
    });
    target.set(specialistId, list);
    boundaries.add(start);
    boundaries.add(end);
  }
  if (available.size === 0) return [];

  // Cortes a medianoche para que cada tramo pertenezca a un solo día.
  const sorted = [...boundaries].sort((a, b) => a - b);
  for (
    let midnight = nextMidnight(sorted[0]);
    midnight < sorted[sorted.length - 1];
    midnight = nextMidnight(midnight)
  ) {
    boundaries.add(midnight);
  }
  const points = [...boundaries].sort((a, b) => a - b);

  const segments: AvailabilitySegment[] = [];
  for (let index = 0; index < points.length - 1; index++) {
    const start = points[index];
    const end = points[index + 1];
    const slotMinutes: Record<string, number | undefined> = {};
    const specialistIds: string[] = [];
    available.forEach((intervals, specialistId) => {
      const covering = intervals.find(
        (interval) => interval.start <= start && interval.end >= end,
      );
      if (!covering) return;
      const isBlocked = (blocked.get(specialistId) ?? []).some(
        (interval) => interval.start < end && interval.end > start,
      );
      if (isBlocked) return;
      specialistIds.push(specialistId);
      slotMinutes[specialistId] = covering.slotMinutes;
    });
    if (specialistIds.length === 0) continue;

    const previous = segments[segments.length - 1];
    if (
      previous &&
      previous.end.getTime() === start &&
      dayKeyOf(previous.start) === dayKeyOf(start) &&
      sameMembers(previous.specialistIds, specialistIds)
    ) {
      previous.end = new Date(end);
      continue;
    }
    segments.push({
      id: `${start}-${specialistIds.join(".")}`,
      start: new Date(start),
      end: new Date(end),
      specialistIds,
      slotMinutes,
    });
  }
  return segments;
}

/** Número de especialistas distintos con algún tramo libre en cada día. */
export function countAvailableByDay(segments: AvailabilitySegment[]) {
  const byDay = new Map<string, Set<string>>();
  for (const segment of segments) {
    const key = dayKeyOf(segment.start);
    const ids = byDay.get(key) ?? new Set<string>();
    segment.specialistIds.forEach((id) => ids.add(id));
    byDay.set(key, ids);
  }
  return new Map([...byDay].map(([key, ids]) => [key, ids.size]));
}

/** Intensidad visual 1-3 según la proporción de especialistas libres. */
export function availabilityLevel(available: number, total: number): 1 | 2 | 3 {
  const ratio = total > 0 ? available / total : 1;
  if (ratio > 2 / 3) return 3;
  if (ratio > 1 / 3) return 2;
  return 1;
}

function sameMembers(a: string[], b: string[]) {
  return a.length === b.length && a.every((id) => b.includes(id));
}

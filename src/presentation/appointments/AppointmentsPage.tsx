import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import FullCalendar from "@fullcalendar/react";
import esLocale from "@fullcalendar/core/locales/es";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import timeGridPlugin from "@fullcalendar/timegrid";
import type {
  DateSelectArg,
  DatesSetArg,
  EventClickArg,
  EventInput,
  EventApi,
} from "@fullcalendar/core";
import {
  Container,
  Stack,
  Paper,
  Group,
  Title,
  Text,
  Button,
  Badge,
  Modal,
  Loader,
  LoadingOverlay,
  Alert,
  MultiSelect,
  Switch,
  getContrastColor,
  useMantineTheme,
} from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { IconHelpCircle, IconX } from "@tabler/icons-react";
import { useToast } from "../../components/feedback/feedbackContext";
import { specialistService } from "../../services/specialistService";
import { locationService } from "../../services/locationService";
import {
  type AppointmentMode,
  type Appointment,
  type CreateAppointmentRequest,
  type FilterAppointmentsRequest,
  type AppointmentStatus,
} from "../../data/http/appointmentsApi";
import type { Specialist } from "../../data/http/specialistsApi";
import type { LocationHallOption } from "../../data/http/locationsApi";
import {
  normalizeCalendarDateTime,
  calculateDateRange,
  formatToDateTime,
} from "../../util/utils";
import { appointmentService } from "../../services/appointmentService";
import { AppointmentViewModal } from "../../presentation/appointments/AppointmentViewModal";
import { CreateAppointmentModal } from "../../presentation/appointments/CreateAppointmentModal";
import { getNextAvailableHourOfDay } from "../../util/utils";
import { useOnceEffect } from "../../hooks/useOnceEffect";
import { useRoles } from "../../hooks/useRoles";
import { availabilityService } from "../../services/availabilityService";
import { AvailabilityLegend } from "../availability/AvailabilityLegend";
import type { AvailabilityCalendarEvent } from "../../types/availability";
import { APPOINTMENT_STATUSES } from "./appointmentStatus";
import {
  aggregateAvailability,
  availabilityLevel,
  countAvailableByDay,
  dayKeyOf,
  type AvailabilitySegment,
  type BusyInterval,
} from "./availabilityAggregation";
import {
  AvailabilityPopover,
  type AvailabilityPopoverTarget,
} from "./AvailabilityPopover";

/** Hasta este número de especialistas visibles, la vista Semana muestra un carril por cada uno. */
const MAX_DETAILED_SPECIALISTS = 3;
// Valor alto en lugar de undefined para desactivar el límite de FullCalendar.
const UNLIMITED_EVENT_STACK = 1000;

export function AppointmentsPage() {
  return (
    <Container size="xl" py="xl">
      <Stack gap="lg">
        {/* Header */}
        <div>
          <Title order={1}>Citas</Title>
          <Text c="dimmed" size="sm">
            Organiza y consulta las sesiones del centro psicológico.
          </Text>
        </div>

        <AppointmentsCalendar />
      </Stack>
    </Container>
  );
}

type TagInputProps = {
  tags: string[];
  onChange: (tags: string[]) => void;
};

export function TagInput({ tags, onChange }: TagInputProps) {
  const [draft, setDraft] = useState("");

  function addTag(value: string) {
    const tag = value.trim();
    if (
      !tag ||
      tags.some((currentTag) => currentTag.toLowerCase() === tag.toLowerCase())
    )
      return;
    onChange([...tags, tag]);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "," || event.key === "Enter") {
      event.preventDefault();
      addTag(draft);
      setDraft("");
      return;
    }

    if (event.key === "Backspace" && !draft && tags.length > 0) {
      onChange(tags.slice(0, -1));
    }
  }

  function handleChange(value: string) {
    if (value.includes(",")) {
      const parts = value.split(",");
      parts.slice(0, -1).forEach(addTag);
      setDraft(parts.at(-1) ?? "");
      return;
    }

    setDraft(value);
  }

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "0.5rem",
        alignItems: "center",
      }}
    >
      {tags.map((tag) => (
        <div
          key={tag}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            padding: "0.25rem 0.75rem",
            backgroundColor: "#e9ecef",
            borderRadius: "1rem",
            fontSize: "0.875rem",
          }}
        >
          {tag}
          <button
            type="button"
            aria-label={`Eliminar etiqueta ${tag}`}
            onClick={() =>
              onChange(tags.filter((currentTag) => currentTag !== tag))
            }
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: "0",
              display: "flex",
              alignItems: "center",
            }}
          >
            <IconX size={14} />
          </button>
        </div>
      ))}
      <input
        value={draft}
        onChange={(event) => handleChange(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          if (draft) addTag(draft);
          setDraft("");
        }}
        placeholder={tags.length === 0 ? "Agrega etiquetas (Enter/,)" : ""}
        style={{
          flex: 1,
          minWidth: "120px",
          border: "none",
          outline: "none",
          fontSize: "0.875rem",
        }}
      />
    </div>
  );
}

const EMPTY_CREATE_FORM = {
  feeAmount: "" as number | string,
  currencyCode: "",
  appointmentMode: "ONLINE" as AppointmentMode,
  specialistId: "",
  locationHallId: "",
  patientId: "",
  patientLabel: "",
  appointmentStartDate: "",
  appointmentEndDate: "",
  notes: "",
  tags: [] as string[],
  paidIndicator: true,
  purchaseId: "",
  sessionNumber: "",
  initialPurchaseId: "",
  initialSessionNumber: "",
  legacyPlan: false,
  serviceId: "",
  initialServiceId: "",
  initialServiceName: "",
  initialAppointmentMode: "ONLINE" as AppointmentMode,
  initialFeeAmount: "",
};

type OverlapColumn = { column: number; columns: number };
type CalendarLane = { left: number; right: number };

const toEventTime = (value: EventInput["start"]) =>
  new Date(value as string | number | Date).getTime();

const getEventSpecialistId = (event: EventInput) =>
  String(event.extendedProps?.specialistId ?? "");

/*
 * Recorta los tramos disponibles donde el especialista ya tiene citas: la cita
 * ocupa ese espacio en su carril en lugar de superponerse a la franja (y a su
 * etiqueta). Los bloqueos se mantienen completos.
 */
function subtractAppointmentsFromAvailability(
  availability: EventInput[],
  appointments: EventInput[],
): EventInput[] {
  const busyBySpecialist = new Map<string, Array<[number, number]>>();
  appointments.forEach((appointment) => {
    const id = getEventSpecialistId(appointment);
    const list = busyBySpecialist.get(id) ?? [];
    list.push([toEventTime(appointment.start), toEventTime(appointment.end)]);
    busyBySpecialist.set(id, list);
  });

  return availability.flatMap((event) => {
    if (event.extendedProps?.type === "BLOCKED") return [event];
    const busy = (busyBySpecialist.get(getEventSpecialistId(event)) ?? [])
      .slice()
      .sort((a, b) => a[0] - b[0]);
    const pieces: Array<[number, number]> = [];
    let cursor = toEventTime(event.start);
    const end = toEventTime(event.end);
    busy.forEach(([busyStart, busyEnd]) => {
      if (busyEnd <= cursor || busyStart >= end) return;
      if (busyStart > cursor) pieces.push([cursor, busyStart]);
      cursor = Math.max(cursor, busyEnd);
    });
    if (cursor < end) pieces.push([cursor, end]);
    if (
      pieces.length === 1 &&
      pieces[0][0] === toEventTime(event.start) &&
      pieces[0][1] === end
    ) {
      return [event];
    }
    return pieces.map(([pieceStart, pieceEnd], index) => ({
      ...event,
      id: `${event.id}-${index}`,
      start: new Date(pieceStart),
      end: new Date(pieceEnd),
    }));
  });
}

// Asignacion greedy de columnas para eventos que se cruzan (como FullCalendar).
function assignOverlapColumns(items: EventInput[]) {
  const layout = new Map<EventInput, OverlapColumn>();
  const sorted = [...items].sort(
    (a, b) =>
      toEventTime(a.start) - toEventTime(b.start) ||
      toEventTime(b.end) - toEventTime(a.end),
  );
  let cluster: EventInput[] = [];
  let columnEnds: number[] = [];
  let clusterEnd = -Infinity;
  const closeCluster = () => {
    cluster.forEach((item) =>
      layout.set(item, {
        column: layout.get(item)?.column ?? 0,
        columns: columnEnds.length,
      }),
    );
    cluster = [];
    columnEnds = [];
    clusterEnd = -Infinity;
  };
  sorted.forEach((item) => {
    const start = toEventTime(item.start);
    const end = toEventTime(item.end);
    if (start >= clusterEnd) closeCluster();
    let column = columnEnds.findIndex((columnEnd) => columnEnd <= start);
    if (column === -1) column = columnEnds.length;
    columnEnds[column] = end;
    layout.set(item, { column, columns: 1 });
    cluster.push(item);
    clusterEnd = Math.max(clusterEnd, end);
  });
  closeCluster();
  return layout;
}

function withCalendarLane(
  event: EventInput,
  lane: number,
  lanes: number,
  { column, columns }: OverlapColumn = { column: 0, columns: 1 },
): EventInput {
  if (lane < 0 || lanes === 0) return event;
  const start = (lane + column / columns) / lanes;
  const end = (lane + (column + 1) / columns) / lanes;
  const calendarLane: CalendarLane = {
    left: start * 100,
    right: (1 - end) * 100,
  };
  return {
    ...event,
    extendedProps: { ...event.extendedProps, calendarLane },
  };
}

const toDayKey = (value: EventInput["start"]) => {
  const date = new Date(toEventTime(value));
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};

// FullCalendar reutiliza los harness entre renders, por eso el carril se sincroniza
// en cada render del contenido (eventDidMount solo corre al montar).
function syncCalendarLane(content: HTMLElement | null, event: EventApi) {
  const harness = content?.closest<HTMLElement>(
    ".fc-timegrid-event-harness, .fc-timegrid-bg-harness",
  );
  if (!harness) return;
  const lane = event.extendedProps.calendarLane as CalendarLane | undefined;
  if (!lane) {
    delete harness.dataset.calendarLane;
    return;
  }
  harness.style.setProperty("--calendar-lane-left", `${lane.left}%`);
  harness.style.setProperty("--calendar-lane-right", `${lane.right}%`);
  harness.style.setProperty("--calendar-lane-color", event.borderColor);
  harness.dataset.calendarLane = "true";
}

/*
 * FullCalendar escucha mousedown/touchstart de forma nativa en su contenedor para
 * iniciar la selección de horarios. React delega sus eventos en la raíz, que está
 * por encima del calendario, así que stopPropagation sintético llega tarde: se
 * corta la propagación con listeners nativos sobre el propio elemento.
 */
function stopNativePropagation(event: Event) {
  event.stopPropagation();
}

function isolateFromCalendarPointer(element: HTMLElement | null) {
  if (!element || element.dataset.calendarIsolated) return;
  element.dataset.calendarIsolated = "true";
  element.addEventListener("mousedown", stopNativePropagation);
  element.addEventListener("touchstart", stopNativePropagation, {
    passive: true,
  });
}

function AppointmentsCalendar() {
  const { ref: calendarSizeRef, width: calendarWidth } = useElementSize();
  const theme = useMantineTheme();
  const [specialists, setSpecialists] = useState<Specialist[]>([]);
  const [locations, setLocations] = useState<LocationHallOption[]>([]);
  const [selectedSpecialistIds, setSelectedSpecialistIds] = useState<string[]>(
    [],
  );
  const [selectedModes, setSelectedModes] = useState<AppointmentMode[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<AppointmentStatus[]>(
    [],
  );
  const [calendarDateRange, setCalendarDateRange] = useState<{
    start: string;
    end: string;
  } | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(false);
  const [availabilityEvents, setAvailabilityEvents] = useState<
    AvailabilityCalendarEvent[]
  >([]);
  const [showAvailability, setShowAvailability] = useState(true);
  const [viewType, setViewType] = useState("timeGridWeek");
  const [availabilityTarget, setAvailabilityTarget] =
    useState<AvailabilityPopoverTarget | null>(null);
  const [showCalendarHelp, setShowCalendarHelp] = useState(false);
  const canViewAvailability = useRoles().can("availability.view");
  const [error, setError] = useState("");
  const [selectedAppointment, setSelectedAppointment] =
    useState<Appointment | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingAppointmentId, setEditingAppointmentId] = useState<
    string | null
  >(null);
  const [editingLocation, setEditingLocation] =
    useState<LocationHallOption | null>(null);
  const [savingAppointment, setSavingAppointment] = useState(false);
  const [createFormData, setCreateFormData] = useState(EMPTY_CREATE_FORM);
  const [refreshKey, setRefreshKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const toast = useToast();
  const { isAdmin } = useRoles();
  const canScheduleAppointments =
    isAdmin ||
    specialists.some(
      (specialist) => specialist.canScheduleAppointments === true,
    );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
      setRefreshKey((value) => value + 1);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Load specialists and locations on mount
  useOnceEffect(() => {
    Promise.all([
      (isAdmin
        ? specialistService.getAll()
        : availabilityService
            .getMySpecialistProfile()
            .then((profile) => [profile])
      ).catch((err: Error) => {
        setError(err.message);
        return [];
      }),
      locationService.getAll().catch((err: Error) => {
        setError(err.message);
        return [];
      }),
    ]).then(([specs, locs]) => {
      setSpecialists(specs);
      setLocations(locs);
      if (!isAdmin)
        setSelectedSpecialistIds(
          specs.map((specialist) => String(specialist.id)),
        );
    });
  });

  const events = useMemo<EventInput[]>(
    () =>
      appointments.map((apt) => {
        const color =
          specialists.find((s) => String(s.id) === String(apt.specialist?.id))
            ?.agendaColor ??
          apt.specialist?.agendaColor ??
          "#4C6EF5";
        // Citas cerradas: tono claro pero opaco (sin opacity) para que la
        // disponibilidad de fondo no se transparente a traves de la tarjeta.
        const closed = apt.status === "COMPLETED" || apt.status === "CANCELLED";
        return {
          id: apt.id,
          title:
            `${apt.patient?.firstName ?? ""} ${apt.patient?.lastName ?? ""}`.trim() ||
            "Cita ocupada",
          start: apt.appointmentStartDate,
          end: apt.appointmentEndDate,
          backgroundColor: closed
            ? `color-mix(in srgb, ${color} 30%, #ffffff)`
            : color,
          borderColor: color,
          textColor: closed
            ? "#212529"
            : getContrastColor({ color, theme, autoContrast: true }),
          display: "block",
          classNames: [
            "fc-saved-appointment",
            `appointment-status-${apt.status.toLowerCase()}`,
          ],
          extendedProps: {
            fullAppointment: apt,
            specialistId: apt.specialist?.id,
          },
        };
      }),
    [appointments, specialists, theme],
  );

  // Load appointments when date range or filters change
  useEffect(() => {
    if (!calendarDateRange) {
      setAppointments([]);
      return;
    }

    setLoading(true);
    let cancelled = false;
    const request: FilterAppointmentsRequest = {
      startDate: normalizeCalendarDateTime(calendarDateRange.start),
      endDate: normalizeCalendarDateTime(calendarDateRange.end),
      specialistIds: selectedSpecialistIds,
      appointmentModes: selectedModes,
      statuses: selectedStatuses,
    };

    appointmentService
      .getByFilters(request)
      .then((appointments) => {
        if (!cancelled) {
          setAppointments(appointments);
          setSelectedAppointment((current) =>
            current
              ? (appointments.find(
                  (appointment) =>
                    String(appointment.id) === String(current.id),
                ) ?? current)
              : null,
          );
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // Una respuesta antigua no debe pisar los eventos del rango actual
    return () => {
      cancelled = true;
    };
  }, [
    selectedSpecialistIds,
    selectedModes,
    selectedStatuses,
    calendarDateRange,
    refreshKey,
  ]);

  // La API comparte estos eventos con otros calendarios; la presentacion se adapta aqui.
  useEffect(() => {
    if (!calendarDateRange || !canViewAvailability || !showAvailability) {
      return;
    }
    let cancelled = false;
    availabilityService
      .getCalendarEvents({
        start: normalizeCalendarDateTime(calendarDateRange.start),
        end: normalizeCalendarDateTime(calendarDateRange.end),
        specialistIds: selectedSpecialistIds,
        appointmentMode:
          selectedModes.length === 1 ? selectedModes[0] : undefined,
      })
      .then((data) => {
        if (cancelled) return;
        setAvailabilityEvents(data);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [
    calendarDateRange,
    selectedSpecialistIds,
    selectedModes,
    canViewAvailability,
    showAvailability,
    refreshKey,
  ]);

  const visibleSpecialists = useMemo(
    () =>
      specialists.filter(
        (specialist) =>
          selectedSpecialistIds.length === 0 ||
          selectedSpecialistIds.includes(String(specialist.id)),
      ),
    [specialists, selectedSpecialistIds],
  );

  const specialistAvailabilityEvents = useMemo<EventInput[]>(
    () =>
      availabilityEvents.map((event) => {
        const specialist = specialists.find(
          (item) =>
            String(item.id) === String(event.extendedProps.specialistId),
        );
        const color = specialist?.agendaColor ?? "#4C6EF5";
        const name = specialist
          ? specialist.shortName ||
            `${specialist.firstName} ${specialist.lastName}`.trim()
          : `Especialista ${event.extendedProps.specialistId}`;
        const blocked = event.extendedProps.type === "BLOCKED";
        return {
          ...event,
          id: `availability-${event.id}`,
          // El color ya indica disponibilidad; solo el bloqueo necesita texto.
          title: `${name} ${blocked ? "· Bloqueado" : "· Disponible"}`,
          display: "background",
          editable: false,
          backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)`,
          borderColor: color,
          textColor: "var(--mantine-color-dimmed)",
          classNames: [
            "fc-specialist-availability",
            ...(blocked ? ["fc-specialist-availability-blocked"] : []),
          ],
          extendedProps: {
            ...event.extendedProps,
            specialistAvailability: true,
          },
        };
      }),
    [availabilityEvents, specialists],
  );

  const availabilityVisible = canViewAvailability && showAvailability;
  const isMonthView = viewType.startsWith("dayGrid");
  // Vista detallada (un carril por especialista) solo cuando los carriles son legibles.
  const detailedView =
    viewType === "timeGridDay" ||
    visibleSpecialists.length <= MAX_DETAILED_SPECIALISTS;
  const summaryView = !isMonthView && !detailedView;

  // Citas vigentes (no canceladas) que ocupan al especialista en el resumen.
  const busyIntervals = useMemo<BusyInterval[]>(
    () =>
      appointments
        .filter(
          (apt) => apt.status !== "CANCELLED" && apt.specialist?.id != null,
        )
        .map((apt) => ({
          specialistId: String(apt.specialist?.id),
          start: apt.appointmentStartDate,
          end: apt.appointmentEndDate,
        })),
    [appointments],
  );

  const availabilitySegments = useMemo(
    () =>
      availabilityVisible
        ? aggregateAvailability(availabilityEvents, busyIntervals)
        : [],
    [availabilityVisible, availabilityEvents, busyIntervals],
  );
  const availableByDay = useMemo(
    () => countAvailableByDay(availabilitySegments),
    [availabilitySegments],
  );
  const availabilityTotal = Math.max(
    visibleSpecialists.length,
    ...availabilitySegments.map((segment) => segment.specialistIds.length),
  );

  const summaryEvents = useMemo<EventInput[]>(
    () =>
      availabilitySegments.map((segment) => ({
        id: `availability-summary-${segment.id}`,
        start: segment.start,
        end: segment.end,
        display: "background",
        editable: false,
        classNames: [
          "fc-availability-summary",
          `fc-availability-level-${availabilityLevel(segment.specialistIds.length, availabilityTotal)}`,
        ],
        extendedProps: { availabilitySummary: segment },
      })),
    [availabilitySegments, availabilityTotal],
  );

  // Cada especialista ocupa un carril; sus citas se dividen en subcolumnas dentro de el.
  const combinedEvents = useMemo<EventInput[]>(() => {
    // Mes: la disponibilidad se resume en la celda del día (dayCellContent).
    if (isMonthView) return events;
    // Vista resumida: una franja agregada y las citas con el reparto propio de FullCalendar.
    if (summaryView) return [...summaryEvents, ...events];
    const availability = availabilityVisible
      ? subtractAppointmentsFromAvailability(
          specialistAvailabilityEvents,
          events,
        )
      : [];
    const visibleIds = visibleSpecialists.map((specialist) =>
      String(specialist.id),
    );
    // Los carriles se calculan por dia: solo ocupan espacio quienes tienen eventos ese dia.
    const specialistsByDay = new Map<string, Set<string>>();
    [...availability, ...events].forEach((event) => {
      const day = toDayKey(event.start);
      const ids = specialistsByDay.get(day) ?? new Set<string>();
      ids.add(getEventSpecialistId(event));
      specialistsByDay.set(day, ids);
    });
    const lanesByDay = new Map<string, string[]>();
    specialistsByDay.forEach((ids, day) =>
      lanesByDay.set(day, [
        ...visibleIds.filter((id) => ids.has(id)),
        ...[...ids].filter((id) => !visibleIds.includes(id)),
      ]),
    );

    const appointmentColumns = new Map<EventInput, OverlapColumn>();
    lanesByDay.forEach((laneIds, day) =>
      laneIds.forEach((id) =>
        assignOverlapColumns(
          events.filter(
            (event) =>
              getEventSpecialistId(event) === id &&
              toDayKey(event.start) === day,
          ),
        ).forEach((column, event) => appointmentColumns.set(event, column)),
      ),
    );

    const placeInLane = (event: EventInput) => {
      const laneIds = lanesByDay.get(toDayKey(event.start)) ?? [];
      return withCalendarLane(
        event,
        laneIds.indexOf(getEventSpecialistId(event)),
        laneIds.length,
        appointmentColumns.get(event),
      );
    };

    return [...availability.map(placeInLane), ...events.map(placeInLane)];
  }, [
    specialistAvailabilityEvents,
    summaryEvents,
    events,
    visibleSpecialists,
    availabilityVisible,
    isMonthView,
    summaryView,
  ]);

  function openAvailabilityPopover(
    segment: AvailabilitySegment,
    x: number,
    y: number,
  ) {
    setAvailabilityTarget({ segment, x, y });
  }

  const closeAvailabilityPopover = useCallback(
    () => setAvailabilityTarget(null),
    [],
  );

  function handleScheduleFromAvailability(
    specialistId: string,
    start: Date,
    end: Date,
  ) {
    setAvailabilityTarget(null);
    if (!canScheduleAppointments) return;
    setEditingAppointmentId(null);
    setEditingLocation(null);
    setCreateFormData(() => ({
      ...EMPTY_CREATE_FORM,
      specialistId,
      appointmentStartDate: formatToDateTime(start),
      appointmentEndDate: formatToDateTime(end),
    }));
    setIsCreateModalOpen(true);
  }

  function handleSelectRange(selection: DateSelectArg) {
    if (!canScheduleAppointments) {
      selection.view.calendar.unselect();
      return;
    }
    setEditingAppointmentId(null);
    setEditingLocation(null);
    selection.view.calendar.unselect();
    const end = selection.allDay
      ? new Date(selection.start.getTime() + 60 * 60 * 1000)
      : selection.end;
    setCreateFormData(() => ({
      ...EMPTY_CREATE_FORM,
      specialistId:
        selectedSpecialistIds.length === 1 ? selectedSpecialistIds[0] : "",
      appointmentStartDate: formatToDateTime(selection.start),
      appointmentEndDate: formatToDateTime(end),
    }));
    setIsCreateModalOpen(true);
  }

  function handleDatesSet(datesInfo: DatesSetArg) {
    setViewType(datesInfo.view.type);
    setAvailabilityTarget(null);
    setCalendarDateRange((prev) => {
      const newRange = calculateDateRange(datesInfo, prev);
      return newRange ?? prev;
    });
  }

  function handleEventClick(clickInfo: EventClickArg) {
    const appointment = clickInfo.event.extendedProps?.["fullAppointment"] as
      | Appointment
      | undefined;
    if (appointment) {
      setSelectedAppointment(appointment);
      setIsViewModalOpen(true);
    }
  }

  function handleOpenCreateModal() {
    if (!canScheduleAppointments) return;
    setEditingAppointmentId(null);
    setEditingLocation(null);
    const nextAvailableHourStart = getNextAvailableHourOfDay(new Date());
    const nextAvailableHourEnd = new Date(nextAvailableHourStart);
    nextAvailableHourEnd.setHours(nextAvailableHourEnd.getHours() + 1);
    setCreateFormData(() => ({
      ...EMPTY_CREATE_FORM,
      specialistId:
        selectedSpecialistIds.length === 1 ? selectedSpecialistIds[0] : "",
      appointmentStartDate: formatToDateTime(nextAvailableHourStart),
      appointmentEndDate: formatToDateTime(nextAvailableHourEnd),
    }));
    setIsCreateModalOpen(true);
  }

  function handleEditAppointment(appointment: Appointment) {
    setEditingAppointmentId(appointment.id);
    setEditingLocation(
      appointment.locationHall
        ? {
            id: Number(appointment.locationHall.id),
            locationId: appointment.locationHall.locationId,
            name: appointment.locationHall.name ?? "Sede",
            hallName: appointment.locationHall.hallName ?? "",
          }
        : null,
    );
    setCreateFormData({
      ...EMPTY_CREATE_FORM,
      patientId: String(appointment.patient?.id ?? ""),
      patientLabel:
        `${appointment.patient?.firstName ?? ""} ${appointment.patient?.lastName ?? ""}`.trim(),
      specialistId: String(appointment.specialist?.id ?? ""),
      locationHallId: String(appointment.locationHall?.id ?? ""),
      appointmentMode: appointment.appointmentMode,
      appointmentStartDate: formatToDateTime(
        new Date(appointment.appointmentStartDate),
      ),
      appointmentEndDate: formatToDateTime(
        new Date(appointment.appointmentEndDate),
      ),
      feeAmount:
        appointment.feeAmount == null
          ? ""
          : Number(appointment.feeAmount).toFixed(2),
      currencyCode: appointment.currencyCode ?? "",
      notes: appointment.notes ?? "",
      paidIndicator: appointment.paidIndicator ?? false,
      purchaseId:
        appointment.purchaseId == null ? "" : String(appointment.purchaseId),
      sessionNumber:
        appointment.sessionNumber == null
          ? ""
          : String(appointment.sessionNumber),
      initialPurchaseId:
        appointment.purchaseId == null ? "" : String(appointment.purchaseId),
      initialSessionNumber:
        appointment.sessionNumber == null
          ? ""
          : String(appointment.sessionNumber),
      legacyPlan:
        appointment.plan?.id != null && appointment.purchaseId == null,
      serviceId:
        appointment.serviceId == null ? "" : String(appointment.serviceId),
      initialServiceId:
        appointment.serviceId == null ? "" : String(appointment.serviceId),
      initialServiceName: appointment.serviceName ?? "",
      initialAppointmentMode: appointment.appointmentMode,
      initialFeeAmount: appointment.feeAmount ?? "",
    });
    setIsViewModalOpen(false);
    setSelectedAppointment(null);
    setIsCreateModalOpen(true);
  }

  function handleSaveAppointment(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (savingAppointment) return;
    if (!editingAppointmentId && !canScheduleAppointments) {
      toast.error("No tienes permiso para agendar citas.");
      return;
    }
    const f = createFormData;

    if (!f.patientId) {
      toast.error("Selecciona un paciente");
      return;
    }
    if (new Date(f.appointmentEndDate) <= new Date(f.appointmentStartDate)) {
      toast.error("La fecha de fin debe ser posterior al inicio");
      return;
    }

    const request: CreateAppointmentRequest = {
      specialistId: f.specialistId,
      locationHallId: f.locationHallId || undefined,
      appointmentMode: f.appointmentMode,
      appointmentStartDate: normalizeCalendarDateTime(f.appointmentStartDate),
      appointmentEndDate: normalizeCalendarDateTime(f.appointmentEndDate),
      feeAmount:
        editingAppointmentId &&
        f.initialFeeAmount &&
        f.serviceId === f.initialServiceId &&
        f.appointmentMode === f.initialAppointmentMode &&
        Number(f.feeAmount) === Number(Number(f.initialFeeAmount).toFixed(2))
          ? f.initialFeeAmount
          : String(f.feeAmount),
      currencyCode: f.currencyCode,
      notes: f.notes || undefined,
      serviceId: f.serviceId || null,
      serviceSelectionSpecified: true,
      paidIndicator: f.paidIndicator,
      ...(!f.legacyPlan && {
        planSelectionSpecified: true,
        purchaseId: f.purchaseId || null,
        sessionNumber: f.purchaseId ? Number(f.sessionNumber) : null,
      }),
    };
    setSavingAppointment(true);
    const save = editingAppointmentId
      ? appointmentService.update(editingAppointmentId, request)
      : appointmentService.create(f.patientId, request);
    save
      .then(() => {
        toast.success(
          editingAppointmentId
            ? "Cita actualizada satisfactoriamente"
            : "Cita creada satisfactoriamente",
        );
        setIsCreateModalOpen(false);
        setCreateFormData(EMPTY_CREATE_FORM);
        setEditingAppointmentId(null);
        setEditingLocation(null);
        setRefreshKey((k) => k + 1);
      })
      .catch((err: Error) => {
        toast.error(err.message);
      })
      .finally(() => setSavingAppointment(false));
  }

  const specialistOptions = specialists.map((s) => ({
    value: String(s.id),
    label: `${s.firstName} ${s.lastName}`,
  }));
  const pendingClosure = appointments.filter(
    (appointment) =>
      (appointment.status === "SCHEDULED" ||
        appointment.status === "CONFIRMED") &&
      new Date(appointment.appointmentEndDate).getTime() <= now &&
      appointment.allowedActions.some(
        (action) => action === "COMPLETE" || action === "NO_SHOW",
      ),
  );

  return (
    <Stack gap="lg">
      {error && (
        <Alert title="Error" color="red" onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      {/* Filters */}
      <Paper p="md" radius="md" bg="var(--surface)">
        <Group grow mb="md">
          {isAdmin && (
            <MultiSelect
              label="Especialistas"
              className="text-field"
              placeholder="Selecciona especialistas"
              data={specialistOptions}
              value={selectedSpecialistIds}
              onChange={setSelectedSpecialistIds}
              searchable
              clearable
            />
          )}

          <MultiSelect
            label="Modalidad de sesión"
            className="text-field"
            placeholder="Selecciona modalidad de sesión"
            data={[
              { value: "ONLINE", label: "Virtual" },
              { value: "INPERSON", label: "Presencial" },
            ]}
            value={selectedModes}
            onChange={(value) => setSelectedModes(value as AppointmentMode[])}
            clearable
          />
          <MultiSelect
            label="Estados"
            className="text-field"
            placeholder="Selecciona estados"
            data={Object.entries(APPOINTMENT_STATUSES).map(([value, item]) => ({
              value,
              label: item.label,
            }))}
            value={selectedStatuses}
            onChange={(values) =>
              setSelectedStatuses(values as AppointmentStatus[])
            }
          />
        </Group>
        <Group justify="space-between" gap="sm" wrap="wrap">
          {canViewAvailability && (
            <Switch
              label="Mostrar disponibilidad y bloqueos"
              checked={showAvailability}
              onChange={(event) =>
                setShowAvailability(event.currentTarget.checked)
              }
            />
          )}
          <Button
            variant="subtle"
            size="xs"
            leftSection={<IconHelpCircle size={16} />}
            onClick={() => setShowCalendarHelp(true)}
          >
            Ayuda del calendario
          </Button>
        </Group>
        {availabilityVisible && summaryView && (
          <Text size="xs" c="dimmed" mt="xs">
            Vista resumida de disponibilidad. Filtra hasta{" "}
            {MAX_DETAILED_SPECIALISTS} especialistas o usa la vista Día para ver
            cada agenda.
          </Text>
        )}
      </Paper>
      <Modal
        opened={showCalendarHelp}
        onClose={() => setShowCalendarHelp(false)}
        title="Ayuda del calendario"
        size="lg"
      >
        <Stack gap="lg">
          <Stack gap="xs">
            <Text fw={600}>Estados de las citas</Text>
            <Group gap="xs">
              {Object.entries(APPOINTMENT_STATUSES).map(([value, item]) => (
                <Badge key={value} variant="light" color={item.color}>
                  {item.marker} {item.label}
                </Badge>
              ))}
            </Group>
            <Text size="sm" c="dimmed">
              Las citas canceladas se consideran eliminadas. Selecciona
              «Cancelada» en Estados para consultarlas.
            </Text>
          </Stack>
          {canViewAvailability && (
            <Stack gap="xs">
              <Text fw={600}>Disponibilidad y colores de agendas</Text>
              <Text size="sm" c="dimmed">
                Cada color identifica la agenda de un especialista según los
                filtros seleccionados.
              </Text>
              <AvailabilityLegend
                specialists={visibleSpecialists}
                summary={summaryView}
              />
            </Stack>
          )}
          <Group justify="flex-end">
            <Button
              variant="default"
              onClick={() => setShowCalendarHelp(false)}
            >
              Cerrar
            </Button>
          </Group>
        </Stack>
      </Modal>
      {pendingClosure.length > 0 && (
        <Paper p="md" radius="md" withBorder>
          <Stack gap="sm">
            <Text fw={600}>
              Citas por cerrar en el período visible ({pendingClosure.length})
            </Text>
            {pendingClosure.map((appointment) => (
              <Group key={appointment.id} justify="space-between">
                <Text size="sm">
                  {new Date(appointment.appointmentStartDate).toLocaleString()}{" "}
                  · {appointment.patient?.firstName}{" "}
                  {appointment.patient?.lastName}
                </Text>
                <Button
                  size="xs"
                  variant="light"
                  onClick={() => {
                    setSelectedAppointment(appointment);
                    setIsViewModalOpen(true);
                  }}
                >
                  Resolver cita
                </Button>
              </Group>
            ))}
          </Stack>
        </Paper>
      )}

      {/* Calendar */}
      {/* No desmontar el calendario: perderia la vista activa y re-dispararia datesSet */}
      {
        <Paper p="md" radius="md" pos="relative" style={{ overflow: "auto" }}>
          <LoadingOverlay
            visible={loading}
            loaderProps={{ children: <Loader /> }}
          />
          <div
            ref={calendarSizeRef}
            className={[
              "appointments-calendar",
              summaryView && "appointments-calendar--summary",
              // La franja lateral solo se reserva si hay disponibilidad que mostrar.
              summaryView &&
                availabilityVisible &&
                "appointments-calendar--availability-strip",
              !summaryView && !isMonthView && "appointments-calendar--lanes",
            ]
              .filter(Boolean)
              .join(" ")}
            style={{ minHeight: "600px" }}
          >
            <FullCalendar
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
              initialView="timeGridWeek"
              headerToolbar={{
                left: "prev,next today",
                center: "title",
                right: `dayGridMonth,timeGridWeek,timeGridDay${canScheduleAppointments ? " scheduleAppointment" : ""}`,
              }}
              customButtons={{
                scheduleAppointment: {
                  text: "Agendar cita",
                  click: handleOpenCreateModal,
                },
              }}
              buttonText={{
                today: "Hoy",
                month: "Mes",
                week: "Semana",
                day: "Día",
              }}
              locale={esLocale}
              views={{
                dayGridMonth: {
                  dayMaxEvents:
                    calendarWidth > 0 && calendarWidth < 850 ? 3 : 4,
                  moreLinkClick: "popover",
                },
                // Solo la semana resumida limita citas en paralelo (el resto va a "+N más").
                // Se acota a timeGridWeek y siempre con valor definido: un undefined no
                // limpia la opción al cambiar de vista y la vista Día heredaba el límite,
                // ocultando citas que deben ir en el carril de su especialista.
                timeGridWeek: {
                  eventMaxStack: summaryView
                    ? calendarWidth >= 1400
                      ? 3
                      : 2
                    : UNLIMITED_EVENT_STACK,
                },
              }}
              moreLinkContent={({ num }) => `+${num} más`}
              // Citas cruzadas lado a lado con el mismo ancho (sin cascada superpuesta);
              // "+N más" ocupa su propia columna. Los carriles no se ven afectados
              // porque fijan su posicion por CSS.
              slotEventOverlap={false}
              dayCellContent={(arg) => {
                const count = isMonthView
                  ? availableByDay.get(dayKeyOf(arg.date))
                  : undefined;
                return (
                  <>
                    {count ? (
                      <span
                        className="fc-day-availability-count"
                        title={`${count} ${count === 1 ? "especialista disponible" : "especialistas disponibles"}`}
                      >
                        {count} disp.
                      </span>
                    ) : null}
                    <span>{arg.dayNumberText}</span>
                  </>
                );
              }}
              firstDay={1}
              allDaySlot={false}
              slotMinTime="08:00:00"
              slotMaxTime="24:00:00"
              height="auto"
              events={combinedEvents}
              selectMirror={true}
              nowIndicator
              selectable={canScheduleAppointments}
              select={handleSelectRange}
              datesSet={handleDatesSet}
              eventClick={handleEventClick}
              displayEventEnd
              eventTimeFormat={{
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              }}
              eventContent={(info) => {
                const summary = info.event.extendedProps.availabilitySummary as
                  | AvailabilitySegment
                  | undefined;
                if (summary) {
                  const count = summary.specialistIds.length;
                  return (
                    <button
                      type="button"
                      className="availability-summary-badge"
                      aria-label={`${count} ${count === 1 ? "especialista disponible" : "especialistas disponibles"}, ver detalle`}
                      ref={isolateFromCalendarPointer}
                      onClick={(event) => {
                        event.stopPropagation();
                        openAvailabilityPopover(
                          summary,
                          event.clientX,
                          event.clientY,
                        );
                      }}
                    >
                      {count} disp.
                    </button>
                  );
                }
                if (info.event.extendedProps.specialistAvailability) {
                  return (
                    <div
                      className="specialist-availability-content"
                      ref={(element) => syncCalendarLane(element, info.event)}
                      title={[
                        info.event.title,
                        info.timeText,
                        info.event.extendedProps.reason as string | undefined,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    >
                      <span>{info.event.title}</span>
                      <span className="specialist-availability-time">
                        {info.timeText}
                      </span>
                      {info.event.extendedProps.reason && (
                        <span>{String(info.event.extendedProps.reason)}</span>
                      )}
                    </div>
                  );
                }
                const appointment = info.event.extendedProps.fullAppointment as
                  | Appointment
                  | undefined;
                if (!appointment) return;
                const online = appointment.appointmentMode === "ONLINE";
                const status = APPOINTMENT_STATUSES[appointment.status];
                // En la vista resumida la tarjeta es angosta: nombre y primera inicial del apellido.
                const lastInitial = appointment.patient?.lastName
                  ?.trim()
                  .charAt(0);
                const displayName =
                  summaryView && appointment.patient?.firstName
                    ? `${appointment.patient.firstName.trim().split(/\s+/)[0]}${lastInitial ? ` ${lastInitial}.` : ""}`
                    : info.event.title;
                return (
                  <div
                    className="appointment-content"
                    ref={(element) => syncCalendarLane(element, info.event)}
                    title={`${info.timeText} · ${info.event.title} · ${online ? "Virtual" : "Presencial"} · ${status.label}`}
                  >
                    <span className="appointment-time">{info.timeText}</span>
                    <span className="appointment-name">
                      <span
                        className="appointment-mode"
                        aria-label={online ? "Virtual" : "Presencial"}
                      >
                        {online ? "V" : "P"}
                      </span>{" "}
                      {displayName}
                    </span>
                    <span
                      className="appointment-status-label"
                      aria-label={status.label}
                    >
                      {status.marker}{" "}
                      <span className="appointment-status-text">
                        {status.label}
                      </span>
                    </span>
                  </div>
                );
              }}
            />
          </div>
        </Paper>
      }

      <AvailabilityPopover
        target={availabilityTarget}
        specialists={specialists}
        canSchedule={canScheduleAppointments}
        now={now}
        onClose={closeAvailabilityPopover}
        onSchedule={handleScheduleFromAvailability}
      />

      {/* View Appointment Modal */}
      {selectedAppointment && isViewModalOpen && (
        <AppointmentViewModal
          isAdmin={isAdmin}
          appointment={selectedAppointment}
          onEdit={() => handleEditAppointment(selectedAppointment)}
          onChanged={(updated) => {
            setSelectedAppointment(updated);
            setRefreshKey((k) => k + 1);
          }}
          onClose={() => {
            setIsViewModalOpen(false);
            setSelectedAppointment(null);
          }}
        />
      )}

      {/* Create Appointment Modal */}
      {isCreateModalOpen && (
        <CreateAppointmentModal
          key={editingAppointmentId ?? "create"}
          open={isCreateModalOpen}
          editing={editingAppointmentId !== null}
          saving={savingAppointment}
          specialists={specialists}
          locations={
            editingLocation &&
            !locations.some(
              (location) => String(location.id) === String(editingLocation.id),
            )
              ? [...locations, editingLocation]
              : locations
          }
          formData={createFormData}
          onFormDataChange={setCreateFormData}
          onClose={() => {
            if (savingAppointment) return;
            setIsCreateModalOpen(false);
            setEditingAppointmentId(null);
            setEditingLocation(null);
            setCreateFormData(EMPTY_CREATE_FORM);
          }}
          onSubmit={handleSaveAppointment}
        />
      )}
    </Stack>
  );
}

export interface AppointmentViewModalProps {
  isAdmin: boolean;
  appointment: Appointment;
  onClose: () => void;
  onEdit: () => void;
  onChanged: (appointment: Appointment) => void;
}

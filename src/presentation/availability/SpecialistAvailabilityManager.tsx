import { useState } from "react";
import { Stack, Tabs } from "@mantine/core";
import { useToast, type ToastSeverity } from "../../components/feedback/feedbackContext";
import type { LocationHallOption } from "../../data/http/locationsApi";
import type { AvailabilityExceptionRequest } from "../../types/availability";
import { locationService } from "../../services/locationService";
import { availabilityService } from "../../services/availabilityService";
import { useOnceEffect } from "../../hooks/useOnceEffect";
import { WeeklyScheduleEditor } from "./WeeklyScheduleEditor";
import { AvailabilityExceptionsPanel } from "./AvailabilityExceptionsPanel";
import { SpecialistAvailabilityCalendar } from "./SpecialistAvailabilityCalendar";
import {
  AvailabilityExceptionModal,
  type AvailabilityExceptionFormDefaults,
} from "./AvailabilityExceptionModal";
import { addDays, toDateInput, toDateTimeInput } from "./availabilityUi";
import { SectionNavigation } from "../../components/SectionNavigation";

export function SpecialistAvailabilityManager({
  specialistId,
  compactNavigation = false,
}: {
  specialistId: string;
  compactNavigation?: boolean;
}) {
  const [locations, setLocations] = useState<LocationHallOption[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const toast = useToast();
  const [quickDefaults, setQuickDefaults] =
    useState<Partial<AvailabilityExceptionFormDefaults> | null>(null);
  const [quickKey, setQuickKey] = useState(0);

  useOnceEffect(() => {
    locationService
      .getAll()
      .then(setLocations)
      .catch((err: Error) => toast.error(err.message));
  });

  const notify = (message: string, severity: ToastSeverity) =>
    toast[severity](message);
  const refresh = () => setRefreshKey((key) => key + 1);

  function handleCalendarSelect(start: Date, end: Date, allDay: boolean) {
    setQuickDefaults(
      allDay
        ? {
            allDay: true,
            startDate: toDateInput(start),
            endDate: toDateInput(addDays(end, -1)),
          }
        : {
            allDay: false,
            startDateTime: toDateTimeInput(start),
            endDateTime: toDateTimeInput(end),
          },
    );
    setQuickKey((key) => key + 1);
  }

  async function handleQuickSubmit(request: AvailabilityExceptionRequest) {
    const saved = await availabilityService.saveException(
      specialistId,
      request,
    );
    setQuickDefaults(null);
    refresh();
    notify(
      saved.type === "BLOCKED" && saved.overlappingAppointments > 0
        ? `Bloqueo guardado. Hay ${saved.overlappingAppointments} cita(s) dentro de este periodo que debes reprogramar.`
        : "Excepción guardada",
      saved.type === "BLOCKED" && saved.overlappingAppointments > 0
        ? "warning"
        : "success",
    );
  }

  return (
    <Stack gap="md">
      <SectionNavigation
        label="Secciones de disponibilidad"
        defaultValue="schedule"
        compact={compactNavigation}
        sections={[
          { value: "schedule", label: "Horario semanal" },
          { value: "exceptions", label: "Excepciones" },
          { value: "calendar", label: "Calendario" },
        ]}
      >

        <Tabs.Panel value="schedule" pt="md">
          <WeeklyScheduleEditor
            specialistId={specialistId}
            locations={locations}
            onSaved={refresh}
            onNotify={notify}
          />
        </Tabs.Panel>
        <Tabs.Panel value="exceptions" pt="md">
          <AvailabilityExceptionsPanel
            specialistId={specialistId}
            locations={locations}
            onChanged={refresh}
            onNotify={notify}
          />
        </Tabs.Panel>
        <Tabs.Panel value="calendar" pt="md">
          <SpecialistAvailabilityCalendar
            specialistId={specialistId}
            refreshKey={refreshKey}
            onSelectRange={handleCalendarSelect}
          />
        </Tabs.Panel>
      </SectionNavigation>

      {quickDefaults && (
        <AvailabilityExceptionModal
          key={quickKey}
          opened
          defaults={quickDefaults}
          locations={locations}
          onClose={() => setQuickDefaults(null)}
          onSubmit={handleQuickSubmit}
        />
      )}
    </Stack>
  );
}

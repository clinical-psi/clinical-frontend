import { get, post, del, patch, put, putForm } from "./httpClient";
import type { CurrencyCode } from "./plansApi";
import type {
  Specialist,
  SpecialistAppointment,
} from "../../types/get-specialist";
import type { CreateSpecialistRequest } from "../../types/create-specialist";
import type { PatientPage } from "../../types/get-patient";

export type { Specialist, PatientPage };

export type SpecialistAccessStatus = "NONE" | "PENDING" | "EXPIRED" | "CANCELLED" | "ACTIVE" | "REVOKED" | "ACCOUNT_DISABLED";
export type SpecialistAccess = {
  status: SpecialistAccessStatus; email: string | null; expiresAt: string | null; userId: number | null;
};
export type SelfSpecialist = { id: number | null; status: SpecialistAccessStatus | "INACTIVE" };
export type GoogleCalendarConnection = {
  available: boolean;
  status: "DISCONNECTED" | "CONNECTED" | "NEEDS_RECONNECT";
  googleEmail: string | null;
  calendarName: string | null;
  connectedAt: string | null;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  calendarId: string | null;
  destinationSelected: boolean;
  requiresPermissionReset: boolean;
  recreationPending: boolean;
  totalAppointments: number;
  pendingAppointments: number;
};
export type SpecialistAccessAction = "invite" | "resend" | "cancel" | "revoke" | "restore";
export type CompensationMode = "PER_SESSION" | "MONTHLY" | "FORTNIGHTLY";
export type SpecialistCompensation = {
  mode: CompensationMode | null;
  amount: number | null;
  virtualSessionAmount: number | null;
  inpersonSessionAmount: number | null;
  currencyCode: CurrencyCode | null;
};
export type SpecialistCompensationInput = {
  currencyCode: CurrencyCode;
} & (
  | { mode: "PER_SESSION"; virtualSessionAmount: string; inpersonSessionAmount: string }
  | { mode: "MONTHLY" | "FORTNIGHTLY"; amount: string }
);

export type SpecialistConfigurationRequest = {
  agendaColor: string;
  notifyOnAppointment: boolean;
  canScheduleAppointments?: boolean;
};

export const specialistsApi = {
  getCompensation: (id: string) =>
    get<SpecialistCompensation>(`/specialists/${id}/compensation`),
  updateCompensation: (id: string, input: SpecialistCompensationInput) =>
    put<SpecialistCompensation>(`/specialists/${id}/compensation`, input),
  updateConfiguration: (id: string, request: SpecialistConfigurationRequest) =>
    patch<Specialist>(`/specialists/${id}/configuration`, request),
  updateSchedulingPermission: (id: string, canScheduleAppointments: boolean) =>
    patch<Specialist>(`/specialists/${id}/scheduling-permission`, { canScheduleAppointments }),
  getSelfProfile: () => get<SelfSpecialist>("/specialists/me/profile"),
  activateSelf: () => post<{ id: number }>("/specialists/me/activate", {}),
  getAccess: (id: string) => get<SpecialistAccess>(`/specialists/${id}/access`),
  changeAccess: (id: string, action: SpecialistAccessAction, email?: string) =>
    post<SpecialistAccess>(`/specialists/${id}/access/${action}`, email ? { email } : {}),
  getGoogleCalendar: (id: string) =>
    get<GoogleCalendarConnection>(`/specialists/${id}/google-calendar`),
  startGoogleCalendarAuthorization: (id: string) =>
    post<{ authorizationUrl: string }>(`/specialists/${id}/google-calendar/authorization`, {}),
  syncGoogleCalendar: (id: string) => post<void>(`/specialists/${id}/google-calendar/sync`, {}),
  disconnectGoogleCalendar: (id: string) => del(`/specialists/${id}/google-calendar`),
  getById: async (specialistId: string) => {
    return get<Specialist>(`/specialists/${specialistId}`);
  },

  getMyPatients: async (q: string, page = 0, size = 10) => {
    return get<PatientPage>("/specialists/me/patients", { page, size, q });
  },

  list: async () => {
    return get<Specialist[]>("/specialists");
  },

  create: async (specialist: CreateSpecialistRequest) => {
    return post<Specialist>("/specialists", specialist);
  },

  update: async (specialistId: string, specialist: CreateSpecialistRequest) => {
    return patch<Specialist>(`/specialists/${specialistId}`, specialist);
  },

  updateAgendaColor: async (specialistId: string, agendaColor: string) => {
    return patch<Specialist>(`/specialists/${specialistId}/agenda-color`, { agendaColor });
  },

  deactivate: async (specialistId: string) => {
    return del(`/specialists/${specialistId}/deactivate`);
  },

  uploadPhoto: async (specialistId: string, file: File): Promise<void> => {
    const formData = new FormData();
    formData.append("file", file);
    await putForm(`/specialists/${specialistId}/photo`, formData);
  },

  getAppointmentsBySpecialistId: async (
    specialistId: string,
    startDate: string,
    endDate: string,
  ) => {
    return get<SpecialistAppointment[]>(
      `/specialists/${specialistId}/appointments`,
      { startDate, endDate },
    );
  },

  deleteAppointmentBySpecialistId: async (
    specialistId: string,
    appointmentId: string,
  ): Promise<void> => {
    await del(`/specialists/${specialistId}/appointments/${appointmentId}`);
  },
};

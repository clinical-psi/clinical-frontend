import { get, post, put, patch } from "./httpClient";

export type AppointmentMode = "ONLINE" | "INPERSON";
export type AppointmentStatus = "SCHEDULED" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
export type AppointmentAction = "CONFIRM" | "CANCEL" | "COMPLETE" | "NO_SHOW" | "EDIT" | "UPDATE_PAYMENT";
export type AppointmentStatusAction = Exclude<AppointmentAction, "EDIT" | "UPDATE_PAYMENT">;
export type CancellationReason = "PATIENT_REQUEST" | "SPECIALIST_UNAVAILABLE" | "CLINIC_DECISION" | "RESCHEDULED" | "OTHER";
export type CancellationRequester = "PATIENT" | "SPECIALIST" | "CLINIC";
export type AppointmentTransition = {
  reasonCode?: CancellationReason;
  requestedBy?: CancellationRequester;
  note?: string;
};
export type AppointmentHistory = AppointmentTransition & {
  id: number;
  fromStatus: AppointmentStatus;
  toStatus: AppointmentStatus;
  actorName: string;
  createdAt: string;
  fromPaid?: boolean;
  toPaid?: boolean;
  fromFeeAmount?: number;
  toFeeAmount?: number;
  feeCurrencyCode?: string;
  financialChange?: boolean;
  visibleCostChanges?: string;
};
export type AppointmentCosts = {
  spaceHourlyRate?: number;
  spaceCost?: number;
  spaceCurrency?: string;
  spaceSource?: "ROOM" | "LOCATION" | "MANUAL" | "NONE";
  compensationMode?: "PER_SESSION" | "MONTHLY" | "FORTNIGHTLY";
  commissionCost?: number;
  commissionCurrency?: string;
};
export type AppointmentAmounts = {
  costs: AppointmentCosts;
  usesCurrentDefaults: boolean;
  version: number;
  costSignature: string;
  feeAmount?: number;
  paidIndicator?: boolean;
  currencyCode?: string;
  packageVisit: boolean;
};
export type UpdateAppointmentAmounts = {
  paid?: boolean;
  feeAmount?: string;
  spaceCost?: string;
  commissionCost?: string;
  version: number;
  costSignature: string;
};
export type MeetLink = {
  status: "READY" | "PENDING" | "NOT_CONNECTED" | "NOT_SYNCED" | "FAILED" | "UNAVAILABLE";
  url?: string;
};

export type Appointment = {
  status: AppointmentStatus;
  allowedActions: AppointmentAction[];
  id: string;
  appointmentStartDate: string;
  appointmentEndDate: string;
  notes?: string;
  patient?: {
    id: string;
    firstName?: string;
    lastName?: string;
  };
  specialist?: {
    id: string;
    firstName?: string;
    lastName?: string;
    shortName?: string;
    agendaColor?: string;
  };
  appointmentMode: AppointmentMode;
  feeAmount?: string;
  currencyCode?: string;
  paidIndicator?: boolean;
  purchaseId?: string | number | null;
  sessionNumber?: number | null;
  serviceId?: string | number | null;
  serviceName?: string | null;
  packageName?: string | null;
  packageNumber?: number | null;
  plan?: { id?: string | number | null } | null;
  locationHall?: {
    id: string;
    locationId: number;
    name?: string;
    hallName?: string;
    address?: string;
    appointmentMode: AppointmentMode;
  };
};

export type FilterAppointmentsRequest = {
  statuses?: AppointmentStatus[];
  startDate: string;
  endDate: string;
  specialistIds: string[];
  appointmentModes: AppointmentMode[];
};

export type CreateAppointmentRequest = {
  specialistId: string;
  locationHallId?: string;
  appointmentMode: AppointmentMode;
  appointmentStartDate: string;
  appointmentEndDate: string;
  feeAmount: string;
  currencyCode: string;
  notes?: string;
  paidIndicator: boolean;
  planSelectionSpecified?: boolean;
  purchaseId?: string | number | null;
  sessionNumber?: number | null;
  serviceId?: string | number | null;
  serviceSelectionSpecified?: boolean;
};

export const appointmentsApi = {
  update: async (appointmentId: string, request: CreateAppointmentRequest) => {
    return put<Appointment>(`/appointments/${appointmentId}`, request);
  },

  create: async (patientId: string, request: CreateAppointmentRequest) => {
    return post<Appointment>(`/patients/${patientId}/appointments`, request);
  },

  getByFilters: async (request: FilterAppointmentsRequest) => {
    return post<Appointment[]>("/appointments/browse", request);
  },

  amounts: (appointmentId: string) => get<AppointmentAmounts>(`/appointments/${appointmentId}/amounts`),
  updatePayment: (appointmentId: string, request: UpdateAppointmentAmounts) =>
    patch<Appointment>(`/appointments/${appointmentId}/payment`, request),
  transition: (appointmentId: string, action: AppointmentStatusAction, request: AppointmentTransition = {}) => {
    const paths = { CONFIRM: "confirm", CANCEL: "cancel", COMPLETE: "complete", NO_SHOW: "no-show" };
    return post<Appointment>(`/appointments/${appointmentId}/${paths[action]}`, request);
  },
  history: (appointmentId: string) => get<AppointmentHistory[]>(`/appointments/${appointmentId}/history`),
  meetLink: (appointmentId: string) => get<MeetLink>(`/appointments/${appointmentId}/meet-link`),
};

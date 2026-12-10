import { get, post, put } from "./httpClient";
import type { AppointmentMode } from "./appointmentsApi";
import type { CurrencyCode } from "./plansApi";

export type ClinicService = {
  id: number;
  name: string;
  virtualEnabled: boolean;
  inpersonEnabled: boolean;
  virtualAmount?: number | null;
  inpersonAmount?: number | null;
  currencyCode: CurrencyCode;
  active: boolean;
};

export type WriteClinicService = Omit<ClinicService, "id" | "virtualAmount" | "inpersonAmount"> & {
  virtualAmount: string | null;
  inpersonAmount: string | null;
};

export function serviceEnabled(service: ClinicService, mode: AppointmentMode) {
  return mode === "ONLINE" ? service.virtualEnabled : service.inpersonEnabled;
}

export function serviceAmount(service: ClinicService, mode: AppointmentMode) {
  return mode === "ONLINE" ? service.virtualAmount : service.inpersonAmount;
}

export const clinicServicesApi = {
  list: () => get<ClinicService[]>("/clinic-services"),
  options: () => get<ClinicService[]>("/clinic-services/options"),
  create: (request: WriteClinicService) => post<ClinicService>("/clinic-services", request),
  update: (id: number, request: WriteClinicService) => put<ClinicService>(`/clinic-services/${id}`, request),
};

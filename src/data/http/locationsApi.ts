import { get, post, put, patch } from "./httpClient";
import type { AppointmentMode } from "./appointmentsApi";

export type LocationHallOption = {
  id: number;
  locationId: number;
  name: string;
  hallName: string;
  appointmentMode: AppointmentMode;
};

export type LocationCurrency = "PEN" | "USD" | "EUR";

export type LocationHall = {
  id: number;
  hallName: string;
  hourlyPrice: number | null;
  currencyCode: LocationCurrency;
  appointmentMode: AppointmentMode;
};

export type Location = {
  id: number;
  name: string;
  hourlyPrice: number | null;
  currencyCode: LocationCurrency;
  halls: LocationHall[];
  address: string;
  longitude: number | null;
  latitude: number | null;
  mapsLink: string | null;
  status: "ACTIVE" | "INACTIVE";
};

export type WriteLocationRequest = Pick<Location, "address" | "name" | "hourlyPrice" | "currencyCode"> & {
  applyPriceToAllHalls: boolean;
  halls: Array<Omit<LocationHall, "id"> & { id?: number }>;
};

export type LocationPage = {
  content: Location[];
  totalElements: number;
  totalPages: number;
  page: number;
  size: number;
};

export type LocationFilters = {
  q: string;
  page: number;
  size: number;
  status?: Location["status"];
};

export function formatLocationLabel(
  location: Pick<LocationHallOption, "name" | "hallName"> & Partial<Pick<LocationHallOption, "appointmentMode">>,
) {
  const name = [location.name, location.hallName].filter(Boolean).join(" - ");
  return location.appointmentMode
    ? `${name} (${location.appointmentMode === "ONLINE" ? "Virtual" : "Presencial"})`
    : name;
}

export const locationsApi = {
  listOptions: () => get<LocationHallOption[]>("/locations/options"),
  browse: (filters: LocationFilters) => get<LocationPage>("/locations/browse", filters),
  getById: (id: number) => get<Location>(`/locations/${id}`),
  create: (request: WriteLocationRequest) => post<Location>("/locations", request),
  update: (id: number, request: WriteLocationRequest) => put<Location>(`/locations/${id}`, request),
  deactivate: (id: number) => patch<void>(`/locations/${id}/deactivate`),
};

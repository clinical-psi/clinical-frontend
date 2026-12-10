import { get } from "./httpClient";

export type DashboardCurrency = {
  currency: string;
  revenue: number;
  specialistCost: number;
  hallCost: number;
  contribution?: number;
};
export type DashboardSpecialist = {
  id: number;
  name: string;
  sessions: number;
  warnings: string[];
  currencies: DashboardCurrency[];
};
export type Dashboard = { month: string; warnings: string[]; specialists: DashboardSpecialist[] };

export const dashboardApi = {
  get: (month: string) => get<Dashboard>("/dashboard", { month }),
  trend: (month: string, months: number) => get<Dashboard[]>("/dashboard/trend", { month, months }),
};

import { del, get, post, put, patch } from "./httpClient";

export type CurrencyCode = "PEN" | "USD" | "EUR";
export type PlanInput = {
  name: string;
  sessionCount: number;
  amount: string;
  currencyCode: CurrencyCode;
  active: boolean;
  serviceId: string | number | null;
};
export type Plan = Omit<PlanInput, "amount"> & { id: string | number; amount: string | number; serviceName?: string | null };
export type PurchasedPlan = Plan & {
  usedSessionNumbers: number[];
  allocatedAmount: string | number;
  unallocatedAmount: string | number;
  packageNumber: number;
  paid: boolean;
  priorSessionNumbers: number[];
  appointmentSessionNumbers: number[];
};
export type PurchaseSettings = { paid: boolean; priorSessionNumbers: number[] };

export const plansApi = {
  list: () => get<Plan[]>("/plans"),
  create: (input: PlanInput) => post<Plan>("/plans", input),
  update: (id: string | number, input: PlanInput) => put<Plan>(`/plans/${id}`, input),
  purchases: (patientId: string) => get<PurchasedPlan[]>(`/patients/${patientId}/purchased-plans`),
  purchase: (patientId: string, planId: string | number, settings: PurchaseSettings) =>
    post<PurchasedPlan>(`/patients/${patientId}/purchased-plans`, { planId, ...settings }),
  updatePurchase: (patientId: string, purchaseId: string | number, settings: PurchaseSettings) =>
    put<PurchasedPlan>(`/patients/${patientId}/purchased-plans/${purchaseId}`, settings),
  removePurchase: (patientId: string, purchaseId: string | number) =>
    del(`/patients/${patientId}/purchased-plans/${purchaseId}`),
  associateService: (patientId: string, purchaseId: string | number, serviceId: string | number) =>
    patch<PurchasedPlan>(`/patients/${patientId}/purchased-plans/${purchaseId}/service`, { serviceId }),
};

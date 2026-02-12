import useSWR from "swr";
import { reportsService } from "@/lib/firebase/services/reports.service";

// ---- Executive Summary ----

export function useExecutiveSummary() {
  return useSWR(
    "reports-executive-summary",
    () => reportsService.getExecutiveSummary(),
    { revalidateOnFocus: false, refreshInterval: 120000 }
  );
}

// ---- Policy ----

export function usePolicyTypeBreakdown() {
  return useSWR(
    "reports-policy-type",
    () => reportsService.getPolicyTypeBreakdown(),
    { revalidateOnFocus: false }
  );
}

export function usePolicyStatusBreakdown() {
  return useSWR(
    "reports-policy-status",
    () => reportsService.getPolicyStatusBreakdown(),
    { revalidateOnFocus: false }
  );
}

export function useMonthlyPoliciesCreated() {
  return useSWR(
    "reports-monthly-policies",
    () => reportsService.getMonthlyPoliciesCreated(),
    { revalidateOnFocus: false }
  );
}

export function useTopInsurers() {
  return useSWR(
    "reports-top-insurers",
    () => reportsService.getTopInsurers(),
    { revalidateOnFocus: false }
  );
}

export function usePolicyFinancials() {
  return useSWR(
    "reports-policy-financials",
    () => reportsService.getPolicyFinancials(),
    { revalidateOnFocus: false }
  );
}

// ---- Premium ----

export function useMonthlyPremiumCollection() {
  return useSWR(
    "reports-monthly-premium",
    () => reportsService.getMonthlyPremiumCollection(),
    { revalidateOnFocus: false }
  );
}

export function usePremiumCollectionRate() {
  return useSWR(
    "reports-premium-rate",
    () => reportsService.getPremiumCollectionRate(),
    { revalidateOnFocus: false }
  );
}

// ---- Commission ----

export function useCommissionSummary() {
  return useSWR(
    "reports-commission-summary",
    () => reportsService.getCommissionSummary(),
    { revalidateOnFocus: false }
  );
}

export function useMonthlyCommissions() {
  return useSWR(
    "reports-monthly-commissions",
    () => reportsService.getMonthlyCommissions(),
    { revalidateOnFocus: false }
  );
}

// ---- Renewal ----

export function useRenewalBreakdown() {
  return useSWR(
    "reports-renewal-breakdown",
    () => reportsService.getRenewalBreakdown(),
    { revalidateOnFocus: false }
  );
}

export function useMonthlyRenewals() {
  return useSWR(
    "reports-monthly-renewals",
    () => reportsService.getMonthlyRenewals(),
    { revalidateOnFocus: false }
  );
}

export function useRenewalConversionRate() {
  return useSWR(
    "reports-renewal-rate",
    () => reportsService.getRenewalConversionRate(),
    { revalidateOnFocus: false }
  );
}

// ---- Customer ----

export function useMonthlyCustomerGrowth() {
  return useSWR(
    "reports-customer-growth",
    () => reportsService.getMonthlyCustomerGrowth(),
    { revalidateOnFocus: false }
  );
}

// ---- Attendance ----

export function useAttendanceOverview(year: number, month: number) {
  return useSWR(
    `reports-attendance-${year}-${month}`,
    () => reportsService.getAttendanceOverview(year, month),
    { revalidateOnFocus: false }
  );
}

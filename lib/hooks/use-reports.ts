import useSWR from "swr";
import { reportsService } from "@/lib/firebase/services/reports.service";
import { useAuth } from "@/lib/context/auth-context";

// ---- Executive Summary ----

export function useExecutiveSummary() {
  const { user } = useAuth();
  return useSWR(
    user ? "reports-executive-summary" : null,
    () => reportsService.getExecutiveSummary(),
    { revalidateOnFocus: false, refreshInterval: 120000 }
  );
}

// ---- Policy ----

export function usePolicyTypeBreakdown() {
  const { user } = useAuth();
  return useSWR(
    user ? "reports-policy-type" : null,
    () => reportsService.getPolicyTypeBreakdown(),
    { revalidateOnFocus: false, refreshInterval: 120000 }
  );
}

export function usePolicyStatusBreakdown() {
  const { user } = useAuth();
  return useSWR(
    user ? "reports-policy-status" : null,
    () => reportsService.getPolicyStatusBreakdown(),
    { revalidateOnFocus: false, refreshInterval: 120000 }
  );
}

export function useMonthlyPoliciesCreated() {
  const { user } = useAuth();
  return useSWR(
    user ? "reports-monthly-policies" : null,
    () => reportsService.getMonthlyPoliciesCreated(),
    { revalidateOnFocus: false, refreshInterval: 120000 }
  );
}

export function useTopInsurers() {
  const { user } = useAuth();
  return useSWR(
    user ? "reports-top-insurers" : null,
    () => reportsService.getTopInsurers(),
    { revalidateOnFocus: false, refreshInterval: 120000 }
  );
}

export function usePolicyFinancials() {
  const { user } = useAuth();
  return useSWR(
    user ? "reports-policy-financials" : null,
    () => reportsService.getPolicyFinancials(),
    { revalidateOnFocus: false, refreshInterval: 120000 }
  );
}

// ---- Premium ----

export function useMonthlyPremiumCollection() {
  const { user } = useAuth();
  return useSWR(
    user ? "reports-monthly-premium" : null,
    () => reportsService.getMonthlyPremiumCollection(),
    { revalidateOnFocus: false, refreshInterval: 120000 }
  );
}

export function usePremiumCollectionRate() {
  const { user } = useAuth();
  return useSWR(
    user ? "reports-premium-rate" : null,
    () => reportsService.getPremiumCollectionRate(),
    { revalidateOnFocus: false, refreshInterval: 120000 }
  );
}

// ---- Commission ----

export function useCommissionSummary() {
  const { user } = useAuth();
  return useSWR(
    user ? "reports-commission-summary" : null,
    () => reportsService.getCommissionSummary(),
    { revalidateOnFocus: false, refreshInterval: 120000 }
  );
}

export function useMonthlyCommissions() {
  const { user } = useAuth();
  return useSWR(
    user ? "reports-monthly-commissions" : null,
    () => reportsService.getMonthlyCommissions(),
    { revalidateOnFocus: false, refreshInterval: 120000 }
  );
}

// ---- Renewal ----

export function useRenewalBreakdown() {
  const { user } = useAuth();
  return useSWR(
    user ? "reports-renewal-breakdown" : null,
    () => reportsService.getRenewalBreakdown(),
    { revalidateOnFocus: false, refreshInterval: 120000 }
  );
}

export function useMonthlyRenewals() {
  const { user } = useAuth();
  return useSWR(
    user ? "reports-monthly-renewals" : null,
    () => reportsService.getMonthlyRenewals(),
    { revalidateOnFocus: false, refreshInterval: 120000 }
  );
}

export function useRenewalConversionRate() {
  const { user } = useAuth();
  return useSWR(
    user ? "reports-renewal-rate" : null,
    () => reportsService.getRenewalConversionRate(),
    { revalidateOnFocus: false, refreshInterval: 120000 }
  );
}

// ---- Customer ----

export function useMonthlyCustomerGrowth() {
  const { user } = useAuth();
  return useSWR(
    user ? "reports-customer-growth" : null,
    () => reportsService.getMonthlyCustomerGrowth(),
    { revalidateOnFocus: false, refreshInterval: 120000 }
  );
}

// ---- Attendance ----

export function useAttendanceOverview(year: number, month: number) {
  const { user } = useAuth();
  return useSWR(
    user ? `reports-attendance-${year}-${month}` : null,
    () => reportsService.getAttendanceOverview(year, month),
    { revalidateOnFocus: false, refreshInterval: 120000 }
  );
}

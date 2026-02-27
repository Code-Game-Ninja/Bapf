import useSWR from "swr";
import { reportsService } from "@/lib/services/reports.service";
import { useAuth } from "@/lib/context/auth-context";

/** Only admin and manager roles may pull executive report data */
function canAccessReports(user: { role?: string } | null | undefined): boolean {
  return !!user && (user.role === "admin" || user.role === "manager");
}

export function useExecutiveSummary() {
  const { user } = useAuth();
  return useSWR(
    canAccessReports(user) ? "reports-executive-summary" : null,
    () => reportsService.getExecutiveSummary(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function usePolicyTypeBreakdown() {
  const { user } = useAuth();
  return useSWR(
    canAccessReports(user) ? "reports-policy-type-breakdown" : null,
    () => reportsService.getPolicyTypeBreakdown(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function usePolicyStatusBreakdown() {
  const { user } = useAuth();
  return useSWR(
    canAccessReports(user) ? "reports-policy-status-breakdown" : null,
    () => reportsService.getPolicyStatusBreakdown(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useMonthlyPoliciesCreated() {
  const { user } = useAuth();
  return useSWR(
    canAccessReports(user) ? "reports-monthly-policies" : null,
    () => reportsService.getMonthlyPoliciesCreated(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useTopInsurers() {
  const { user } = useAuth();
  return useSWR(
    canAccessReports(user) ? "reports-top-insurers" : null,
    () => reportsService.getTopInsurers(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function usePolicyFinancials() {
  const { user } = useAuth();
  return useSWR(
    canAccessReports(user) ? "reports-policy-financials" : null,
    () => reportsService.getPolicyFinancials(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useMonthlyPremiumCollection() {
  const { user } = useAuth();
  return useSWR(
    canAccessReports(user) ? "reports-monthly-premium-collection" : null,
    () => reportsService.getMonthlyPremiumCollection(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function usePremiumCollectionRate() {
  const { user } = useAuth();
  return useSWR(
    canAccessReports(user) ? "reports-premium-collection-rate" : null,
    () => reportsService.getPremiumCollectionRate(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useCommissionSummary() {
  const { user } = useAuth();
  return useSWR(
    canAccessReports(user) ? "reports-commission-summary" : null,
    () => reportsService.getCommissionSummary(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useMonthlyCommissions() {
  const { user } = useAuth();
  return useSWR(
    canAccessReports(user) ? "reports-monthly-commissions" : null,
    () => reportsService.getMonthlyCommissions(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useRenewalBreakdown() {
  const { user } = useAuth();
  return useSWR(
    canAccessReports(user) ? "reports-renewal-breakdown" : null,
    () => reportsService.getRenewalBreakdown(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useMonthlyRenewals() {
  const { user } = useAuth();
  return useSWR(
    canAccessReports(user) ? "reports-monthly-renewals" : null,
    () => reportsService.getMonthlyRenewals(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useRenewalConversionRate() {
  const { user } = useAuth();
  return useSWR(
    canAccessReports(user) ? "reports-renewal-conversion-rate" : null,
    () => reportsService.getRenewalConversionRate(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useMonthlyCustomerGrowth() {
  const { user } = useAuth();
  return useSWR(
    canAccessReports(user) ? "reports-monthly-customer-growth" : null,
    () => reportsService.getMonthlyCustomerGrowth(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useAttendanceOverview(year?: number, month?: number) {
  const { user } = useAuth();
  return useSWR(
    canAccessReports(user) ? `reports-attendance-overview-${year}-${month}` : null,
    () => reportsService.getAttendanceOverview(year, month),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

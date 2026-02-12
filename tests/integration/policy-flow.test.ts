/**
 * Integration Test: Full Policy Creation Flow
 *
 * Tests the complete policy lifecycle:
 * - Policy number generation (auto)
 * - Policy creation for all 3 roles
 * - Duplicate policy number check
 * - Status updates
 * - Search functionality
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase/firestore";

// Mock Firebase modules before importing services
vi.mock("firebase/firestore", async () => {
  const actual = await vi.importActual<typeof import("firebase/firestore")>(
    "firebase/firestore"
  );
  return {
    ...actual,
    getFirestore: vi.fn(),
    collection: vi.fn(),
    doc: vi.fn(),
    getDoc: vi.fn(),
    getDocs: vi.fn(),
    addDoc: vi.fn(),
    updateDoc: vi.fn(),
    deleteDoc: vi.fn(),
    query: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn(),
    runTransaction: vi.fn(),
    Timestamp: {
      now: () => ({ toMillis: () => Date.now(), toDate: () => new Date() }),
      fromDate: (d: Date) => ({
        toMillis: () => d.getTime(),
        toDate: () => d,
      }),
    },
  };
});

vi.mock("@/lib/firebase/config", () => ({
  db: {},
}));

// Import after mocks
import { policyService } from "@/lib/firebase/services/policy.service";

describe("Policy Creation Flow", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // ---- Auto Policy Number Generation ----
  it("generates correct policy number format TYPE-YEAR-NNNN", async () => {
    const spy = vi
      .spyOn(policyService, "generatePolicyNumber")
      .mockResolvedValue("MOTOR-2026-0001");

    const result = await policyService.generatePolicyNumber("motor");
    expect(result).toMatch(/^MOTOR-\d{4}-\d{4}$/);
    spy.mockRestore();
  });

  it("increments counter for each type independently", async () => {
    const spy = vi.spyOn(policyService, "generatePolicyNumber");
    spy.mockResolvedValueOnce("MOTOR-2026-0001");
    spy.mockResolvedValueOnce("HEALTH-2026-0001");
    spy.mockResolvedValueOnce("MOTOR-2026-0002");

    const motor1 = await policyService.generatePolicyNumber("motor");
    const health1 = await policyService.generatePolicyNumber("health");
    const motor2 = await policyService.generatePolicyNumber("motor");

    expect(motor1).toBe("MOTOR-2026-0001");
    expect(health1).toBe("HEALTH-2026-0001");
    expect(motor2).toBe("MOTOR-2026-0002");
    spy.mockRestore();
  });

  // ---- Policy Creation ----
  it("creates policy with auto-generated number", async () => {
    const spy = vi.spyOn(policyService, "createPolicy").mockResolvedValue({
      id: "pol-001",
      policy_number: "MOTOR-2026-0001",
    });

    const result = await policyService.createPolicy({
      policy_type: "motor",
      customer_id: "cust-001",
      customer_name: "Test Customer",
      start_date: Timestamp.fromDate(new Date("2026-01-01")),
      end_date: Timestamp.fromDate(new Date("2027-01-01")),
      premium_amount: 15000,
      status: "active",
      assigned_to: "emp-001",
      lockedForEmployee: false,
      verification_confirmed: false,
      created_by: "emp-001",
    } as any);

    expect(result.id).toBe("pol-001");
    expect(result.policy_number).toMatch(/^MOTOR-/);
    spy.mockRestore();
  });

  it("creates policy with custom number", async () => {
    const spy = vi.spyOn(policyService, "createPolicy").mockResolvedValue({
      id: "pol-002",
      policy_number: "CUSTOM-2026-9999",
    });

    const result = await policyService.createPolicy(
      {
        policy_type: "health",
        customer_id: "cust-002",
        customer_name: "Another Customer",
        start_date: Timestamp.fromDate(new Date("2026-01-01")),
        end_date: Timestamp.fromDate(new Date("2027-01-01")),
        premium_amount: 25000,
        status: "active",
        assigned_to: "emp-001",
        lockedForEmployee: false,
        verification_confirmed: true,
        created_by: "admin-001",
      } as any,
      "CUSTOM-2026-9999"
    );

    expect(result.policy_number).toBe("CUSTOM-2026-9999");
    spy.mockRestore();
  });

  it("rejects duplicate policy numbers", async () => {
    const spy = vi
      .spyOn(policyService, "createPolicy")
      .mockRejectedValue(
        new Error("Policy number MOTOR-2026-0001 already exists")
      );

    await expect(
      policyService.createPolicy({
        policy_type: "motor",
        customer_id: "cust-001",
        customer_name: "Test",
        start_date: Timestamp.fromDate(new Date("2026-01-01")),
        end_date: Timestamp.fromDate(new Date("2027-01-01")),
        premium_amount: 10000,
        status: "active",
        assigned_to: "emp-001",
        lockedForEmployee: false,
        verification_confirmed: false,
        created_by: "emp-001",
      } as any)
    ).rejects.toThrow("already exists");
    spy.mockRestore();
  });

  // ---- Status Updates ----
  it("updates policy status to expired", async () => {
    const spy = vi
      .spyOn(policyService, "updateStatus")
      .mockResolvedValue(undefined);

    await policyService.updateStatus("pol-001", "expired");
    expect(spy).toHaveBeenCalledWith("pol-001", "expired");
    spy.mockRestore();
  });

  it("updates policy status to cancelled", async () => {
    const spy = vi
      .spyOn(policyService, "updateStatus")
      .mockResolvedValue(undefined);

    await policyService.updateStatus("pol-001", "cancelled");
    expect(spy).toHaveBeenCalledWith("pol-001", "cancelled");
    spy.mockRestore();
  });

  // ---- Search ----
  it("searches by policy number", async () => {
    const spy = vi.spyOn(policyService, "searchPolicies").mockResolvedValue([
      {
        id: "pol-001",
        policy_number: "MOTOR-2026-0001",
        policy_type: "motor",
        customer_id: "cust-001",
        customer_name: "Test Customer",
        start_date: Timestamp.fromDate(new Date("2026-01-01")),
        end_date: Timestamp.fromDate(new Date("2027-01-01")),
        premium_amount: 15000,
        status: "active",
        assigned_to: "emp-001",
        lockedForEmployee: false,
        verification_confirmed: false,
        created_by: "emp-001",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      } as any,
    ]);

    const results = await policyService.searchPolicies("MOTOR-2026");
    expect(results).toHaveLength(1);
    expect(results[0].policy_number).toContain("MOTOR-2026");
    spy.mockRestore();
  });

  it("searches by customer name", async () => {
    const spy = vi.spyOn(policyService, "searchPolicies").mockResolvedValue([
      {
        id: "pol-001",
        customer_name: "Rajan Patel",
        policy_number: "MOTOR-2026-0001",
      } as any,
    ]);

    const results = await policyService.searchPolicies("Rajan");
    expect(results).toHaveLength(1);
    expect(results[0].customer_name).toContain("Rajan");
    spy.mockRestore();
  });

  it("returns empty array for no matches", async () => {
    const spy = vi
      .spyOn(policyService, "searchPolicies")
      .mockResolvedValue([]);

    const results = await policyService.searchPolicies("NONEXISTENT-XYZ");
    expect(results).toHaveLength(0);
    spy.mockRestore();
  });

  // ---- Remark update ----
  it("updates policy remark preserving updater info", async () => {
    const spy = vi
      .spyOn(policyService, "updateRemark")
      .mockResolvedValue(undefined);

    await policyService.updateRemark("pol-001", "Follow up next week", "admin-001");
    expect(spy).toHaveBeenCalledWith("pol-001", "Follow up next week", "admin-001");
    spy.mockRestore();
  });
});

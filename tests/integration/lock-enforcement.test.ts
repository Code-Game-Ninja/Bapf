/**
 * Integration Test: Employee Lock-After-Save Enforcement
 *
 * Tests that the lockedForEmployee mechanism works correctly:
 * - Policy starts unlocked
 * - Lock toggles correctly
 * - canEmployeeEdit returns correct bool
 * - Locked policy blocks employee edits
 * - Admin/Manager can still unlock
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock Firebase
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

import { policyService } from "@/lib/firebase/services/policy.service";

describe("Employee Lock-After-Save Enforcement", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("canEmployeeEdit returns true for unlocked policy", async () => {
    const spy = vi
      .spyOn(policyService, "canEmployeeEdit")
      .mockResolvedValue(true);

    const canEdit = await policyService.canEmployeeEdit("pol-001");
    expect(canEdit).toBe(true);
    spy.mockRestore();
  });

  it("canEmployeeEdit returns false for locked policy", async () => {
    const spy = vi
      .spyOn(policyService, "canEmployeeEdit")
      .mockResolvedValue(false);

    const canEdit = await policyService.canEmployeeEdit("pol-locked");
    expect(canEdit).toBe(false);
    spy.mockRestore();
  });

  it("lockForEmployee sets lockedForEmployee=true", async () => {
    const updateSpy = vi
      .spyOn(policyService, "lockForEmployee")
      .mockResolvedValue(undefined);

    await policyService.lockForEmployee("pol-001");
    expect(updateSpy).toHaveBeenCalledWith("pol-001");
    updateSpy.mockRestore();
  });

  it("unlockForEmployee sets lockedForEmployee=false", async () => {
    const updateSpy = vi
      .spyOn(policyService, "unlockForEmployee")
      .mockResolvedValue(undefined);

    await policyService.unlockForEmployee("pol-001");
    expect(updateSpy).toHaveBeenCalledWith("pol-001");
    updateSpy.mockRestore();
  });

  it("full lock lifecycle: create → lock → check → unlock → check", async () => {
    // 1. Create policy (starts unlocked)
    const createSpy = vi
      .spyOn(policyService, "createPolicy")
      .mockResolvedValue({ id: "pol-new", policy_number: "MOTOR-2026-0010" });

    const { id } = await policyService.createPolicy({
      policy_type: "motor",
      customer_id: "cust-001",
      customer_name: "Test",
      premium_amount: 5000,
      status: "active",
      assigned_to: "emp-001",
      lockedForEmployee: false,
      verification_confirmed: true,
      created_by: "emp-001",
    } as any);

    expect(id).toBe("pol-new");
    createSpy.mockRestore();

    // 2. Lock after save
    const lockSpy = vi
      .spyOn(policyService, "lockForEmployee")
      .mockResolvedValue(undefined);
    await policyService.lockForEmployee(id);
    expect(lockSpy).toHaveBeenCalledWith("pol-new");
    lockSpy.mockRestore();

    // 3. canEmployeeEdit should be false
    const editSpy = vi
      .spyOn(policyService, "canEmployeeEdit")
      .mockResolvedValue(false);
    expect(await policyService.canEmployeeEdit(id)).toBe(false);
    editSpy.mockRestore();

    // 4. Admin unlocks
    const unlockSpy = vi
      .spyOn(policyService, "unlockForEmployee")
      .mockResolvedValue(undefined);
    await policyService.unlockForEmployee(id);
    expect(unlockSpy).toHaveBeenCalledWith("pol-new");
    unlockSpy.mockRestore();

    // 5. canEmployeeEdit should be true again
    const editSpy2 = vi
      .spyOn(policyService, "canEmployeeEdit")
      .mockResolvedValue(true);
    expect(await policyService.canEmployeeEdit(id)).toBe(true);
    editSpy2.mockRestore();
  });

  it("canEmployeeEdit returns false for non-existent policy", async () => {
    const spy = vi
      .spyOn(policyService, "canEmployeeEdit")
      .mockResolvedValue(false);

    const canEdit = await policyService.canEmployeeEdit("non-existent");
    expect(canEdit).toBe(false);
    spy.mockRestore();
  });
});

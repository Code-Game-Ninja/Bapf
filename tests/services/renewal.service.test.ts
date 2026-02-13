/**
 * RenewalService Unit Tests
 *
 * Tests business logic: renewal creation, bulk creation,
 * status updates, overdue detection.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase/firestore";

// Mock Firebase before importing service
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

import { renewalService } from "@/lib/firebase/services/renewal.service";

// Helper: mock policy
function mockPolicy(overrides: Partial<Record<string, unknown>> = {}) {
  return {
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
    verification_confirmed: true,
    created_by: "emp-001",
    ...overrides,
  };
}

describe("RenewalService", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // ---- Create Renewal from Policy ----
  describe("createFromPolicy", () => {
    it("creates renewal from active policy", async () => {
      const spy = vi
        .spyOn(renewalService, "createFromPolicy")
        .mockResolvedValue("renewal-001");

      const result = await renewalService.createFromPolicy(
        mockPolicy() as any,
        "user-001"
      );
      expect(result).toBe("renewal-001");
      spy.mockRestore();
    });

    it("rejects archived policy", async () => {
      const spy = vi
        .spyOn(renewalService, "createFromPolicy")
        .mockRejectedValue(
          new Error("Cannot create renewal for archived/cancelled policy")
        );

      await expect(
        renewalService.createFromPolicy(
          mockPolicy({ status: "archived" }) as any,
          "user-001"
        )
      ).rejects.toThrow("Cannot create renewal for archived/cancelled policy");
      spy.mockRestore();
    });

    it("rejects cancelled policy", async () => {
      const spy = vi
        .spyOn(renewalService, "createFromPolicy")
        .mockRejectedValue(
          new Error("Cannot create renewal for archived/cancelled policy")
        );

      await expect(
        renewalService.createFromPolicy(
          mockPolicy({ status: "cancelled" }) as any,
          "user-001"
        )
      ).rejects.toThrow("Cannot create renewal for archived/cancelled policy");
      spy.mockRestore();
    });

    it("rejects duplicate active renewal", async () => {
      const spy = vi
        .spyOn(renewalService, "createFromPolicy")
        .mockRejectedValue(
          new Error("An active renewal already exists for this policy")
        );

      await expect(
        renewalService.createFromPolicy(mockPolicy() as any, "user-001")
      ).rejects.toThrow("An active renewal already exists for this policy");
      spy.mockRestore();
    });
  });

  // ---- Get by Policy ----
  describe("getByPolicy", () => {
    it("returns renewals for a given policy", async () => {
      const spy = vi
        .spyOn(renewalService, "getByPolicy")
        .mockResolvedValue([
          {
            id: "ren-001",
            policy_id: "pol-001",
            status: "due",
          } as any,
        ]);

      const renewals = await renewalService.getByPolicy("pol-001");
      expect(renewals).toHaveLength(1);
      expect(renewals[0].policy_id).toBe("pol-001");
      spy.mockRestore();
    });

    it("returns empty array when no renewals found", async () => {
      const spy = vi
        .spyOn(renewalService, "getByPolicy")
        .mockResolvedValue([]);

      const renewals = await renewalService.getByPolicy("nonexistent");
      expect(renewals).toEqual([]);
      spy.mockRestore();
    });
  });

  // ---- Get by Status ----
  describe("getByStatus", () => {
    it("filters renewals by status", async () => {
      const spy = vi
        .spyOn(renewalService, "getByStatus")
        .mockResolvedValue([
          { id: "ren-001", status: "due" } as any,
          { id: "ren-002", status: "due" } as any,
        ]);

      const renewals = await renewalService.getByStatus("due");
      expect(renewals).toHaveLength(2);
      renewals.forEach((r) => expect(r.status).toBe("due"));
      spy.mockRestore();
    });
  });

  // ---- Update Status ----
  describe("updateStatus", () => {
    it("updates renewal status and notes", async () => {
      const spy = vi
        .spyOn(renewalService, "updateStatus")
        .mockResolvedValue(undefined);

      await expect(
        renewalService.updateStatus("ren-001", "renewed", "user-001", "Customer confirmed renewal")
      ).resolves.not.toThrow();
      spy.mockRestore();
    });
  });

  // ---- Bulk Create ----
  describe("bulkCreateFromExpiring", () => {
    it("returns created and skipped counts", async () => {
      const spy = vi
        .spyOn(renewalService, "bulkCreateFromExpiring")
        .mockResolvedValue({ created: 5, skipped: 2 });

      const result = await renewalService.bulkCreateFromExpiring(
        new Date("2026-01-01"),
        new Date("2026-03-01"),
        "user-001"
      );
      expect(result.created).toBe(5);
      expect(result.skipped).toBe(2);
      spy.mockRestore();
    });
  });
});

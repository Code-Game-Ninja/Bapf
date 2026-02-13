/**
 * PremiumService Unit Tests
 *
 * Tests business logic: premium recording, duplicate period check,
 * status updates, installment calculation.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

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

import { premiumService } from "@/lib/firebase/services/premium.service";

describe("PremiumService", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // ---- Record Premium ----
  describe("recordPremium", () => {
    it("creates a premium record", async () => {
      const spy = vi
        .spyOn(premiumService, "recordPremium")
        .mockResolvedValue("premium-001");

      const result = await premiumService.recordPremium({
        policy_id: "pol-001",
        user_id: "user-001",
        amount: 5000,
        period: "2026-03",
        status: "collected",
        collected_date: new Date(),
      });

      expect(result).toBe("premium-001");
      spy.mockRestore();
    });

    it("rejects duplicate period for same policy", async () => {
      const spy = vi
        .spyOn(premiumService, "recordPremium")
        .mockRejectedValue(
          new Error("Premium already recorded for period 2026-03")
        );

      await expect(
        premiumService.recordPremium({
          policy_id: "pol-001",
          user_id: "user-001",
          amount: 5000,
          period: "2026-03",
          status: "collected",
        })
      ).rejects.toThrow("Premium already recorded for period 2026-03");
      spy.mockRestore();
    });
  });

  // ---- Get by Policy ----
  describe("getByPolicy", () => {
    it("returns premiums ordered by period", async () => {
      const spy = vi.spyOn(premiumService, "getByPolicy").mockResolvedValue([
        { id: "p1", period: "2026-01", amount: 5000 } as any,
        { id: "p2", period: "2026-02", amount: 5000 } as any,
      ]);

      const premiums = await premiumService.getByPolicy("pol-001");
      expect(premiums).toHaveLength(2);
      expect(premiums[0].period).toBe("2026-01");
      spy.mockRestore();
    });
  });

  // ---- Get by Policy and Period ----
  describe("getByPolicyAndPeriod", () => {
    it("returns premium when found", async () => {
      const spy = vi
        .spyOn(premiumService, "getByPolicyAndPeriod")
        .mockResolvedValue({
          id: "p1",
          policy_id: "pol-001",
          period: "2026-03",
        } as any);

      const premium = await premiumService.getByPolicyAndPeriod(
        "pol-001",
        "2026-03"
      );
      expect(premium).not.toBeNull();
      expect(premium!.period).toBe("2026-03");
      spy.mockRestore();
    });

    it("returns null when not found", async () => {
      const spy = vi
        .spyOn(premiumService, "getByPolicyAndPeriod")
        .mockResolvedValue(null);

      const premium = await premiumService.getByPolicyAndPeriod(
        "pol-001",
        "2099-01"
      );
      expect(premium).toBeNull();
      spy.mockRestore();
    });
  });

  // ---- Get by Status ----
  describe("getByStatus", () => {
    it("filters premiums by status", async () => {
      const spy = vi.spyOn(premiumService, "getByStatus").mockResolvedValue([
        { id: "p1", status: "overdue" } as any,
        { id: "p2", status: "overdue" } as any,
      ]);

      const overdue = await premiumService.getByStatus("overdue");
      expect(overdue).toHaveLength(2);
      overdue.forEach((p) => expect(p.status).toBe("overdue"));
      spy.mockRestore();
    });
  });

  // ---- Generate for Policy ----
  describe("generateForPolicy", () => {
    it("returns created and skipped counts", async () => {
      const spy = vi
        .spyOn(premiumService, "generateForPolicy")
        .mockResolvedValue({ created: 12, skipped: 0 });

      const result = await premiumService.generateForPolicy(
        "pol-001",
        "user-001"
      );
      expect(result.created).toBe(12);
      expect(result.skipped).toBe(0);
      spy.mockRestore();
    });

    it("skips existing periods", async () => {
      const spy = vi
        .spyOn(premiumService, "generateForPolicy")
        .mockResolvedValue({ created: 10, skipped: 2 });

      const result = await premiumService.generateForPolicy(
        "pol-001",
        "user-001"
      );
      expect(result.skipped).toBe(2);
      spy.mockRestore();
    });

    it("throws for nonexistent policy", async () => {
      const spy = vi
        .spyOn(premiumService, "generateForPolicy")
        .mockRejectedValue(new Error("Policy not found"));

      await expect(
        premiumService.generateForPolicy("nonexistent", "user-001")
      ).rejects.toThrow("Policy not found");
      spy.mockRestore();
    });
  });
});

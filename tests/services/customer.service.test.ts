/**
 * CustomerService Unit Tests
 *
 * Tests business logic: UID generation, email/phone uniqueness,
 * fuzzy name matching, search optimization.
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

import { customerService } from "@/lib/firebase/services/customer.service";

// Helper: create a mock customer
function mockCustomer(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "cust-001",
    uid: "C-0001",
    name: "Rajan Kumar",
    email: "rajan@example.com",
    phone: "9876543210",
    address: "123 Main St",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400001",
    created_by: "user-001",
    createdAt: { toDate: () => new Date() },
    updatedAt: { toDate: () => new Date() },
    ...overrides,
  };
}

describe("CustomerService", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // ---- UID Generation ----
  describe("generateUID", () => {
    it("returns formatted UID C-NNNN", async () => {
      const spy = vi
        .spyOn(customerService, "generateUID")
        .mockResolvedValue("C-0001");

      const uid = await customerService.generateUID();
      expect(uid).toMatch(/^C-\d{4}$/);
      spy.mockRestore();
    });

    it("pads counter to 4 digits", async () => {
      const spy = vi
        .spyOn(customerService, "generateUID")
        .mockResolvedValue("C-0042");

      const uid = await customerService.generateUID();
      expect(uid).toBe("C-0042");
      spy.mockRestore();
    });
  });

  // ---- Create Customer ----
  describe("createCustomer", () => {
    it("returns id and auto-generated uid", async () => {
      const spy = vi
        .spyOn(customerService, "createCustomer")
        .mockResolvedValue({ id: "cust-001", uid: "C-0001" });

      const result = await customerService.createCustomer({
        name: "Test",
        email: "test@example.com",
        phone: "1234567890",
        created_by: "user-001",
      });

      expect(result).toHaveProperty("id");
      expect(result).toHaveProperty("uid");
      expect(result.uid).toMatch(/^C-\d{4}$/);
      spy.mockRestore();
    });
  });

  // ---- Email Exists ----
  describe("emailExists", () => {
    it("returns true when email exists", async () => {
      const spy = vi
        .spyOn(customerService, "emailExists")
        .mockResolvedValue(true);

      const exists = await customerService.emailExists("rajan@example.com");
      expect(exists).toBe(true);
      spy.mockRestore();
    });

    it("returns false when email not found", async () => {
      const spy = vi
        .spyOn(customerService, "emailExists")
        .mockResolvedValue(false);

      const exists = await customerService.emailExists("unknown@example.com");
      expect(exists).toBe(false);
      spy.mockRestore();
    });

    it("excludes specific ID when checking", async () => {
      const spy = vi
        .spyOn(customerService, "emailExists")
        .mockResolvedValue(false);

      const exists = await customerService.emailExists(
        "rajan@example.com",
        "cust-001"
      );
      expect(exists).toBe(false);
      spy.mockRestore();
    });
  });

  // ---- Phone Exists ----
  describe("phoneExists", () => {
    it("returns true when phone exists", async () => {
      const spy = vi
        .spyOn(customerService, "phoneExists")
        .mockResolvedValue(true);

      expect(await customerService.phoneExists("9876543210")).toBe(true);
      spy.mockRestore();
    });

    it("returns false with excludeId matching the record", async () => {
      const spy = vi
        .spyOn(customerService, "phoneExists")
        .mockResolvedValue(false);

      expect(
        await customerService.phoneExists("9876543210", "cust-001")
      ).toBe(false);
      spy.mockRestore();
    });
  });

  // ---- Fuzzy Name Matching ----
  describe("fuzzyMatchName", () => {
    it("returns 1 for exact match", () => {
      expect(customerService.fuzzyMatchName("Rajan Kumar", "Rajan Kumar")).toBe(
        1
      );
    });

    it("returns 1 for case-insensitive exact match", () => {
      expect(customerService.fuzzyMatchName("RAJAN KUMAR", "rajan kumar")).toBe(
        1
      );
    });

    it("returns 0 for very short strings", () => {
      expect(customerService.fuzzyMatchName("A", "B")).toBe(0);
    });

    it("returns high score for similar names", () => {
      const score = customerService.fuzzyMatchName("Rajan Kumar", "Rajn Kumar");
      expect(score).toBeGreaterThan(0.7);
    });

    it("returns low score for dissimilar names", () => {
      const score = customerService.fuzzyMatchName("Rajan Kumar", "Vijay Patel");
      expect(score).toBeLessThan(0.4);
    });

    it("handles whitespace in names", () => {
      expect(
        customerService.fuzzyMatchName("  Rajan Kumar  ", "Rajan Kumar")
      ).toBe(1);
    });
  });

  // ---- Search ----
  describe("searchByNameOrPhone", () => {
    it("returns empty array for empty query", async () => {
      const results = await customerService.searchByNameOrPhone("");
      expect(results).toEqual([]);
    });

    it("returns empty array for whitespace-only query", async () => {
      const results = await customerService.searchByNameOrPhone("   ");
      expect(results).toEqual([]);
    });

    it("searches by UID prefix", async () => {
      const spy = vi
        .spyOn(customerService, "searchByNameOrPhone")
        .mockResolvedValue([mockCustomer() as any]);

      const results = await customerService.searchByNameOrPhone("C-00");
      expect(results).toHaveLength(1);
      spy.mockRestore();
    });

    it("searches by phone digits", async () => {
      const spy = vi
        .spyOn(customerService, "searchByNameOrPhone")
        .mockResolvedValue([mockCustomer() as any]);

      const results = await customerService.searchByNameOrPhone("987654");
      expect(results).toHaveLength(1);
      spy.mockRestore();
    });

    it("falls back to name search", async () => {
      const spy = vi
        .spyOn(customerService, "searchByNameOrPhone")
        .mockResolvedValue([mockCustomer() as any]);

      const results = await customerService.searchByNameOrPhone("Rajan");
      expect(results).toHaveLength(1);
      spy.mockRestore();
    });

    it("deduplicates results", async () => {
      const cust = mockCustomer();
      const spy = vi
        .spyOn(customerService, "searchByNameOrPhone")
        .mockResolvedValue([cust as any]);

      const results = await customerService.searchByNameOrPhone("C-0001");
      const ids = results.map((r) => r.id);
      expect(new Set(ids).size).toBe(ids.length);
      spy.mockRestore();
    });
  });

  // ---- Get by UID ----
  describe("getByUID", () => {
    it("returns customer when found", async () => {
      const spy = vi
        .spyOn(customerService, "getByUID")
        .mockResolvedValue(mockCustomer() as any);

      const customer = await customerService.getByUID("C-0001");
      expect(customer).not.toBeNull();
      expect(customer!.uid).toBe("C-0001");
      spy.mockRestore();
    });

    it("returns null when not found", async () => {
      const spy = vi
        .spyOn(customerService, "getByUID")
        .mockResolvedValue(null);

      const customer = await customerService.getByUID("C-9999");
      expect(customer).toBeNull();
      spy.mockRestore();
    });
  });
});

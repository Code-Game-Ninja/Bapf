import { BaseFirestoreService, QueryFilter } from "./base.service";
import { Customer } from "@/lib/types";

class CustomerService extends BaseFirestoreService<Customer> {
  constructor() {
    super("customers");
  }

  /**
   * Generate a unique 4-digit customer UID like "C-0001"
   */
  async generateUID(): Promise<string> {
    const counter = await this.getNextCounter("customer_uid");
    return `C-${counter.toString().padStart(4, "0")}`;
  }

  /**
   * Create customer with auto-generated UID
   */
  async createCustomer(
    data: Omit<Customer, "id" | "createdAt" | "updatedAt" | "uid">
  ): Promise<{ id: string; uid: string }> {
    const uid = await this.generateUID();
    const id = await this.create({ ...data, uid } as Omit<
      Customer,
      "id" | "createdAt" | "updatedAt"
    >);
    return { id, uid };
  }

  /**
   * Get customer by their 4-digit UID (e.g., "C-0001")
   */
  async getByUID(uid: string): Promise<Customer | null> {
    const results = await this.getAll([
      { field: "uid", operator: "==", value: uid },
    ]);
    return results[0] || null;
  }

  /**
   * Check if email already exists
   */
  async emailExists(email: string, excludeId?: string): Promise<boolean> {
    const results = await this.getAll([
      { field: "email", operator: "==", value: email.toLowerCase().trim() },
    ]);
    if (excludeId) {
      return results.some((c) => c.id !== excludeId);
    }
    return results.length > 0;
  }

  /**
   * Check if phone already exists
   */
  async phoneExists(phone: string, excludeId?: string): Promise<boolean> {
    const results = await this.getAll([
      { field: "phone", operator: "==", value: phone.trim() },
    ]);
    if (excludeId) {
      return results.some((c) => c.id !== excludeId);
    }
    return results.length > 0;
  }

  /**
   * Search customers by name or phone (prefix matching for Firestore)
   * For fuzzy matching (PDF extraction), use client-side filtering.
   */
  async searchByNameOrPhone(queryStr: string): Promise<Customer[]> {
    const q = queryStr.trim().toLowerCase();
    if (!q) return [];

    // Firestore doesn't support full-text search natively.
    // Fetch all and filter client-side (fine for <10k customers).
    // For larger scale, consider Algolia/Typesense.
    const all = await this.getAll([], "name", "asc");
    return all.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.uid.toLowerCase().includes(q)
    );
  }

  /**
   * Get customers created by a specific user
   */
  async getByCreator(userId: string): Promise<Customer[]> {
    return this.getAll([
      { field: "created_by", operator: "==", value: userId },
    ]);
  }

  /**
   * Fuzzy name matching using Dice coefficient — for PDF extraction customer matching
   */
  fuzzyMatchName(name1: string, name2: string): number {
    const s1 = name1.toLowerCase().trim();
    const s2 = name2.toLowerCase().trim();
    if (s1 === s2) return 1;
    if (s1.length < 2 || s2.length < 2) return 0;

    const bigrams1 = new Set<string>();
    for (let i = 0; i < s1.length - 1; i++) {
      bigrams1.add(s1.substring(i, i + 2));
    }

    let intersection = 0;
    for (let i = 0; i < s2.length - 1; i++) {
      const bigram = s2.substring(i, i + 2);
      if (bigrams1.has(bigram)) {
        intersection++;
        bigrams1.delete(bigram); // Only count once
      }
    }

    return (2 * intersection) / (s1.length - 1 + (s2.length - 1));
  }

  /**
   * Find best matching customers for PDF-extracted data
   */
  async findMatchingCustomers(
    name: string,
    phone?: string,
    email?: string,
    threshold: number = 0.6
  ): Promise<Array<Customer & { matchScore: number; matchReason: string }>> {
    const all = await this.getAll([], "name", "asc");
    const matches: Array<Customer & { matchScore: number; matchReason: string }> = [];

    for (const customer of all) {
      let score = 0;
      const reasons: string[] = [];

      // Phone match (strongest signal)
      if (phone && customer.phone === phone.trim()) {
        score += 0.5;
        reasons.push("phone match");
      }

      // Email match
      if (email && customer.email?.toLowerCase() === email.toLowerCase().trim()) {
        score += 0.3;
        reasons.push("email match");
      }

      // Name similarity
      const nameScore = this.fuzzyMatchName(name, customer.name);
      if (nameScore >= 0.5) {
        score += nameScore * 0.4;
        reasons.push(`name ${Math.round(nameScore * 100)}%`);
      }

      if (score >= threshold) {
        matches.push({
          ...customer,
          matchScore: Math.min(score, 1),
          matchReason: reasons.join(", "),
        });
      }
    }

    return matches.sort((a, b) => b.matchScore - a.matchScore).slice(0, 5);
  }
}

export const customerService = new CustomerService();

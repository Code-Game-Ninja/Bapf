import { BaseFirestoreService } from "./base.service";
import { SystemConfig } from "@/lib/types";

/**
 * SettingsService — manages system configuration key-value pairs.
 * Categories: general, policy, attendance, security, notifications
 */
class SettingsService extends BaseFirestoreService<SystemConfig> {
  constructor() {
    super("system_config");
  }

  /**
   * Get a setting by key
   */
  async getByKey(key: string): Promise<SystemConfig | null> {
    const results = await this.getAll([
      { field: "key", operator: "==", value: key },
    ]);
    return results[0] || null;
  }

  /**
   * Get all settings in a category
   */
  async getByCategory(category: string): Promise<SystemConfig[]> {
    return this.getAll(
      [{ field: "category", operator: "==", value: category }],
      "key",
      "asc"
    );
  }

  /**
   * Get all settings
   */
  async getAllSettings(): Promise<SystemConfig[]> {
    return this.getAll([], "category", "asc");
  }

  /**
   * Upsert a setting — creates if not found, updates if exists
   */
  async upsert(
    key: string,
    value: unknown,
    category: string,
    description?: string
  ): Promise<string> {
    const existing = await this.getByKey(key);
    if (existing) {
      await this.update(existing.id, {
        value,
        category,
        description,
      } as Partial<SystemConfig>);
      return existing.id;
    }
    return this.create({ key, value, category, description });
  }

  /**
   * Get a single value by key (convenience)
   */
  async getValue<V = unknown>(key: string): Promise<V | null> {
    const config = await this.getByKey(key);
    return config ? (config.value as V) : null;
  }

  /**
   * Bulk upsert settings
   */
  async bulkUpsert(
    settings: { key: string; value: unknown; category: string; description?: string }[]
  ): Promise<void> {
    const promises = settings.map((s) =>
      this.upsert(s.key, s.value, s.category, s.description)
    );
    await Promise.all(promises);
  }

  /**
   * Delete a setting by key
   */
  async deleteByKey(key: string): Promise<void> {
    const config = await this.getByKey(key);
    if (config) await this.delete(config.id);
  }
}

export const settingsService = new SettingsService();

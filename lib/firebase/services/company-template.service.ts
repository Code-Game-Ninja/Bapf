import { BaseFirestoreService } from "./base.service";
import { CompanyTemplate, ExtractionPattern } from "@/lib/types";

interface TemplateData {
  name: string;
  code: string;
  is_active: boolean;
  supported_policy_types: string[];
  extraction_patterns: ExtractionPattern[];
}

/**
 * CompanyTemplateService — manages insurer templates for PDF extraction.
 * Stores company-specific regex patterns to extract policy data from PDFs.
 */
class CompanyTemplateService extends BaseFirestoreService<CompanyTemplate> {
  constructor() {
    super("company_templates");
  }

  /**
   * Get all active templates
   */
  async getActive(): Promise<CompanyTemplate[]> {
    return this.getAll(
      [{ field: "is_active", operator: "==", value: true }],
      "name",
      "asc"
    );
  }

  /**
   * Get a template by insurer name (case-insensitive match)
   */
  async getByName(name: string): Promise<CompanyTemplate | null> {
    const all = await this.getActive();
    const lower = name.toLowerCase();
    return (
      all.find(
        (t) =>
          t.name.toLowerCase() === lower ||
          t.code.toLowerCase() === lower ||
          t.name.toLowerCase().includes(lower) ||
          lower.includes(t.name.toLowerCase())
      ) || null
    );
  }

  /**
   * Get template by code
   */
  async getByCode(code: string): Promise<CompanyTemplate | null> {
    const results = await this.getAll([
      { field: "code", operator: "==", value: code },
    ]);
    return results[0] || null;
  }

  /**
   * Toggle template active status
   */
  async toggleActive(id: string, isActive: boolean): Promise<void> {
    await this.update(id, { is_active: isActive } as Partial<CompanyTemplate>);
  }

  /**
   * Seed default templates (7 major Indian insurers)
   */
  async seedDefaults(): Promise<number> {
    const existing = await this.getAll();
    if (existing.length > 0) return 0;

    let seeded = 0;
    for (const template of DEFAULT_TEMPLATES) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await this.create(template as any);
      seeded++;
    }
    return seeded;
  }
}

// ---- Default Indian Insurer Templates ----

const DEFAULT_TEMPLATES: TemplateData[] = [
  {
    name: "Bajaj Allianz",
    code: "bajaj_allianz",
    is_active: true,
    supported_policy_types: ["motor", "health", "fire", "marine", "liability"],
    extraction_patterns: [
      { field: "policy_number", label: "Policy Number", regex: "Policy\\s*(?:No|Number)[.:\\s]*([A-Z0-9/-]+)", group: 1 },
      { field: "premium_amount", label: "Premium", regex: "(?:Total|Net|Gross)\\s*Premium[.:\\s]*(?:Rs\\.?|₹)?\\s*([\\d,]+\\.?\\d*)", group: 1 },
      { field: "sum_insured", label: "Sum Insured", regex: "Sum\\s*Insured[.:\\s]*(?:Rs\\.?|₹)?\\s*([\\d,]+)", group: 1 },
      { field: "start_date", label: "Start Date", regex: "(?:From|Start|Inception)\\s*(?:Date)?[.:\\s]*(\\d{2}[/-]\\d{2}[/-]\\d{4})", group: 1 },
      { field: "end_date", label: "End Date", regex: "(?:To|End|Expiry)\\s*(?:Date)?[.:\\s]*(\\d{2}[/-]\\d{2}[/-]\\d{4})", group: 1 },
    ],
  },
  {
    name: "ICICI Lombard",
    code: "icici_lombard",
    is_active: true,
    supported_policy_types: ["motor", "health", "fire", "marine", "liability"],
    extraction_patterns: [
      { field: "policy_number", label: "Policy Number", regex: "Policy\\s*(?:No|Number)[.:\\s]*([A-Z0-9/-]+)", group: 1 },
      { field: "premium_amount", label: "Premium", regex: "(?:Total|Net)\\s*Premium[.:\\s]*(?:Rs\\.?|₹)?\\s*([\\d,]+\\.?\\d*)", group: 1 },
      { field: "sum_insured", label: "Sum Insured", regex: "Sum\\s*(?:Insured|Assured)[.:\\s]*(?:Rs\\.?|₹)?\\s*([\\d,]+)", group: 1 },
      { field: "start_date", label: "Start Date", regex: "(?:Period|From|Start)\\s*[.:\\s]*(\\d{2}[/-]\\d{2}[/-]\\d{4})", group: 1 },
      { field: "end_date", label: "End Date", regex: "(?:To|Upto|Expiry)\\s*[.:\\s]*(\\d{2}[/-]\\d{2}[/-]\\d{4})", group: 1 },
    ],
  },
  {
    name: "HDFC Ergo",
    code: "hdfc_ergo",
    is_active: true,
    supported_policy_types: ["motor", "health", "fire", "marine"],
    extraction_patterns: [
      { field: "policy_number", label: "Policy Number", regex: "Policy\\s*(?:No|Number)[.:\\s]*([A-Z0-9/-]+)", group: 1 },
      { field: "premium_amount", label: "Premium", regex: "(?:Total|Gross)\\s*Premium[.:\\s]*(?:Rs\\.?|₹|INR)?\\s*([\\d,]+\\.?\\d*)", group: 1 },
      { field: "sum_insured", label: "Sum Insured", regex: "(?:Sum|Total)\\s*(?:Insured|SI)[.:\\s]*(?:Rs\\.?|₹)?\\s*([\\d,]+)", group: 1 },
      { field: "start_date", label: "Start Date", regex: "(?:Risk\\s*)?(?:From|Start|Inception)\\s*(?:Date)?[.:\\s]*(\\d{2}[/-]\\d{2}[/-]\\d{4})", group: 1 },
      { field: "end_date", label: "End Date", regex: "(?:Risk\\s*)?(?:To|End|Expiry)\\s*(?:Date)?[.:\\s]*(\\d{2}[/-]\\d{2}[/-]\\d{4})", group: 1 },
    ],
  },
  {
    name: "TATA AIG",
    code: "tata_aig",
    is_active: true,
    supported_policy_types: ["motor", "health", "fire", "marine", "liability"],
    extraction_patterns: [
      { field: "policy_number", label: "Policy Number", regex: "Policy\\s*(?:No|Number)[.:\\s]*([A-Z0-9/-]+)", group: 1 },
      { field: "premium_amount", label: "Premium", regex: "(?:Total|Net|Final)\\s*Premium[.:\\s]*(?:Rs\\.?|₹)?\\s*([\\d,]+\\.?\\d*)", group: 1 },
      { field: "sum_insured", label: "Sum Insured", regex: "Sum\\s*Insured[.:\\s]*(?:Rs\\.?|₹)?\\s*([\\d,]+)", group: 1 },
      { field: "start_date", label: "Start Date", regex: "(?:From|Inception|Start)\\s*(?:Date)?[.:\\s]*(\\d{2}[/-]\\d{2}[/-]\\d{4})", group: 1 },
      { field: "end_date", label: "End Date", regex: "(?:To|Expiry|End)\\s*(?:Date)?[.:\\s]*(\\d{2}[/-]\\d{2}[/-]\\d{4})", group: 1 },
    ],
  },
  {
    name: "LIC",
    code: "lic",
    is_active: true,
    supported_policy_types: ["life", "health", "pension"],
    extraction_patterns: [
      { field: "policy_number", label: "Policy Number", regex: "Policy\\s*(?:No|Number)[.:\\s]*(\\d{8,})", group: 1 },
      { field: "premium_amount", label: "Premium", regex: "(?:Premium|Tabular Premium)[.:\\s]*(?:Rs\\.?|₹)?\\s*([\\d,]+\\.?\\d*)", group: 1 },
      { field: "sum_insured", label: "Sum Assured", regex: "Sum\\s*Assured[.:\\s]*(?:Rs\\.?|₹)?\\s*([\\d,]+)", group: 1 },
      { field: "start_date", label: "Start Date", regex: "(?:Date\\s*of\\s*)?Commencement[.:\\s]*(\\d{2}[/-]\\d{2}[/-]\\d{4})", group: 1 },
      { field: "end_date", label: "Maturity Date", regex: "(?:Date\\s*of\\s*)?Maturity[.:\\s]*(\\d{2}[/-]\\d{2}[/-]\\d{4})", group: 1 },
    ],
  },
  {
    name: "Star Health",
    code: "star_health",
    is_active: true,
    supported_policy_types: ["health"],
    extraction_patterns: [
      { field: "policy_number", label: "Policy Number", regex: "Policy\\s*(?:No|Number)[.:\\s]*([A-Z0-9/-]+)", group: 1 },
      { field: "premium_amount", label: "Premium", regex: "(?:Total|Net|Annual)\\s*Premium[.:\\s]*(?:Rs\\.?|₹)?\\s*([\\d,]+\\.?\\d*)", group: 1 },
      { field: "sum_insured", label: "Sum Insured", regex: "(?:Sum|Total)\\s*(?:Insured|SI)[.:\\s]*(?:Rs\\.?|₹)?\\s*([\\d,]+)", group: 1 },
      { field: "start_date", label: "Start Date", regex: "(?:Policy\\s*)?(?:From|Start|Inception)\\s*(?:Date)?[.:\\s]*(\\d{2}[/-]\\d{2}[/-]\\d{4})", group: 1 },
      { field: "end_date", label: "End Date", regex: "(?:Policy\\s*)?(?:To|End|Expiry)\\s*(?:Date)?[.:\\s]*(\\d{2}[/-]\\d{2}[/-]\\d{4})", group: 1 },
    ],
  },
  {
    name: "New India Assurance",
    code: "new_india",
    is_active: true,
    supported_policy_types: ["motor", "health", "fire", "marine", "liability"],
    extraction_patterns: [
      { field: "policy_number", label: "Policy Number", regex: "Policy\\s*(?:No|Number)[.:\\s]*([A-Z0-9/-]+)", group: 1 },
      { field: "premium_amount", label: "Premium", regex: "(?:Total|Net|Gross)\\s*Premium[.:\\s]*(?:Rs\\.?|₹)?\\s*([\\d,]+\\.?\\d*)", group: 1 },
      { field: "sum_insured", label: "Sum Insured", regex: "Sum\\s*Insured[.:\\s]*(?:Rs\\.?|₹)?\\s*([\\d,]+)", group: 1 },
      { field: "start_date", label: "Start Date", regex: "(?:From|Start)\\s*(?:Date)?[.:\\s]*(\\d{2}[/-]\\d{2}[/-]\\d{4})", group: 1 },
      { field: "end_date", label: "End Date", regex: "(?:To|Expiry|End)\\s*(?:Date)?[.:\\s]*(\\d{2}[/-]\\d{2}[/-]\\d{4})", group: 1 },
    ],
  },
];

export const companyTemplateService = new CompanyTemplateService();

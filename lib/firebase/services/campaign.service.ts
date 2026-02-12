import { BaseFirestoreService } from "./base.service";
import { Campaign, Policy } from "@/lib/types";
import { policyService } from "./policy.service";

/**
 * CampaignService — manages marketing campaigns with policy linking and ROI.
 */
class CampaignService extends BaseFirestoreService<Campaign> {
  constructor() {
    super("campaigns");
  }

  /**
   * Get all campaigns (newest first)
   */
  async getRecent(): Promise<Campaign[]> {
    return this.getAll([], "createdAt", "desc");
  }

  /**
   * Get campaigns by status
   */
  async getByStatus(status: Campaign["status"]): Promise<Campaign[]> {
    return this.getAll(
      [{ field: "status", operator: "==", value: status }],
      "createdAt",
      "desc"
    );
  }

  /**
   * Get campaigns by channel
   */
  async getByChannel(channel: string): Promise<Campaign[]> {
    return this.getAll(
      [{ field: "channel", operator: "==", value: channel }],
      "createdAt",
      "desc"
    );
  }

  /**
   * Get campaigns created by a user
   */
  async getByCreator(userId: string): Promise<Campaign[]> {
    return this.getAll(
      [{ field: "created_by", operator: "==", value: userId }],
      "createdAt",
      "desc"
    );
  }

  /**
   * Get policies linked to a campaign
   */
  async getLinkedPolicies(campaignId: string): Promise<Policy[]> {
    return policyService.getAll(
      [{ field: "campaign_id", operator: "==", value: campaignId }],
      "created_at",
      "desc"
    );
  }

  /**
   * Link a policy to a campaign
   */
  async linkPolicy(policyId: string, campaignId: string): Promise<void> {
    await policyService.update(policyId, { campaign_id: campaignId } as Partial<Policy>);
    await this.refreshCampaignMetrics(campaignId);
  }

  /**
   * Unlink a policy from a campaign
   */
  async unlinkPolicy(policyId: string, campaignId: string): Promise<void> {
    await policyService.update(policyId, { campaign_id: "" } as Partial<Policy>);
    await this.refreshCampaignMetrics(campaignId);
  }

  /**
   * Refresh campaign metrics (linked count, premium, ROI)
   */
  async refreshCampaignMetrics(campaignId: string): Promise<void> {
    const campaign = await this.getById(campaignId);
    if (!campaign) return;

    const policies = await this.getLinkedPolicies(campaignId);
    const totalPremium = policies.reduce((sum, p) => sum + (p.premium_amount || 0), 0);
    const budget = campaign.budget || 0;
    const roi = budget > 0 ? ((totalPremium - budget) / budget) * 100 : 0;

    await this.update(campaignId, {
      linked_policies_count: policies.length,
      total_premium_generated: totalPremium,
      roi: Math.round(roi * 100) / 100,
    } as Partial<Campaign>);
  }

  /**
   * Get campaign stats with ROI
   */
  async getStats(): Promise<{
    total: number;
    byStatus: Record<string, number>;
    byChannel: Record<string, number>;
    totalBudget: number;
    totalPremiumGenerated: number;
    overallROI: number;
    totalLinkedPolicies: number;
  }> {
    const all = await this.getRecent();
    const byStatus: Record<string, number> = {};
    const byChannel: Record<string, number> = {};
    let totalBudget = 0;
    let totalPremium = 0;
    let totalLinkedPolicies = 0;

    for (const c of all) {
      const st = c.status || "draft";
      byStatus[st] = (byStatus[st] || 0) + 1;
      byChannel[c.channel] = (byChannel[c.channel] || 0) + 1;
      totalBudget += c.budget || 0;
      totalPremium += c.total_premium_generated || 0;
      totalLinkedPolicies += c.linked_policies_count || 0;
    }

    const overallROI = totalBudget > 0
      ? Math.round(((totalPremium - totalBudget) / totalBudget) * 100 * 100) / 100
      : 0;

    return {
      total: all.length,
      byStatus,
      byChannel,
      totalBudget,
      totalPremiumGenerated: totalPremium,
      overallROI,
      totalLinkedPolicies,
    };
  }

  /**
   * Refresh all campaign metrics (batch)
   */
  async refreshAllMetrics(): Promise<void> {
    const campaigns = await this.getRecent();
    for (const campaign of campaigns) {
      await this.refreshCampaignMetrics(campaign.id);
    }
  }
}

export const campaignService = new CampaignService();

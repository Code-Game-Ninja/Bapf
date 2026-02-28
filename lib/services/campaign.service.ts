/**
 * Firestore Campaign & Archive Services
 */

import {
  collection, doc, addDoc, updateDoc, deleteDoc, getDoc,
  query, where, orderBy, getDocs, serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { Campaign, Policy } from "@/lib/types";
import { stripUndefined } from "@/lib/helpers/firestore-helpers";

// ── Campaign ─────────────────────────────────────────────────────

export async function getCampaignById(id: string): Promise<Campaign | null> {
  const snap = await getDoc(doc(db, "campaigns", id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Campaign) : null;
}

export async function createCampaign(data: Omit<Campaign, "id" | "createdAt" | "updatedAt">): Promise<Campaign> {
  const ref = await addDoc(collection(db, "campaigns"), stripUndefined({ ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  return { id: ref.id, ...data } as Campaign;
}

export async function updateCampaign(id: string, data: Partial<Campaign>): Promise<void> {
  await updateDoc(doc(db, "campaigns", id), stripUndefined({ ...data, updatedAt: serverTimestamp() }));
}

export async function deleteCampaign(id: string): Promise<void> {
  await deleteDoc(doc(db, "campaigns", id));
}

export async function getCampaignStats() {
  const snap = await getDocs(collection(db, "campaigns"));
  const campaigns = snap.docs.map((d) => d.data());
  const totalBudget = campaigns.reduce((s, c) => s + ((c.budget as number) || 0), 0);
  const totalPremiumGenerated = campaigns.reduce((s, c) => s + ((c.total_premium_generated as number) || 0), 0);
  return {
    total: campaigns.length,
    active: campaigns.filter((c) => c.status === "active").length,
    completed: campaigns.filter((c) => c.status === "completed").length,
    draft: campaigns.filter((c) => c.status === "draft").length,
    totalBudget,
    totalPremiumGenerated,
    overallROI: totalBudget > 0 ? Math.round(((totalPremiumGenerated - totalBudget) / totalBudget) * 100) : 0,
  };
}

export const campaignService = {
  getById: getCampaignById,
  create: createCampaign,
  update: updateCampaign,
  delete: deleteCampaign,
  getStats: getCampaignStats,
};

// ── Archive (non-active policies) ─────────────────────────────────

export async function getArchivedPolicies(): Promise<Policy[]> {
  const snap = await getDocs(
    query(
      collection(db, "policies"),
      where("status", "in", ["archived", "cancelled", "expired"]),
      orderBy("updatedAt", "desc")
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Policy));
}

export async function getArchivedByStatus(status: string): Promise<Policy[]> {
  const snap = await getDocs(
    query(collection(db, "policies"), where("status", "==", status), orderBy("updatedAt", "desc"))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Policy));
}

export async function getArchiveStats() {
  const snap = await getDocs(
    query(collection(db, "policies"), where("status", "in", ["archived", "cancelled", "expired"]))
  );
  const policies = snap.docs.map((d) => d.data());
  return {
    total: policies.length,
    archived: policies.filter((p) => p.status === "archived").length,
    cancelled: policies.filter((p) => p.status === "cancelled").length,
    expired: policies.filter((p) => p.status === "expired").length,
  };
}

export async function restorePolicy(id: string): Promise<void> {
  await updateDoc(doc(db, "policies", id), { status: "active", updatedAt: serverTimestamp() });
}

export const archiveService = {
  getAll: getArchivedPolicies,
  getByStatus: getArchivedByStatus,
  getStats: getArchiveStats,
  restore: restorePolicy,
  restorePolicy,
};

"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { 
  Loader2, 
  Save, 
  UserPlus, 
  Building2, 
  User, 
  ShieldCheck
} from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import { manualCustomerValidationSchema, type ManualCustomerFormData } from "@/lib/validations/customer";
import { customerService } from "@/lib/services/customer.service";
import { auditLogService } from "@/lib/services/audit-log.service";
import { useAuth } from "@/lib/context/auth-context";
import { invalidateCustomers } from "@/lib/hooks/use-customers";
import { friendlyError } from "@/lib/helpers/friendly-error";

import { Form } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { BasicInfo } from "./basic-info";
import { IndividualDetails } from "./individual-details";
import { CorporateDetails } from "./corporate-details";
import { CorporateMembers } from "./corporate-members";
import { FamilyDetails } from "./family-details";
import { DocumentUpload } from "./document-upload";

/**
 * Manual Customer creation form
 * Supports both Individual and Corporate entities
 */
export function ManualCustomerForm() {
  const router = useRouter();
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);

  const form = useForm<ManualCustomerFormData>({
    resolver: zodResolver(manualCustomerValidationSchema as any),
    defaultValues: {
      type: "individual",
      name: "",
      email: "",
      phone: "",
      assigned_to: "",
      dob: "",
      gender: "male",
      family_members: [],
      corporate_members: [],
      documents: [],
    } as any,
  });

  const type = form.watch("type");

  const onSubmit = async (values: any) => {
    const data = values as ManualCustomerFormData;
    if (!user) {
      toast.error("You must be logged in to create a customer");
      return;
    }
    setSaving(true);

    try {
      const result = await customerService.createManualCustomer(data, user.id);
      
      await auditLogService.logAction(
        user.id,
        user.name,
        "create",
        "customer",
        `Created manual ${data.type} customer: ${data.name} (${result.uid})`
      );

      toast.success(`${data.type.charAt(0).toUpperCase() + data.type.slice(1)} customer created successfully`);
      invalidateCustomers();
      
      // Navigate to customer profile
      router.push(`/dashboard/customers/${result.id}`);
    } catch (error: any) {
      toast.error(friendlyError(error, "Failed to create customer"));
      console.error("[ManualCustomerForm] Error:", error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 animate-in fade-in duration-500">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold font-cabin tracking-tight flex items-center gap-2">
              <UserPlus className="w-8 h-8 text-primary" />
              Add Manual Customer
            </h1>
            <p className="text-muted-foreground mt-1 text-lg">
              Create a new production-grade record in the unified Customer Master.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              disabled={saving}
              className="px-6"
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={saving} 
              className="gap-2 px-8 shadow-lg shadow-primary/20"
            >
              {saving ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Save className="w-5 h-5" />
              )}
              {saving ? "Creating..." : "Save Customer"}
            </Button>
          </div>
        </div>

        {/* Entity Type Selection */}
        <Card className="p-1 bg-muted/30 border-primary/10">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                form.setValue("type", "individual");
              }}
              className={`flex items-center justify-center gap-3 py-4 rounded-xl transition-all duration-300 ${
                type === "individual" 
                ? "bg-background text-primary shadow-sm border border-primary/20 scale-[1.01]" 
                : "text-muted-foreground hover:bg-muted/50"
              }`}
            >
              <User className={`w-6 h-6 ${type === "individual" ? "text-primary" : ""}`} />
              <span className="text-xl font-semibold">Individual Entity</span>
            </button>
            <button
              type="button"
              onClick={() => {
                form.setValue("type", "corporate");
              }}
              className={`flex items-center justify-center gap-3 py-4 rounded-xl transition-all duration-300 ${
                type === "corporate" 
                ? "bg-background text-primary shadow-sm border border-primary/20 scale-[1.01]" 
                : "text-muted-foreground hover:bg-muted/50"
              }`}
            >
              <Building2 className={`w-6 h-6 ${type === "corporate" ? "text-primary" : ""}`} />
              <span className="text-xl font-semibold">Corporate Entity</span>
            </button>
          </div>
        </Card>

        {/* Form Sections */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            {/* 1. Basic Information */}
            <BasicInfo form={form as any} />

            {/* 2. Entity Specific Details */}
            {type === "individual" ? (
              <>
                <IndividualDetails form={form as any} />
                <FamilyDetails form={form as any} />
              </>
            ) : (
              <>
                <CorporateDetails form={form as any} />
                <CorporateMembers form={form as any} />
              </>
            )}
          </div>

          <div className="space-y-8">
            {/* 4. Document Repository */}
            <DocumentUpload form={form as any} />
            
            {/* Quality Check Card */}
            <Card className="p-6 bg-primary/5 border-primary/20 overflow-hidden relative">
              <div className="absolute top-0 right-0 p-4 opacity-10">
                <ShieldCheck className="w-24 h-24" />
              </div>
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                Entity Health
              </h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between items-center py-2 border-b border-primary/10">
                  <span className="text-muted-foreground">Entity Type</span>
                  <span className="font-semibold capitalize">{type}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-primary/10">
                  <span className="text-muted-foreground">Compliance</span>
                  <span className="text-yellow-500 font-semibold italic">Awaiting Docs</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-primary/10">
                  <span className="text-muted-foreground">Assignment</span>
                  <span className="font-semibold truncate max-w-[120px]">
                    {form.watch("assigned_to") ? "Configured" : "MISSING"}
                  </span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-6 leading-relaxed">
                Records created manually bypass standard lead verification but require full KYC documentation.
              </p>
            </Card>
          </div>
        </div>
      </form>
    </Form>
  );
}

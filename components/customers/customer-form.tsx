"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "framer-motion";
import { Loader2, Copy, Check, UserPlus, Save } from "lucide-react";
import { toast } from "sonner";

import { customerService } from "@/lib/firebase/services/customer.service";
import { auditLogService } from "@/lib/firebase/services/audit-log.service";
import { useAuth } from "@/lib/context/auth-context";
import { invalidateCustomers } from "@/lib/hooks/use-customers";
import { friendlyError } from "@/lib/utils/friendly-error";
import {
  customerSchema,
  CustomerFormData,
  INDIAN_STATES,
} from "@/lib/validations/customer";
import { Customer } from "@/lib/types";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface CustomerFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editData?: Customer | null;
  onSuccess?: (customer: { id: string; uid: string }) => void;
}

export function CustomerForm({
  open,
  onOpenChange,
  editData,
  onSuccess,
}: CustomerFormProps) {
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [createdUID, setCreatedUID] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isEdit = !!editData;

  const form = useForm<CustomerFormData>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: editData?.name || "",
      email: editData?.email || "",
      phone: editData?.phone || "",
      address: editData?.address || "",
      city: editData?.city || "",
      state: editData?.state || "",
      pincode: editData?.pincode || "",
    },
  });

  // Re-initialize form when editData changes (e.g. editing a different customer)
  useEffect(() => {
    if (open) {
      form.reset({
        name: editData?.name || "",
        email: editData?.email || "",
        phone: editData?.phone || "",
        address: editData?.address || "",
        city: editData?.city || "",
        state: editData?.state || "",
        pincode: editData?.pincode || "",
      });
    }
  }, [editData, open, form]);

  const handleEmailBlur = async () => {
    const email = form.getValues("email");
    if (!email || form.formState.errors.email) return;
    const exists = await customerService.emailExists(
      email,
      editData?.id
    );
    if (exists) {
      form.setError("email", {
        type: "manual",
        message: "This email is already registered to another customer",
      });
    }
  };

  const handlePhoneBlur = async () => {
    const phone = form.getValues("phone");
    if (!phone || form.formState.errors.phone) return;
    const exists = await customerService.phoneExists(
      phone,
      editData?.id
    );
    if (exists) {
      form.setError("phone", {
        type: "manual",
        message: "This phone number is already registered",
      });
    }
  };

  const onSubmit = async (data: CustomerFormData) => {
    if (!user) return;
    setSaving(true);

    try {
      // Clean optional empty strings to undefined
      const cleanData = {
        ...data,
        address: data.address || undefined,
        city: data.city || undefined,
        state: data.state || undefined,
        pincode: data.pincode || undefined,
      };

      if (isEdit && editData) {
        await customerService.update(editData.id, cleanData);
        await auditLogService.logAction(
          user.id,
          user.name,
          "update",
          "customer",
          `Updated customer: ${data.name} (${editData.uid})`
        );
        toast.success("Customer updated successfully");
        invalidateCustomers();
        onOpenChange(false);
        onSuccess?.({ id: editData.id, uid: editData.uid });
      } else {
        const result = await customerService.createCustomer({
          ...cleanData,
          created_by: user.id,
        });
        await auditLogService.logAction(
          user.id,
          user.name,
          "create",
          "customer",
          `Created customer: ${data.name} (${result.uid})`
        );
        setCreatedUID(result.uid);
        toast.success(`Customer created — UID: ${result.uid}`);
        invalidateCustomers();
        onSuccess?.(result);
      }
    } catch (error: unknown) {
      toast.error(friendlyError(error, "Failed to save customer"));
    } finally {
      setSaving(false);
    }
  };

  const handleCopyUID = async () => {
    if (!createdUID) return;
    await navigator.clipboard.writeText(createdUID);
    setCopied(true);
    toast.success("UID copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClose = () => {
    form.reset();
    setCreatedUID(null);
    setCopied(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[520px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-cabin uppercase tracking-wider">
            {isEdit ? "Edit Customer" : "Add New Customer"}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {isEdit
              ? `Editing ${editData?.name} (${editData?.uid})`
              : "Fill in the customer details. UID will be auto-generated."}
          </DialogDescription>
        </DialogHeader>

        {/* Success state — show UID */}
        {createdUID && !isEdit ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center gap-4 py-6"
          >
            <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center">
              <Check className="w-8 h-8 text-green-400" />
            </div>
            <div className="text-center">
              <p className="text-sm text-muted-foreground mb-1">Customer UID</p>
              <p className="text-3xl font-cabin font-bold text-[#EEAE9D] tracking-widest">
                {createdUID}
              </p>
            </div>
            <Button
              variant="outline"
              onClick={handleCopyUID}
              className="gap-2"
            >
              {copied ? (
                <Check className="w-4 h-4" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              {copied ? "Copied!" : "Copy UID"}
            </Button>
            <Button variant="ghost" onClick={handleClose} className="text-sm">
              Close
            </Button>
          </motion.div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {/* Name */}
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="font-quicksand uppercase tracking-wider text-xs">
                      Full Name <span className="text-red-400">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Rajesh Kumar"
                        {...field}
                        autoFocus
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Phone & Email row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-quicksand uppercase tracking-wider text-xs">
                        Phone <span className="text-red-400">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="9876543210"
                          maxLength={10}
                          {...field}
                          onBlur={() => {
                            field.onBlur();
                            handlePhoneBlur();
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-quicksand uppercase tracking-wider text-xs">
                        Email <span className="text-red-400">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="customer@email.com"
                          {...field}
                          onBlur={() => {
                            field.onBlur();
                            handleEmailBlur();
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Address */}
              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="font-quicksand uppercase tracking-wider text-xs">
                      Address
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Street address..."
                        rows={2}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* City, State, Pincode row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="city"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-quicksand uppercase tracking-wider text-xs">
                        City
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="Mumbai" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="state"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-quicksand uppercase tracking-wider text-xs">
                        State
                      </FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="max-h-[200px]">
                          {INDIAN_STATES.map((state) => (
                            <SelectItem key={state} value={state}>
                              {state}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="pincode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-quicksand uppercase tracking-wider text-xs">
                        Pincode
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="400001"
                          maxLength={6}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleClose}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving} className="gap-2">
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isEdit ? (
                    <Save className="w-4 h-4" />
                  ) : (
                    <UserPlus className="w-4 h-4" />
                  )}
                  {saving
                    ? "Saving..."
                    : isEdit
                    ? "Update Customer"
                    : "Create Customer"}
                </Button>
              </div>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}

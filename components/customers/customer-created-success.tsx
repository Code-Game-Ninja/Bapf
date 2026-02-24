"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Copy, Mail, KeyRound, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface CustomerCreatedSuccessProps {
  uid: string;
  copied: boolean;
  onCopy: () => void;
  onClose: () => void;
  portalCredentials?: {
    email: string;
    password: string;
    emailSent: boolean;
  } | null;
}

export function CustomerCreatedSuccess({
  uid,
  copied,
  onCopy,
  onClose,
  portalCredentials,
}: CustomerCreatedSuccessProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const handleCopyCredentials = async () => {
    if (!portalCredentials) return;
    const text = `Customer Portal Login\nEmail: ${portalCredentials.email}\nPassword: ${portalCredentials.password}`;
    await navigator.clipboard.writeText(text);
    setCopiedCreds(true);
    toast.success("Portal credentials copied!");
    setTimeout(() => setCopiedCreds(false), 2000);
  };

  return (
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
        <p className="text-3xl font-cabin font-bold text-primary tracking-widest">
          {uid}
        </p>
      </div>
      <Button variant="outline" onClick={onCopy} className="gap-2">
        {copied ? (
          <Check className="w-4 h-4" />
        ) : (
          <Copy className="w-4 h-4" />
        )}
        {copied ? "Copied!" : "Copy UID"}
      </Button>

      {/* Portal Credentials Section */}
      {portalCredentials && (
        <div className="w-full mt-2 border rounded-lg bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800">
          <div className="px-4 py-3 border-b border-blue-200 dark:border-blue-800">
            <p className="text-sm font-semibold text-blue-800 dark:text-blue-300 flex items-center gap-2">
              <KeyRound className="w-4 h-4" />
              Customer Portal Credentials
            </p>
            {portalCredentials.emailSent ? (
              <p className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1 mt-1">
                <Mail className="w-3 h-3" />
                Sent to customer&apos;s email
              </p>
            ) : (
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                Email not sent — share manually
              </p>
            )}
          </div>
          <div className="px-4 py-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Email</span>
              <span className="text-sm font-medium">{portalCredentials.email}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Password</span>
              <div className="flex items-center gap-2">
                <span className="text-sm font-mono font-medium">
                  {showPassword ? portalCredentials.password : "••••••••••"}
                </span>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
          <div className="px-4 pb-3">
            <Button
              variant="outline"
              size="sm"
              className="w-full gap-2"
              onClick={handleCopyCredentials}
            >
              {copiedCreds ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedCreds ? "Copied!" : "Copy Credentials"}
            </Button>
          </div>
        </div>
      )}

      <Button variant="ghost" onClick={onClose} className="text-sm">
        Close
      </Button>
    </motion.div>
  );
}

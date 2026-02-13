"use client";

import { motion } from "framer-motion";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CustomerCreatedSuccessProps {
  uid: string;
  copied: boolean;
  onCopy: () => void;
  onClose: () => void;
}

export function CustomerCreatedSuccess({
  uid,
  copied,
  onCopy,
  onClose,
}: CustomerCreatedSuccessProps) {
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
      <Button variant="ghost" onClick={onClose} className="text-sm">
        Close
      </Button>
    </motion.div>
  );
}

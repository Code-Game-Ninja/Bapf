"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { 
  FileText, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight, 
  ShieldCheck, 
  User, 
  Car, 
  RefreshCcw,
  Zap,
  Info
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface Props {
  file: File | null;
  extractedData: any;
  onConfirm: (data: any) => void;
  onReplay: () => void;
  category: string | null;
}

export function SideBySideReview({ file, extractedData, onConfirm, onReplay, category }: Props) {
  const [formData, setFormData] = useState(extractedData);
  const fileUrl = file ? URL.createObjectURL(file) : null;
  const isImage = file?.type.startsWith("image/");

  const handleFieldChange = (key: string, value: string) => {
    setFormData((prev: any) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 h-[calc(100vh-280px)] min-h-[600px]">
      {/* Left Pane: Document Preview */}
      <div className="w-full lg:w-1/2 bg-card/60 backdrop-blur-xl border-2 border-border rounded-[2.5rem] overflow-hidden flex flex-col shadow-2xl">
        <div className="p-4 border-b border-border bg-muted/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-primary/20 flex items-center justify-center">
              <FileText className="h-4 w-4 text-primary" />
            </div>
            <span className="text-xs font-bold uppercase tracking-widest">{file?.name || "Source Document"}</span>
          </div>
          <Button variant="ghost" size="sm" onClick={onReplay} className="text-[10px] font-black uppercase">
            <RefreshCcw className="h-3 w-3 mr-2" /> Re-scan
          </Button>
        </div>
        <div className="flex-1 bg-black/5 relative flex items-center justify-center p-8">
          {fileUrl ? (
            isImage ? (
              <img src={fileUrl} alt="Policy Scan" className="max-w-full max-h-full object-contain shadow-2xl rounded-lg" />
            ) : (
              <iframe src={fileUrl} className="w-full h-full rounded-lg" title="Policy PDF" />
            )
          ) : (
            <div className="text-center space-y-4 opacity-30">
              <FileText className="h-16 w-16 mx-auto" />
              <p className="font-black uppercase tracking-tighter">Document visualization failed</p>
            </div>
          )}
          
          {/* OCR Highlight Overlay Mock */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.5, 0] }}
            transition={{ duration: 3, repeat: Infinity }}
            className="absolute inset-0 bg-primary/5 pointer-events-none"
          />
        </div>
      </div>

      {/* Right Pane: Field Review */}
      <div className="w-full lg:w-1/2 flex flex-col gap-6 overflow-y-auto pr-2">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-primary">
            <Zap className="h-5 w-5 fill-primary/20" />
            <h3 className="text-2xl font-black font-heading uppercase tracking-tight">AI Confidence Map</h3>
          </div>
          <p className="text-xs text-muted-foreground uppercase tracking-widest font-bold">Please verify the extracted values against the original document.</p>
        </div>

        <div className="space-y-8 pb-10">
          {/* Section: Customer Identity */}
          <div className="space-y-4">
             <h4 className="text-[10px] font-black uppercase tracking-[0.4em] text-muted-foreground border-b border-border pb-2 flex items-center gap-2">
                <User className="h-3.5 w-3.5" /> Insured's Primary Details
             </h4>
             <div className="grid grid-cols-1 gap-4">
                 <ReviewField 
                   label="Full Name" 
                   value={formData.name} 
                   onChange={(v: string) => handleFieldChange("name", v)} 
                   confidence={98}
                 />
                <div className="grid grid-cols-2 gap-4">
                    <ReviewField 
                     label="Mobile Number" 
                     value={formData.phone} 
                     onChange={(v: string) => handleFieldChange("phone", v)} 
                     confidence={92}
                   />
                    <ReviewField 
                     label="PAN Card" 
                     value={formData.pan} 
                     onChange={(v: string) => handleFieldChange("pan", v)} 
                     confidence={100}
                     isUppercase
                   />
                </div>
             </div>
          </div>

          {/* Section: Product Context (Dynamic based on category) */}
          <div className="space-y-4">
             <h4 className="text-[10px] font-black uppercase tracking-[0.4em] text-muted-foreground border-b border-border pb-2 flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5" /> Policy Schedule & Risks
             </h4>
             <div className="grid grid-cols-1 gap-4">
                {category === 'motor' ? (
                  <>
                     <ReviewField 
                       label="Registration Number" 
                       value={formData.reg_number} 
                       onChange={(v: string) => handleFieldChange("reg_number", v)} 
                       confidence={95}
                       isUppercase
                     />
                     <div className="grid grid-cols-2 gap-4">
                       <ReviewField label="Make" value={formData.make} onChange={(v: string) => handleFieldChange("make", v)} confidence={89} />
                       <ReviewField label="Model" value={formData.model} onChange={(v: string) => handleFieldChange("model", v)} confidence={85} />
                    </div>
                     <div className="grid grid-cols-3 gap-4">
                       <ReviewField label="Year" value={formData.mfg_year} onChange={(v: string) => handleFieldChange("mfg_year", v)} confidence={100} />
                       <ReviewField label="CC / GVW" value={formData.cc} onChange={(v: string) => handleFieldChange("cc", v)} confidence={70} />
                       <ReviewField label="NCB (%)" value={formData.ncb} onChange={(v: string) => handleFieldChange("ncb", v)} confidence={99} />
                    </div>
                  </>
                ) : (
                   <>
                    <ReviewField label="Policy Number" value={formData.policy_no} onChange={(v: string) => handleFieldChange("policy_no", v)} confidence={100} />
                    <div className="grid grid-cols-2 gap-4">
                       <ReviewField label="Sum Assured" value={formData.sum_assured} onChange={(v: string) => handleFieldChange("sum_assured", v)} confidence={95} />
                       <ReviewField label="Premium Amount" value={formData.premium} onChange={(v: string) => handleFieldChange("premium", v)} confidence={98} />
                    </div>
                  </>
                )}
             </div>
          </div>

          {/* Final Actions */}
          <div className="pt-6">
            <Button 
               className="h-16 w-full rounded-[2rem] bg-primary text-xl font-black uppercase tracking-[0.2em] shadow-xl hover:scale-[1.01] active:scale-[0.99] transition-all"
               onClick={() => onConfirm(formData)}
            >
               Confirm & Continue <ArrowRight className="ml-3 h-6 w-6" />
            </Button>
            <p className="text-center text-[10px] text-muted-foreground mt-4 font-bold uppercase tracking-widest opacity-60">
               Data will be mapped to a fresh business case
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

 interface ReviewFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  confidence: number;
  isUppercase?: boolean;
}

function ReviewField({ label, value, onChange, confidence, isUppercase = false }: ReviewFieldProps) {
  const isLowConfidence = confidence < 80;

  return (
    <div className="space-y-1.5 group">
      <div className="flex justify-between items-center px-1">
        <label className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground group-focus-within:text-primary transition-colors">
          {label}
        </label>
        <div className={cn(
          "flex items-center gap-1.5 px-2 py-0.5 rounded-full border",
          isLowConfidence ? "border-amber-500/30 bg-amber-500/5 text-amber-600" : "border-emerald-500/30 bg-emerald-500/5 text-emerald-600"
        )}>
          <span className="text-[8px] font-black uppercase">{confidence}% Match</span>
          {isLowConfidence && <AlertCircle className="h-2.5 w-2.5" />}
        </div>
      </div>
      <div className="relative group">
        <Input 
          value={value} 
          onChange={(e) => onChange(isUppercase ? e.target.value.toUpperCase() : e.target.value)}
          className={cn(
            "h-14 rounded-2xl border-2 bg-card/40 font-bold transition-all focus:ring-primary/20",
            isLowConfidence ? "border-amber-500/20 focus:border-amber-500/50" : "border-border focus:border-primary/50",
            isUppercase && "uppercase"
          )}
        />
        {isLowConfidence && (
          <div className="absolute top-1/2 -right-12 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
            <div className="bg-amber-500 text-white text-[8px] font-black px-2 py-1 rounded shadow-lg whitespace-nowrap">
              LOW CONFIDENCE
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

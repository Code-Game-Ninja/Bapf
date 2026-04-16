"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  ChevronLeft, 
  FilePlus2, 
  History, 
  Users2, 
  AlertCircle, 
  Upload, 
  FileCheck2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageTransition } from "@/lib/helpers/animations";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/context/auth-context";
import { customerService, businessCaseService } from "@/lib/services";
import { Customer } from "@/lib/types";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

// Sub-components
import { CategorySelection } from "./components/CategorySelection";
import { ActionSelection } from "./components/ActionSelection";
import { CustomerSelection } from "./components/CustomerSelection";
import { OCRUpload } from "./components/OCRUpload";
import { SideBySideReview } from "./components/SideBySideReview";
import { ProductForm } from "./components/ProductForm";
import { FinalSummary } from "./components/FinalSummary";

export default function IntakeDeskPage() {
  const { user } = useAuth();
  const router = useRouter();
  
  // -- Wizard State --
  const [step, setStep] = useState(0);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  
  // -- Data State --
  const [selection, setSelection] = useState({
    category: null as string | null,
    action: null as string | null,
  });
  const [customer, setCustomer] = useState<Customer | 'new' | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [productData, setProductData] = useState<any>({
    name: "", // For new customer overlay during review
    phone: "",
    pan: "",
  });

  const nextStep = () => setStep(s => s + 1);
  const prevStep = () => setStep(s => Math.max(0, s - 1));

  // -- Handlers --
  const handleCategorySelect = (id: string) => {
    setSelection(prev => ({ ...prev, category: id }));
    nextStep();
  };

  const handleActionSelect = (id: string) => {
    setSelection(prev => ({ ...prev, action: id }));
    nextStep();
  };

  const handleCustomerSelect = (cust: Customer | 'new') => {
    setCustomer(cust);
     if (cust !== 'new') {
       setProductData((prev: any) => ({ ...prev, name: cust.name, phone: cust.phone }));
     }
    nextStep();
  };

  const handleUpload = (file: File) => {
    setUploadedFile(file);
    setIsExtracting(true);
    
    // Simulate AI Extraction with High-Fidelity Depth
    setTimeout(() => {
      setProductData((prev: any) => ({
        ...prev,
        // Common
        policy_no: "POL-" + Math.random().toString(36).substring(7).toUpperCase(),
        premium: "12,500",
        name: prev.name || "SHIVA SHARMA",
        pan: prev.pan || "ABCDE1234F",
        
        // Motor Specifics
        reg_number: selection.category === 'motor' ? "MH-12-AB-9999" : prev.reg_number,
        make: selection.category === 'motor' ? "Maruti Suzuki" : prev.make,
        model: selection.category === 'motor' ? "Swift VXi" : prev.model,
        variant: selection.category === 'motor' ? "VXi (Manual)" : prev.variant,
        chassis_number: selection.category === 'motor' ? "MA3ER5678JK901234" : prev.chassis_number,
        engine_number: selection.category === 'motor' ? "K12M123456" : prev.engine_number,
        idv_vehicle: selection.category === 'motor' ? "450000" : prev.idv_vehicle,
        ncb_percent: selection.category === 'motor' ? "20" : prev.ncb_percent,
        rc_expiry: selection.category === 'motor' ? "2037-12-31" : prev.rc_expiry,
        fitness_expiry: selection.category === 'motor' ? "2027-04-15" : prev.fitness_expiry,
        
        // Life Specifics
        plan_name: selection.category === 'life' ? "HDFC Life Click 2 Protect" : prev.plan_name,
        sum_assured: selection.category === 'life' ? "10000000" : prev.sum_assured,
        policy_term: selection.category === 'life' ? "30" : prev.policy_term,
        risk_start_date: selection.category === 'life' ? "2024-04-10" : prev.risk_start_date,
      }));
      setIsExtracting(false);
      toast.success("Policy analysis complete • 94% Confidence");
      nextStep();
    }, 2000);
  };

  const handleSideBySideConfirm = (data: any) => {
    setProductData(data);
    nextStep();
  };

  const handleFinalExecution = async () => {
    if (!user) return;
    setIsExecuting(true);
    
    try {
      let finalCustomerId = (customer as Customer)?.id;

      // 1. Create New Customer if needed
      if (customer === 'new') {
        const newCust = await customerService.createCustomer({
          name: productData.name,
          phone: productData.phone,
          status: "active",
          type: "individual", // Default for simple intake
          entity_meta: { pan_number: productData.pan }
        }, user.id);
        finalCustomerId = newCust.id;
      }

      if (!finalCustomerId) throw new Error("Invalid customer mapping");

       // 2. Initial Case Creation with Unified Meta Strategy
       const bCase = await businessCaseService.createCase({
         case_number: `BCS-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
         customer_id: finalCustomerId,
         case_type: (selection.action as any) || "quote",
         lob: (selection.category as any) || "other",
         status: "open",
         priority: "medium",
         payload: { 
           source: "unified_intake",
           metadata: selection,
           product_data: productData,
           // Inject product-specific blocks for specialized engines
           motor_meta: selection.category === 'motor' ? {
             registration_number: productData.reg_number,
             make: productData.make,
             model: productData.model,
             chassis_number: productData.chassis_number,
             engine_number: productData.engine_number,
             ncb_percent: parseInt(productData.ncb_percent) || 0,
             idv_vehicle: parseInt(productData.idv_vehicle) || 0,
             addons: productData.addons || {}
           } : null,
           life_meta: selection.category === 'life' ? {
             plan_name: productData.plan_name,
             sum_assured: parseInt(productData.sum_assured) || 0,
             policy_term: parseInt(productData.policy_term) || 0,
             risk_start_date: productData.risk_start_date
           } : null,
           verification_needed: true
         },
         created_by: user.id
       });

      toast.success("Operational Workflow Initiated");
      router.push(`/dashboard/business-cases/${bCase.id}`);
    } catch (err: any) {
      toast.error(err.message || "Execution failed");
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <motion.div
      className="max-w-6xl mx-auto space-y-12 pb-20 pt-4"
      initial={pageTransition.initial}
      animate={pageTransition.animate}
      transition={pageTransition.transition}
    >
      {/* Dynamic Header */}
      <div className="relative">
        {step > 0 && (
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={prevStep}
            className="absolute -left-12 top-1 text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4 mr-1" /> Back
          </Button>
        )}
        
        <div className="text-center space-y-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-primary/20 bg-primary/5 text-primary text-[10px] font-black uppercase tracking-widest"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            Unified Intake Desk • Step {step + 1} of 7
          </motion.div>
          <motion.h1 className="text-5xl font-bold tracking-tighter font-heading">
            {step === 0 && <>Select a <span className="text-primary italic">Product Line</span></>}
            {step === 1 && <>Choose the <span className="text-primary italic">Operation</span></>}
            {step === 2 && <>Map to a <span className="text-primary italic">Client Identity</span></>}
            {step === 3 && <>Upload <span className="text-primary italic">Source Document</span></>}
            {step === 4 && <>Verify <span className="text-primary italic">Extraction Result</span></>}
            {step === 5 && <>Capture <span className="text-primary italic">Product Specifics</span></>}
            {step === 6 && <>Final <span className="text-primary italic">Execution</span></>}
          </motion.h1>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {step === 0 && (
          <motion.div key="step0" {...pageTransition} className="space-y-12">
            {/* Quick Access Top Bar */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {[
                { label: "Draft Intakes", icon: History, count: 3 },
                { label: "Recent Clients", icon: Users2, count: 12 },
                { label: "Urgent Exp", icon: AlertCircle, count: 2, urgent: true },
                { label: "Pending OCR", icon: Upload, count: 5 },
                { label: "IRDA Forms", icon: FileCheck2 },
              ].map((item) => (
                <div key={item.label} className={cn(
                  "flex items-center justify-between p-3 rounded-xl border border-border bg-card/40 hover:bg-card transition-all cursor-pointer group",
                  item.urgent && "border-rose-500/20 bg-rose-500/5"
                )}>
                  <div className="flex items-center gap-2">
                    <item.icon className={cn("h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors", item.urgent && "text-rose-500")} />
                    <span className="text-[10px] font-bold uppercase tracking-wider">{item.label}</span>
                  </div>
                </div>
              ))}
            </div>

            <CategorySelection onSelect={handleCategorySelect} />
          </motion.div>
        )}

        {step === 1 && <ActionSelection onSelect={handleActionSelect} />}
        {step === 2 && <CustomerSelection onSelect={handleCustomerSelect} />}
        {step === 3 && (
          <OCRUpload 
            onUpload={handleUpload} 
            onSkip={() => nextStep()} 
            isExtracting={isExtracting} 
          />
        )}
        {step === 4 && (
          <SideBySideReview 
            file={uploadedFile} 
            extractedData={productData} 
            category={selection.category}
            onConfirm={handleSideBySideConfirm}
            onReplay={() => setStep(3)}
          />
        )}
         {step === 5 && (
           <ProductForm 
             category={selection.category || 'other'} 
             data={productData} 
             onChange={(data: any) => setProductData((prev: any) => ({ ...prev, ...data }))}
             onNext={() => nextStep()} 
           />
         )}

         {step === 6 && (
           <FinalSummary 
             selection={selection} 
             customer={customer} 
             productData={productData}
             isCreating={isExecuting}
             onComplete={handleFinalExecution}
           />
         )}
      </AnimatePresence>
    </motion.div>
  );
}

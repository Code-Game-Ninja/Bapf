"use client";

import { useEffect, useMemo, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Shield,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Lock,
  ChevronRight,
  CheckCircle2,
  Globe,
  Activity,
} from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/context/auth-context";
import { supabase } from "@/lib/supabase/client";
import { ForgotPasswordDialog } from "@/components/auth/forgot-password-dialog";
import { DemoCredentialsPicker } from "@/components/auth/demo-credentials-picker";

type PortalType = "STAFF" | "CUSTOMER";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginForm = z.infer<typeof loginSchema>;

const portalContent: Record<
  PortalType,
  {
    title: string;
    description: string;
    features: string[];
    tagline: string;
  }
> = {
  STAFF: {
    title: "Corporate Admin Portal",
    description:
      "Manage insurance operations, policies, teams, and reporting from one central interface.",
    features: [
      "Policy Lifecycle Management",
      "Customer & Lead Operations",
      "Compliance & Audit Controls",
      "Analytics & Renewals",
    ],
    tagline: "Centralized Enterprise Operations",
  },
  CUSTOMER: {
    title: "Customer Wellness Hub",
    description:
      "Access your policy, track renewals, manage KYC documents, and stay connected with your advisor.",
    features: [
      "Policy & Renewal Visibility",
      "Real-Time Status Updates",
      "KYC Document Center",
      "Advisor Contact Access",
    ],
    tagline: "Your Personal Health Guardian",
  },
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#f9f7f2]">
          <Loader2 className="h-8 w-8 animate-spin text-[#5d787a]" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const searchParams = useSearchParams();
  const { login, user, loading: authLoading } = useAuth();
  const [selectedPortal, setSelectedPortal] = useState<PortalType>("STAFF");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const customerPortalBaseUrl = useMemo(() => {
    const raw = process.env.NEXT_PUBLIC_CUSTOMER_PORTAL_URL || "http://localhost:3001";
    return raw.replace(/\/$/, "");
  }, []);

  useEffect(() => {
    const portalParam = searchParams?.get("portal")?.toLowerCase();
    if (portalParam === "customer") {
      setSelectedPortal("CUSTOMER");
    }
  }, [searchParams]);

  const getSafeStaffRedirect = (): string => {
    const raw = searchParams?.get("redirect") || "/dashboard";
    if (!raw.startsWith("/") || raw.startsWith("//")) return "/dashboard";
    return raw;
  };

  useEffect(() => {
    if (!authLoading && user) {
      window.location.href = getSafeStaffRedirect();
    }
  }, [authLoading, user, searchParams]);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const handleCustomerHandoff = async () => {
    if (!customerPortalBaseUrl) {
      throw new Error("Customer portal URL is not configured. Set NEXT_PUBLIC_CUSTOMER_PORTAL_URL.");
    }

    if (typeof window !== "undefined") {
      const currentOrigin = window.location.origin.replace(/\/$/, "");
      if (currentOrigin === customerPortalBaseUrl) {
        throw new Error(
          "Customer portal URL points to this app. Set NEXT_PUBLIC_CUSTOMER_PORTAL_URL to the customer portal host."
        );
      }
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token || !session?.refresh_token) {
      throw new Error("Customer session not available for redirect");
    }

    const callbackParams = new URLSearchParams({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      next: "/dashboard",
    });

    window.location.href = `${customerPortalBaseUrl}/auth/callback?${callbackParams.toString()}`;
  };

  const onSubmit = async (data: LoginForm) => {
    setIsLoading(true);
    try {
      const accountType = await login(data.email, data.password);

      if (accountType === "staff") {
        toast.success("Welcome back!", {
          description: "Redirecting to admin dashboard...",
        });
        window.location.href = getSafeStaffRedirect();
        return;
      }

      toast.success("Welcome back!", {
        description: "Redirecting to customer portal...",
      });
      await handleCustomerHandoff();
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Login failed. Check your credentials.";

      if (
        message.includes("auth/invalid-credential") ||
        message.includes("auth/wrong-password") ||
        message.toLowerCase().includes("invalid")
      ) {
        toast.error("Invalid credentials", {
          description: "Please check your email and password.",
        });
      } else if (message.includes("locked")) {
        toast.error("Account locked", { description: message });
      } else if (message.includes("deactivated") || message.includes("inactive")) {
        toast.error("Account inactive", { description: message });
      } else if (message.includes("not found")) {
        toast.error("Profile not found", {
          description: "No linked account exists for this login.",
        });
      } else {
        toast.error("Login failed", { description: message });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const isLeftShift = selectedPortal === "CUSTOMER";

  return (
    <div className="min-h-screen w-full bg-[#f9f7f2] font-sans overflow-hidden selection:bg-[#5d787a]/20">
      <div className="relative flex min-h-screen w-full">
        <motion.div
          animate={{ x: isLeftShift ? "100%" : "0%" }}
          transition={{
            type: "spring",
            stiffness: 300,
            damping: 30,
            mass: 1,
            velocity: 0,
          }}
          className="absolute inset-0 w-1/2 hidden lg:flex flex-col justify-between p-16 bg-[#5d787a] text-white z-0"
        >
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white/10 backdrop-blur-xl flex items-center justify-center border border-white/20 shadow-2xl">
                <Shield className="w-6 h-6 text-white" />
              </div>
              <div>
                <span className="text-xl font-bold tracking-tight block leading-none">BP&AF</span>
                <span className="text-[10px] uppercase tracking-widest text-white/50 font-bold">
                  Insurance Brokers
                </span>
              </div>
            </div>

            <div className="pt-24 space-y-8 max-w-lg">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/10 text-[10px] font-bold uppercase tracking-wider text-white/80">
                  <Globe className="w-3 h-3" /> Global Servicing Standards
                </div>
                <h1 className="text-6xl font-bold leading-[1.05] tracking-tight">
                  {portalContent[selectedPortal].tagline}
                </h1>
              </div>
              <p className="text-xl text-white/70 leading-relaxed font-medium">
                {portalContent[selectedPortal].description}
              </p>
            </div>
          </div>

          <div className="space-y-10">
            <div className="grid grid-cols-2 gap-x-8 gap-y-4">
              {portalContent[selectedPortal].features.map((feature) => (
                <div
                  key={feature}
                  className="flex items-center gap-3 text-sm font-medium text-white/60 cursor-default"
                >
                  <div className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center">
                    <CheckCircle2 className="w-3 h-3 text-white/50" />
                  </div>
                  {feature}
                </div>
              ))}
            </div>
            <div className="pt-10 border-t border-white/10 flex items-center justify-between text-[11px] font-bold uppercase tracking-widest text-white/30">
              <p>© {new Date().getFullYear()} BP&AF Insurance Brokers Pvt. Ltd.</p>
              <div className="flex gap-6">
                <span>Privacy Policy</span>
                <span>Compliance</span>
                <span>Support Hub</span>
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div
          animate={{ x: isLeftShift ? "0%" : "100%" }}
          transition={{
            type: "spring",
            stiffness: 300,
            damping: 30,
            mass: 1,
          }}
          className="absolute inset-0 w-full lg:w-1/2 flex items-center justify-center p-8 lg:p-16 z-10"
        >
          <div className="w-full max-w-md space-y-10 bg-white/80 backdrop-blur-3xl p-12 rounded-[3.5rem] border border-[#eae0cc] shadow-[0_40px_100px_rgba(0,0,0,0.03)] relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-8 h-32 w-32 bg-linear-to-br from-[#5d787a]/5 to-transparent rounded-full -mr-16 -mt-16 blur-2xl group-hover:scale-150 transition-transform duration-1000" />

            <div className="space-y-3">
              <h2 className="text-4xl font-bold text-[#2f3e40] tracking-tight">
                {portalContent[selectedPortal].title}
              </h2>
              <div className="flex items-center gap-2">
                <div className="h-1 w-8 rounded-full bg-[#5d787a]" />
                <p className="text-[#a0a083] text-[11px] font-bold uppercase tracking-[0.2em]">
                  Authentication Hub
                </p>
              </div>
            </div>

            <div className="bg-[#f9f7f2] p-1.5 rounded-2xl flex gap-1 border border-[#eae0cc] shadow-inner relative overflow-hidden h-14">
              <motion.div
                layoutId="active-tab"
                className="absolute inset-y-1.5 rounded-xl bg-white shadow-sm border border-[#eae0cc]/50"
                initial={false}
                transition={{ type: "spring", stiffness: 400, damping: 35, mass: 1 }}
                style={{
                  left: selectedPortal === "STAFF" ? "6px" : "50%",
                  right: selectedPortal === "STAFF" ? "50%" : "6px",
                }}
              />
              {(["STAFF", "CUSTOMER"] as PortalType[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setSelectedPortal(p)}
                  className={`flex-1 rounded-xl text-[11px] font-bold uppercase tracking-[0.2em] transition-all relative z-10 ${
                    selectedPortal === p
                      ? "text-[#5d787a]"
                      : "text-[#798478] hover:text-[#4d6a6d]"
                  }`}
                >
                  {p === "STAFF" ? "Corporate Admin" : "Customer Access"}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-[#4d6a6d] uppercase tracking-[0.25em] ml-1">
                  Identity Qualifier
                </label>
                <div className="relative group/input">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#a0a083] group-focus-within/input:text-[#5d787a] transition-all" />
                  <input
                    type="email"
                    placeholder="official-id@company.com"
                    className="w-full h-14 bg-[#f9f7f2]/50 border-2 border-[#eae0cc] rounded-2xl pl-12 pr-4 text-sm font-medium outline-none focus:border-[#5d787a] focus:bg-white focus:ring-8 focus:ring-[#5d787a]/5 transition-all placeholder:text-[#a0a083]/50"
                    disabled={isLoading}
                    {...register("email")}
                  />
                </div>
                {errors.email && (
                  <p className="text-xs text-red-500">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-end px-1">
                  <label className="text-[10px] font-black text-[#4d6a6d] uppercase tracking-[0.25em]">
                    Access Key
                  </label>
                </div>
                <div className="relative group/input">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#a0a083] group-focus-within/input:text-[#5d787a] transition-all" />
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    className="w-full h-14 bg-[#f9f7f2]/50 border-2 border-[#eae0cc] rounded-2xl pl-12 pr-12 text-sm font-medium outline-none focus:border-[#5d787a] focus:bg-white focus:ring-8 focus:ring-[#5d787a]/5 transition-all placeholder:text-[#a0a083]/50"
                    disabled={isLoading}
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#798478] hover:text-[#2f3e40] transition-colors p-1 rounded-md hover:bg-[#f9f7f2]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-red-500">{errors.password.message}</p>
                )}
              </div>

              <button
                type="submit"
                className="flex items-center justify-center w-full h-14 bg-[#2f3e40] hover:bg-[#5d787a] text-white rounded-2xl font-black uppercase tracking-[0.15em] text-xs transition-all shadow-[0_20px_40px_rgba(47,62,64,0.1)] hover:shadow-[0_20px_40px_rgba(93,120,122,0.2)] group active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Authenticating
                  </>
                ) : (
                  <>
                    Confirm Identity
                    <ChevronRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            </form>

            <div className="flex flex-col items-center gap-4 pt-2">
              {selectedPortal === "STAFF" ? (
                <>
                  <ForgotPasswordDialog />
                  <DemoCredentialsPicker setValue={setValue} disabled={isLoading} />
                </>
              ) : (
                <div className="text-center text-xs font-semibold text-[#798478]">
                  Password reset is available after redirect to customer portal.
                </div>
              )}

              <div className="flex items-center gap-2 text-[10px] font-bold text-[#a0a083] uppercase tracking-widest bg-[#f9f7f2] px-4 py-2 rounded-full border border-[#eae0cc]">
                <Activity className="w-3 h-3 text-[#798478]" /> IRDAI Compliant Interface
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Shield, Eye, EyeOff, LogIn, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/context/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { pageTransition } from "@/lib/helpers/animations";
import { ForgotPasswordDialog } from "@/components/auth/forgot-password-dialog";
import { DemoCredentialsPicker } from "@/components/auth/demo-credentials-picker";

// ---- Schema ----
// Login should NOT enforce password_min_length — the admin may have set a shorter password.
// Only check that the field is not empty.
const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginForm = z.infer<typeof loginSchema>;

// ---- Component ----

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0a0a0a] via-background to-[#1a1a2e]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    }>
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, user, loading: authLoading } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  /** Sanitize redirect param — only allow relative paths starting with "/" */
  const getSafeRedirect = (): string => {
    const raw = searchParams?.get("redirect") || "/dashboard";
    // Block protocol-relative URLs (//evil.com), external URLs, and javascript: URIs
    if (!raw.startsWith("/") || raw.startsWith("//")) return "/dashboard";
    return raw;
  };

  // If already authenticated (e.g. page reload while logged in), redirect
  useEffect(() => {
    if (!authLoading && user) {
      window.location.href = getSafeRedirect();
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

  const onSubmit = async (data: LoginForm) => {
    setIsLoading(true);
    try {
      await login(data.email, data.password);
      toast.success("Welcome back!", { description: "Redirecting to dashboard..." });
      // Hard navigation to ensure __session cookie is sent with the request
      window.location.href = getSafeRedirect();
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Login failed. Check your credentials.";

      if (message.includes("auth/invalid-credential") || message.includes("auth/wrong-password")) {
        toast.error("Invalid credentials", { description: "Please check your email and password." });
      } else if (message.includes("locked")) {
        toast.error("Account locked", { description: message });
      } else if (message.includes("deactivated")) {
        toast.error("Account deactivated", { description: "Contact your administrator." });
      } else if (message.includes("not found")) {
        toast.error("User not found", { description: "No profile exists for this account." });
      } else {
        toast.error("Login failed", { description: message });
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-gradient-to-br from-[#0a0a0a] via-background to-[#1a1a2e] relative overflow-hidden">
      {/* Animated background orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-muted-foreground/10 rounded-full blur-3xl animate-pulse delay-1000" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-3xl" />
      </div>

      <motion.div
        {...pageTransition}
        className="w-full max-w-md relative z-10"
      >
        {/* Logo & Title */}
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 200, delay: 0.1 }}
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/20 border border-primary/30 mb-4"
          >
            <Shield className="w-8 h-8 text-primary" />
          </motion.div>
          <h1 className="text-2xl font-cabin font-bold text-foreground uppercase tracking-wider">
            BP & AF Insurance
          </h1>
          <p className="text-sm text-muted-foreground mt-1 font-quicksand uppercase tracking-wide">
            Insurance Operations Portal
          </p>
        </div>

        {/* Login Card */}
        <Card className="bg-background/80 backdrop-blur-xl border-muted-foreground/20 shadow-2xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-cabin text-foreground uppercase">
              Sign In
            </CardTitle>
            <CardDescription className="text-muted-foreground">
              Enter your credentials to access the portal
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="email" className="text-foreground/80 uppercase text-xs tracking-wider font-cabin">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@bpaf.com"
                  className="bg-primary-foreground border-muted-foreground/30 text-foreground placeholder:text-muted-foreground/50 focus:border-primary focus:ring-primary/20"
                  disabled={isLoading}
                  {...register("email")}
                />
                {errors.email && (
                  <p className="text-xs text-red-400">{errors.email.message}</p>
                )}
              </div>

              {/* Password */}
              <div className="space-y-2">
                <Label htmlFor="password" className="text-foreground/80 uppercase text-xs tracking-wider font-cabin">
                  Password
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    className="bg-primary-foreground border-muted-foreground/30 text-foreground placeholder:text-muted-foreground/50 focus:border-primary focus:ring-primary/20 pr-10"
                    disabled={isLoading}
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-red-400">{errors.password.message}</p>
                )}
              </div>

              {/* Submit */}
              <Button
                type="submit"
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-cabin font-bold uppercase tracking-wider"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4 mr-2" />
                    Sign In
                  </>
                )}
              </Button>
            </form>

            {/* Forgot Password */}
            <ForgotPasswordDialog />

            {/* Demo Mode — only visible in development */}
            <DemoCredentialsPicker setValue={setValue} disabled={isLoading} />
          </CardContent>
        </Card>

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground/50 mt-6 font-quicksand">
          &copy; {new Date().getFullYear()} BP & AF Insurance Broker Pvt. Ltd.
        </p>
      </motion.div>
    </div>
  );
}

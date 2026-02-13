"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Shield, Eye, EyeOff, LogIn, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/context/auth-context";
import { authService } from "@/lib/firebase/services/auth.service";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { pageTransition } from "@/lib/utils/animations";

// ---- Schema ----

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type LoginForm = z.infer<typeof loginSchema>;

// ---- Demo Credentials (dev-only — stripped from production bundle) ----

const DEMO_CREDENTIALS =
  process.env.NODE_ENV !== "production"
    ? {
        admin: { email: "admin@bpaf.in", password: "Admin@123" },
        manager: { email: "manager@bpaf.in", password: "Manager@123" },
        employee: { email: "employee@bpaf.in", password: "Employee@123" },
      }
    : null;

// ---- Component ----

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);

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
      router.push("/dashboard");
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Login failed. Check your credentials.";

      if (message.includes("auth/invalid-credential") || message.includes("auth/wrong-password")) {
        toast.error("Invalid credentials", { description: "Please check your email and password." });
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

  const fillDemo = (role: "admin" | "manager" | "employee") => {
    if (!DEMO_CREDENTIALS) return;
    const creds = DEMO_CREDENTIALS[role];
    setValue("email", creds.email);
    setValue("password", creds.password);
    toast.info(`Demo ${role} credentials filled`);
  };

  const handleForgotPassword = async () => {
    if (!resetEmail.trim()) {
      toast.error("Please enter your email address");
      return;
    }
    setResetLoading(true);
    try {
      await authService.sendPasswordResetEmail(resetEmail.trim());
      toast.success("Reset email sent!", {
        description: "Check your inbox for password reset instructions.",
      });
      setForgotOpen(false);
      setResetEmail("");
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to send reset email";
      if (message.includes("auth/user-not-found") || message.includes("auth/invalid-email")) {
        toast.error("Email not found", { description: "No account exists with this email." });
      } else {
        toast.error("Failed to send reset email", { description: message });
      }
    } finally {
      setResetLoading(false);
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
            <div className="mt-3 text-center">
              <Dialog open={forgotOpen} onOpenChange={(open) => { setForgotOpen(open); if (!open) setResetEmail(""); }}>
                <DialogTrigger asChild>
                  <button
                    type="button"
                    className="text-xs text-primary hover:text-primary/80 transition-colors uppercase tracking-wider font-cabin"
                  >
                    Forgot Password?
                  </button>
                </DialogTrigger>
                <DialogContent className="bg-background border-muted-foreground/20 sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle className="font-cabin text-foreground uppercase tracking-wider">
                      Reset Password
                    </DialogTitle>
                    <DialogDescription className="text-muted-foreground">
                      Enter your email address and we&apos;ll send you a link to reset your password.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 pt-2">
                    <div className="space-y-2">
                      <Label htmlFor="reset-email" className="text-foreground/80 uppercase text-xs tracking-wider font-cabin">
                        Email Address
                      </Label>
                      <Input
                        id="reset-email"
                        type="email"
                        placeholder="you@bpaf.com"
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleForgotPassword()}
                        className="bg-primary-foreground border-muted-foreground/30 text-foreground placeholder:text-muted-foreground/50 focus:border-primary focus:ring-primary/20"
                        disabled={resetLoading}
                      />
                    </div>
                    <Button
                      onClick={handleForgotPassword}
                      className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-cabin font-bold uppercase tracking-wider"
                      disabled={resetLoading}
                    >
                      {resetLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Sending...
                        </>
                      ) : (
                        <>
                          <Mail className="w-4 h-4 mr-2" />
                          Send Reset Link
                        </>
                      )}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {/* Demo Mode — only visible in development */}
            {DEMO_CREDENTIALS && (
              <div className="mt-6 pt-4 border-t border-muted-foreground/20">
                <p className="text-xs text-muted-foreground text-center mb-3 uppercase tracking-wider font-cabin">
                  Demo Mode
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(["admin", "manager", "employee"] as const).map((role) => (
                    <Button
                      key={role}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fillDemo(role)}
                      disabled={isLoading}
                      className="border-muted-foreground/30 text-foreground/70 hover:bg-primary/10 hover:border-primary/40 hover:text-primary uppercase text-xs font-cabin"
                    >
                      {role}
                    </Button>
                  ))}
                </div>
              </div>
            )}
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

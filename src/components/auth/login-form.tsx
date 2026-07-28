"use client";

import { useState } from "react";
import { motion, type Variants } from "framer-motion";
import { Eye, EyeOff, Lock, Mail, GraduationCap, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useLogin } from "@/hooks/use-auth";

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.1, duration: 0.5, ease: "easeOut" },
  }),
};

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { login, isLoading, error } = useLogin();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await login(email, password);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-ink-deep p-4 relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-[500px] h-[500px] rounded-full bg-ink-muted opacity-20 blur-[100px]" />
        <div className="absolute -bottom-40 -left-40 w-[600px] h-[600px] rounded-full bg-accent-gold opacity-10 blur-[120px]" />
      </div>

      <motion.div
        initial="hidden"
        animate="visible"
        className="relative z-10 w-full max-w-md"
      >
        {/* Logo */}
        <motion.div custom={0} variants={fadeUp} className="flex flex-col items-center mb-8">
          <motion.div
            whileHover={{ scale: 1.05, rotate: 5 }}
            className="flex h-16 w-16 items-center justify-center rounded-2xl glass-dark mb-4"
          >
            <GraduationCap className="h-8 w-8 text-white" />
          </motion.div>
          <h1 className="text-4xl font-display font-bold text-white tracking-wide">
            ZeePrep
          </h1>
          <p className="text-sm text-champagne-deep mt-1 flex items-center gap-1">
            <Sparkles className="h-3 w-3" />
            Smart Learning, Real Results
          </p>
        </motion.div>

        {/* Login Card */}
        <motion.div custom={1} variants={fadeUp}>
          <Card className="glass-warm border-none shadow-2xl">
            <CardHeader className="text-center pb-2">
              <h2 className="text-2xl font-display font-bold text-ink-deep">Welcome back</h2>
              <p className="text-sm text-text-on-light-muted">Sign in to your account to continue</p>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-5">
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-600 text-center"
                  >
                    {error}
                  </motion.div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="you@school.edu"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-10"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-10 pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <Button type="submit" className="w-full h-12 text-base" disabled={isLoading}>
                  {isLoading ? (
                    <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }} className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full" />
                  ) : (
                    "Sign In"
                  )}
                </Button>

                {/* Demo credentials */}
                <div className="rounded-xl bg-white/40 border border-white/50 p-4 space-y-2">
                  <p className="text-xs font-semibold text-ink-muted uppercase tracking-wider">Demo Credentials</p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { role: "Student", email: "student@zeeprep.com" },
                      { role: "Teacher", email: "teacher@zeeprep.com" },
                      { role: "Admin", email: "admin@zeeprep.com" },
                    ].map(({ role, email: demoEmail }) => (
                      <motion.button
                        key={role}
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => {
                          setEmail(demoEmail);
                          setPassword("demo1234");
                        }}
                        className="rounded-lg bg-white/60 border border-white/40 p-2 text-center hover:border-ink-mid/30 hover:bg-white/90 transition-all"
                      >
                        <span className="text-xs font-semibold text-ink-deep">{role}</span>
                      </motion.button>
                    ))}
                  </div>
                  <p className="text-[10px] text-text-on-light-muted text-center">Password: demo1234</p>
                </div>
              </form>
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>
    </div>
  );
}
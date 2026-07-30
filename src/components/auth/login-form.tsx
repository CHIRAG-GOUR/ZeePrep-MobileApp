"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLogin } from "@/hooks/use-auth";
import Link from "next/link";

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
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xl p-8">
      <h2 className="text-xl font-semibold text-slate-800 text-center mb-2">Welcome back</h2>
      <p className="text-sm text-slate-500 text-center mb-8">Sign in to start learning</p>

      {error && (
        <div className="mb-6 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 text-center">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Input
            id="email"
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl px-4 py-3 h-12 text-sm focus:outline-none focus:ring-2 focus:ring-[#8a1c24]"
            required
          />
        </div>

        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl px-4 py-3 pr-10 h-12 text-sm focus:outline-none focus:ring-2 focus:ring-[#8a1c24]"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
          >
            {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>

        <Button 
          type="submit" 
          className="w-full h-12 bg-[#8a1c24] hover:bg-[#6b151b] text-white rounded-xl font-medium transition-colors disabled:opacity-70 mt-2" 
          disabled={isLoading}
        >
          {isLoading ? (
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full"
            />
          ) : (
            "Sign in with Email"
          )}
        </Button>
        
        <div className="text-center pt-2 mb-6">
          <Link href="/signup" className="text-sm text-[#8a1c24] hover:text-[#6b151b] font-medium hover:underline focus:outline-none">
            Don&apos;t have an account? Register
          </Link>
        </div>

        {/* Demo credentials */}
        <div className="flex items-center gap-3 mb-6">
          <div className="flex-1 h-px bg-slate-200"></div>
          <span className="text-xs text-slate-400 font-medium">DEMO CREDENTIALS</span>
          <div className="flex-1 h-px bg-slate-200"></div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { role: "Student", email: "student@zeeprep.com" },
            { role: "Teacher", email: "teacher@zeeprep.com" },
            { role: "Admin", email: "admin@zeeprep.com" },
          ].map(({ role, email: demoEmail }) => (
            <button
              key={role}
              type="button"
              onClick={() => {
                setEmail(demoEmail);
                setPassword("demo1234");
              }}
              className="h-10 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium rounded-xl flex items-center justify-center text-xs transition-all shadow-sm"
            >
              {role}
            </button>
          ))}
        </div>
      </form>
    </div>
  );
}
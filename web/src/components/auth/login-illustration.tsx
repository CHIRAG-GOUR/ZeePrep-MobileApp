"use client";

import { motion } from "framer-motion";

export function LoginIllustration() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-slate-50 relative overflow-hidden p-8">
      {/* Gentle floating animation for the exact image */}
      <motion.div
        animate={{
          y: [-10, 10, -10],
        }}
        transition={{
          duration: 4,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="relative w-full max-w-2xl aspect-square flex items-center justify-center"
      >
        <img 
          src="/login-illustration.png" 
          alt="Login Illustration" 
          className="w-full h-full object-contain drop-shadow-xl"
        />
      </motion.div>
    </div>
  );
}

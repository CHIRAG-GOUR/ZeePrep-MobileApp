import type { Metadata } from "next";
import "./globals.css";
import { QueryProvider } from "@/providers/query-provider";
import { AuthProvider } from "@/providers/auth-provider";
import { ToastProvider } from "@/components/ui/toaster";

const inter = { variable: "--font-inter" };
const poppins = { variable: "--font-poppins" };
const jetbrainsMono = { variable: "--font-mono" };

export const metadata: Metadata = {
  title: "ZeePrep - Smart Learning Management System",
  description: "Adaptive testing, AI-powered tutoring, and deep analytics for students, teachers, and administrators.",
  keywords: ["LMS", "adaptive testing", "education", "analytics", "IRT"],
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    shortcut: ["/icon.svg"],
    apple: ["/icon.svg"],
  },
};

import { ThemeProvider } from "@/components/shared/theme-provider";

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${poppins.variable} ${jetbrainsMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-champagne font-sans text-text-on-light">
        <QueryProvider>
          <AuthProvider>
            <ThemeProvider>
              <ToastProvider>
                {children}
              </ToastProvider>
            </ThemeProvider>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
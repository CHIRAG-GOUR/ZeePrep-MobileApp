"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuthStore } from "@/stores/auth-store";
import { User, Mail, Shield, GraduationCap, Building2, BookOpen, Layers, Check } from "lucide-react";
import { getAssignedSubjectsForStudent } from "@/lib/streams";
import { updateDoc, doc } from "firebase/firestore";
import { db } from "@/lib/firebase";

const AVATARS = [
  { url: "/avatars/avatar-1.png", label: "Smart Glasses" },
  { url: "/avatars/avatar-2.png", label: "Cool Sunglasses" },
  { url: "/avatars/avatar-3.png", label: "Academic Scholar" },
  { url: "/avatars/avatar-4.png", label: "Creative Tech" },
  { url: "/avatars/avatar-5.png", label: "Student Leader" },
];

export default function StudentProfilePage() {
  const { user } = useAuthStore();
  const studentGrade = (user as unknown as Record<string, unknown>)?.grade || "6";
  const studentStream = (user as unknown as Record<string, unknown>)?.stream as any || undefined;
  const assignedSubjects = getAssignedSubjectsForStudent(String(studentGrade), studentStream);

  const [selectedAvatar, setSelectedAvatar] = useState<string>(user?.avatarUrl || AVATARS[0].url);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  const handleSaveAvatar = async (url: string) => {
    setSelectedAvatar(url);
    if (!user?.uid) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, "users", user.uid), { avatarUrl: url });
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 2000);
    } catch (err) {
      console.error("Failed to update avatar:", err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-black text-slate-900 font-display">Student Candidate Profile</h1>
        <p className="text-xs text-slate-500 mt-1">Academic credentials, assigned subjects, and enrollment details</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* User Card */}
        <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl md:col-span-1 space-y-4 text-center">
          <div className="h-24 w-24 rounded-3xl overflow-hidden bg-indigo-600 text-white flex items-center justify-center font-black text-2xl mx-auto shadow-lg shadow-indigo-200 border-2 border-indigo-500">
            {selectedAvatar ? (
              <img src={selectedAvatar} alt="Profile Avatar" className="h-full w-full object-cover" />
            ) : (
              user?.email?.charAt(0).toUpperCase() || "S"
            )}
          </div>
          <div>
            <h3 className="font-black text-base text-slate-900 font-display">{user?.name || user?.email?.split("@")[0] || "Student Candidate"}</h3>
            <p className="text-xs text-slate-500 font-medium mt-0.5">{user?.email}</p>
          </div>
          <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 font-bold uppercase text-[10px]">
            Grade {String(studentGrade)} Student
          </Badge>
        </Card>

        {/* Enrollment Metadata & Edit Form */}
        <Card className="figma-card bg-white border border-slate-200 rounded-3xl md:col-span-2">
          <CardHeader>
            <CardTitle className="font-display font-extrabold text-base text-slate-900 flex items-center gap-2">
              <User className="h-5 w-5 text-indigo-600" /> Personal Details & Professional 3D Avatar
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 text-xs font-bold text-slate-700">
            {/* Avatar Selector Grid */}
            <div className="space-y-2">
              <label className="text-slate-400 text-[10px] uppercase font-extrabold tracking-wider block">
                Choose 3D Student Avatar
              </label>
              <div className="flex items-center gap-3 overflow-x-auto pb-2">
                {AVATARS.map((av) => {
                  const isSelected = selectedAvatar === av.url;
                  return (
                    <button
                      key={av.url}
                      onClick={() => handleSaveAvatar(av.url)}
                      className={`relative h-14 w-14 rounded-2xl overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${
                        isSelected
                          ? "border-indigo-600 scale-105 shadow-md shadow-indigo-200 ring-2 ring-indigo-500/30"
                          : "border-slate-200 opacity-80 hover:opacity-100 hover:border-slate-300"
                      }`}
                      title={av.label}
                    >
                      <img src={av.url} alt={av.label} className="h-full w-full object-cover" />
                      {isSelected && (
                        <div className="absolute inset-0 bg-indigo-600/30 flex items-center justify-center">
                          <Check className="h-5 w-5 text-white drop-shadow-sm" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
              {savedMsg && (
                <p className="text-[11px] text-emerald-600 font-extrabold flex items-center gap-1 mt-1">
                  <Check className="h-3.5 w-3.5" /> Avatar saved successfully!
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-slate-400 text-[10px] uppercase font-bold">Full Name</label>
                <input type="text" defaultValue={user?.name || user?.email?.split("@")[0] || "Student"} className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 text-[10px] uppercase font-bold">Email Address</label>
                <input type="email" defaultValue={user?.email || ""} className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 text-[10px] uppercase font-bold">Phone Number</label>
                <input type="tel" defaultValue={user?.phone || ""} placeholder="+91 xxxxx xxxxx" className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 text-[10px] uppercase font-bold">Class / Grade</label>
                <input type="text" defaultValue={`Grade ${String(studentGrade)}`} readOnly className="w-full p-2.5 rounded-xl bg-slate-100 text-slate-500 border border-slate-200" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Enrolled Subjects List */}
      <Card className="figma-card bg-white border border-slate-200 rounded-3xl">
        <CardHeader>
          <CardTitle className="font-display font-extrabold text-base text-slate-900 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-indigo-600" /> Enrolled Curriculum Subjects
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {assignedSubjects.map((sub) => (
              <div key={sub.code} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="font-extrabold text-xs text-slate-800">{sub.name}</span>
                <Badge variant="outline" className="font-mono text-[9px] text-indigo-600 border-indigo-200">
                  {sub.code}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

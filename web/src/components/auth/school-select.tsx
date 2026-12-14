"use client";

import { useQuery } from "@tanstack/react-query";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";

export type School = { id: string; name: string };

/** Schools a user can join or be moved to (public list, managed by superadmins). */
export function useSchools() {
  return useQuery<School[]>({
    queryKey: ["schools"],
    queryFn: async () => {
      const snap = await getDocs(collection(db, "schools"));
      return snap.docs
        .map((d) => ({ id: d.id, name: String(d.get("name") || d.id) }))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    staleTime: 10 * 60 * 1000,
  });
}

export function SchoolSelect({ value, onChange, className, id = "schoolId" }: {
  value: string;
  onChange: (school: School) => void;
  className?: string;
  id?: string;
}) {
  const { data: schools = [], isLoading } = useSchools();
  return (
    <select
      id={id}
      aria-label="School"
      required
      value={value}
      onChange={(e) => {
        const school = schools.find((s) => s.id === e.target.value);
        if (school) onChange(school);
      }}
      className={className}
    >
      <option value="" disabled>{isLoading ? "Loading schools…" : "Choose your school"}</option>
      {schools.map((s) => (
        <option key={s.id} value={s.id}>{s.name}</option>
      ))}
    </select>
  );
}

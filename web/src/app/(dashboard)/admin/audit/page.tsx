"use client";

import { useQuery } from "@tanstack/react-query";
import { Activity, ShieldCheck, User, Clock, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getRecentAuditLogs } from "@/services/audit-log.service";
import type { AuditLogItem } from "@/types";

export default function AuditLogsPage() {
  const { data: logs = [], isLoading } = useQuery<AuditLogItem[]>({
    queryKey: ["admin-audit-logs"],
    queryFn: async () => {
      return await getRecentAuditLogs(50);
    },
    refetchInterval: 10000,
  });

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900 font-display flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-indigo-600" /> Platform Security Audit Logs
          </h1>
          <p className="text-xs text-slate-500 mt-1">Real-time system events, user actions, and administrative operations</p>
        </div>
        <Badge className="bg-indigo-50 text-indigo-700 font-mono text-xs py-1 px-3">
          Session 2026–27
        </Badge>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center min-h-[30vh]">
          <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
        </div>
      ) : logs.length === 0 ? (
        <Card className="figma-card p-10 bg-white border border-slate-200 rounded-3xl text-center">
          <Activity className="h-10 w-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-800">No Events Logged Yet</p>
          <p className="text-xs text-slate-500 mt-1">User uploads, exam creations, and admin actions will be securely logged here.</p>
        </Card>
      ) : (
        <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-6">
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 font-bold text-slate-700 border-b border-slate-200">
                  <th className="p-3">User</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">Target Details</th>
                  <th className="p-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {logs.map((log) => {
                  const dateStr = log.timestamp?.seconds
                    ? new Date(log.timestamp.seconds * 1000).toLocaleString()
                    : new Date().toLocaleString();

                  return (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="p-3 font-extrabold text-slate-900 flex items-center gap-2">
                        <User className="h-4 w-4 text-indigo-600" />
                        <span>{log.userName || log.userId}</span>
                      </td>
                      <td className="p-3">
                        <Badge className="bg-slate-100 text-slate-700 text-[10px] uppercase font-bold">
                          {log.userRole}
                        </Badge>
                      </td>
                      <td className="p-3 font-mono font-bold text-indigo-700">{log.action}</td>
                      <td className="p-3 font-medium text-slate-700">{log.target}</td>
                      <td className="p-3 text-slate-400 font-mono text-[11px] flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {dateStr}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

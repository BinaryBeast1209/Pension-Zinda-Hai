"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Lock, Plus, UserCog } from "lucide-react";
import type { Officer, Role } from "@pzh/api-client";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useQuery } from "@/lib/hooks";
import { fmtDate, hasRole, ROLE_LABEL } from "@/lib/utils";
import { Avatar, Badge, Button, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Select, Skeleton } from "@/components/ui";
import { useToast } from "@/components/toast";

const ROLE_TONE: Record<Role, "indigo" | "violet" | "cyan" | "emerald"> = {
  L1_OPERATOR: "cyan",
  L2_OFFICER: "indigo",
  L3_MANAGER: "violet",
  PDA_OFFICER: "emerald",
};

export default function OfficersPage() {
  const { officer } = useAuth();
  const toast = useToast();
  const allowed = hasRole(officer?.role, "L3_MANAGER");
  const { data, error, loading, reload } = useQuery<Officer[]>(() => api.gov.officers(), [], { enabled: allowed });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "L1_OPERATOR" as Role, org: officer?.org ?? "", district: "" });
  const [saving, setSaving] = useState(false);

  if (!allowed) {
    return (
      <div className="glass mx-auto mt-10 max-w-lg p-10 text-center">
        <Lock className="mx-auto h-8 w-8 text-slate-500" />
        <p className="mt-4 text-lg font-semibold text-slate-900">Managers only</p>
        <p className="mt-1 text-sm text-slate-600">Officer administration requires the L3 Manager role.</p>
      </div>
    );
  }

  const valid = form.name.trim().length > 2 && /\S+@\S+\.\S+/.test(form.email) && form.password.length >= 8 && form.org.trim().length > 2;

  const create = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      await api.gov.createOfficer({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        role: form.role,
        org: form.org.trim(),
        district: form.district || undefined,
      });
      toast({ tone: "success", title: "Officer created", description: `${form.name} can now sign in.` });
      setOpen(false);
      setForm({ name: "", email: "", password: "", role: "L1_OPERATOR", org: officer?.org ?? "", district: "" });
      void reload();
    } catch (e) {
      toast({ tone: "error", title: "Could not create officer", description: errorMessage(e) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Officers"
        description="Role-based access: L1 operators register and enrol, L2 officers review and check, L3 managers administer. PDA officers use the bank portal."
        actions={
          <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>
            Add officer
          </Button>
        }
      />

      {error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading && !data ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
      ) : data && data.length === 0 ? (
        <div className="glass">
          <EmptyState title="No officers" icon={<UserCog className="h-3.5 w-3.5" />} />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data?.map((o, i) => (
            <motion.div key={o.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} className="glass p-5">
              <div className="flex items-start gap-4">
                <Avatar name={o.name} size={46} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-semibold text-slate-900">{o.name}</p>
                    {o.id === officer?.id && <Badge tone="neutral">You</Badge>}
                  </div>
                  <p className="truncate font-mono text-xs text-slate-500">{o.email}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Badge tone={ROLE_TONE[o.role]}>{ROLE_LABEL[o.role]}</Badge>
                    <Badge tone={o.active ? "emerald" : "slate"} dot>
                      {o.active ? "Active" : "Disabled"}
                    </Badge>
                  </div>
                </div>
              </div>
              <div className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-500">
                <p className="truncate">{o.org}</p>
                <p className="mt-0.5">
                  {o.district ? `${o.district} · ` : ""}since {fmtDate(o.created_at)}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add officer"
        subtitle="The officer will sign in with this email and temporary password."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" disabled={!valid} loading={saving} onClick={create}>
              Create officer
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" required>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Official email" required>
            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@pzh.gov.in" />
          </Field>
          <Field label="Temporary password" required hint="Minimum 8 characters">
            <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <Field label="Role" required>
            <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Organisation" required className="sm:col-span-2">
            <Input value={form.org} onChange={(e) => setForm({ ...form, org: e.target.value })} />
          </Field>
          <Field label="District" hint="Optional">
            <Input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

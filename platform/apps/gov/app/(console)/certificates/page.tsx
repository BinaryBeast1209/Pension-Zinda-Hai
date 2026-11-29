"use client";

import Link from "next/link";
import { useState } from "react";
import { Ban, ExternalLink, FileCheck2, QrCode, Search, ShieldCheck } from "lucide-react";
import type { Certificate, Paged } from "@pzh/api-client";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useDebounced, useQuery } from "@/lib/hooks";
import { fmtDate, hasRole, truncHash } from "@/lib/utils";
import { Button, Card, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Pagination, TableSkeleton, Textarea, tableCls, Badge } from "@/components/ui";
import { CertificateStatusBadge } from "@/components/status";
import { useToast } from "@/components/toast";
import { DictateButton } from "@/components/dictate";

const METHOD_LABEL: Record<Certificate["method"], string> = {
  voice_auto: "Voice · automatic",
  voice_reviewed: "Voice · reviewed",
  assisted: "Assisted call",
  manual: "Manual",
};

export default function CertificatesPage() {
  const { officer } = useAuth();
  const toast = useToast();
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 300);
  const [page, setPage] = useState(1);
  const size = 15;
  const { data, error, loading, reload } = useQuery<Paged<Certificate>>(() => api.gov.certificates({ q: dq || undefined, page, size }), [dq, page]);
  const [revoking, setRevoking] = useState<Certificate | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const canRevoke = hasRole(officer?.role, "L2_OFFICER");

  const revoke = async () => {
    if (!revoking || reason.trim().length < 8) return;
    setBusy(true);
    try {
      await api.gov.revokeCertificate(revoking.id, reason.trim());
      toast({ tone: "warning", title: "Certificate revoked", description: `${revoking.certificate_number} · the bank has been notified.` });
      setRevoking(null);
      setReason("");
      void reload();
    } catch (e) {
      toast({ tone: "error", title: "Could not revoke", description: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Assurance"
        title="Life certificates"
        description="Every certificate is signed with the pension department’s Ed25519 key and carries a QR code any bank can verify offline."
        actions={
          <Badge tone="cyan">
            <ShieldCheck className="h-3.5 w-3.5" /> Ed25519 signed
          </Badge>
        }
      />

      <Card bodyClassName="p-0">
        <div className="flex items-center gap-3 border-b border-white/[0.06] p-4">
          <Input
            className="max-w-md"
            placeholder="Certificate number, pensioner name or PPO"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            leading={<Search className="h-4 w-4" />}
          />
        </div>

        {error && !data ? (
          <div className="p-5">
            <ErrorState message={error} onRetry={reload} />
          </div>
        ) : loading && !data ? (
          <TableSkeleton rows={8} cols={6} />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No certificates yet" description="Certificates appear here as soon as a pensioner is verified." icon={<FileCheck2 className="h-3.5 w-3.5" />} />
        ) : (
          <div className={tableCls.wrap}>
            <table className={tableCls.table}>
              <thead>
                <tr>
                  <th className={tableCls.th}>Certificate</th>
                  <th className={tableCls.th}>Pensioner</th>
                  <th className={tableCls.th}>Method</th>
                  <th className={tableCls.th}>Validity</th>
                  <th className={tableCls.th}>Signature</th>
                  <th className={tableCls.th}>Status</th>
                  <th className={tableCls.th} />
                </tr>
              </thead>
              <tbody>
                {data?.items.map((c) => (
                  <tr key={c.id} className={tableCls.tr}>
                    <td className={tableCls.td}>
                      <p className="font-mono text-[13px] text-white">{c.certificate_number}</p>
                      <p className="text-[11.5px] text-slate-500">Cycle {c.cycle}</p>
                    </td>
                    <td className={tableCls.td}>
                      <Link href={`/pensioners/${c.pensioner_id}`} className="font-medium text-slate-100 hover:text-indigo-200">
                        {c.pensioner_name}
                      </Link>
                      <p className="font-mono text-[11.5px] text-slate-500">{c.ppo_number}</p>
                    </td>
                    <td className={`${tableCls.td} text-[13px]`}>{METHOD_LABEL[c.method]}</td>
                    <td className={`${tableCls.td} text-[13px]`}>
                      {fmtDate(c.issued_at)} <span className="text-slate-600">→</span> {fmtDate(c.valid_until)}
                    </td>
                    <td className={tableCls.td}>
                      <span className="font-mono text-[11.5px] text-cyan-300/80" title={c.signature}>
                        {truncHash(c.signature, 10)}
                      </span>
                    </td>
                    <td className={tableCls.td}>
                      <CertificateStatusBadge status={c.status} />
                    </td>
                    <td className={`${tableCls.td} text-right`}>
                      <div className="flex justify-end gap-1.5">
                        <a href={c.verify_url} target="_blank" rel="noreferrer" title="Public verification page">
                          <Button size="sm" variant="ghost" icon={<QrCode className="h-3.5 w-3.5" />} />
                        </a>
                        <a href={api.fileUrl(c.pdf_url)} target="_blank" rel="noreferrer">
                          <Button size="sm" variant="secondary" icon={<ExternalLink className="h-3.5 w-3.5" />}>
                            PDF
                          </Button>
                        </a>
                        {canRevoke && c.status === "valid" && (
                          <Button size="sm" variant="ghost" className="text-rose-300 hover:bg-rose-500/10" icon={<Ban className="h-3.5 w-3.5" />} onClick={() => setRevoking(c)}>
                            Revoke
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && data.total > 0 && <Pagination page={page} size={size} total={data.total} onPage={setPage} />}
      </Card>

      <Modal
        open={!!revoking}
        onClose={() => setRevoking(null)}
        title="Revoke certificate"
        subtitle={revoking ? `${revoking.certificate_number} · ${revoking.pensioner_name}` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRevoking(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy} disabled={reason.trim().length < 8} onClick={revoke}>
              Revoke certificate
            </Button>
          </>
        }
      >
        <p className="mb-4 text-sm text-slate-400">
          Revocation is immediate. Disbursing agencies verifying this certificate will see it as revoked and the pensioner will be scheduled for re-verification.
        </p>
        <Field label="Reason" hint="Minimum 8 characters · recorded in the audit trail">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Death reported by family on 12 Nov" />
            <DictateButton className="mt-2" onText={(t) => setReason((n) => (n.trim() ? `${n.trim()} ${t}` : t))} dictionary={revoking ? [revoking.pensioner_name] : []} />
        </Field>
      </Modal>
    </div>
  );
}

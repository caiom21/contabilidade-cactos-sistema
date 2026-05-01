'use client';

/**
 * @since v11.0 — AuditDashboard v2
 * Exception-based management interface for fiscal auditing.
 * New: Recovery tab, regime filter, CactosTaxEngine triple comparison,
 * color-coded rows, and Tese de Recuperação badge.
 */
import React, { useState, useMemo, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { AdaptiveText } from '@/components/ui/AdaptiveText';
import { RecoveryBadge } from './RecoveryBadge';

// ─── Types ────────────────────────────────────────────────────────────────────

type AuditStatus = 'pending' | 'conform' | 'divergent';
type Regime = 'ALL' | 'SIMPLES_NACIONAL' | 'NORMAL' | 'MEI';

interface AuditDocument {
  id:                    string;
  nfeAccessKey:          string;
  emitenteCnpj:          string;
  emissaoAt:             string;
  valorNotaCentavos:     bigint;
  icmsXmlCentavos:       bigint;
  icmsCalculadoCentavos: bigint;
  divergenceCentavos:    bigint;
  auditStatus:           AuditStatus;
  isReviewed:            boolean;
  reviewedAt?:           string;
  needsContestation:     boolean;
  // @since v11.0 — CactosTaxEngine fields
  recoveryOpportunity:   boolean;
  decretoAplicado?:      string;
  regimeTributario?:     string;
}

// ─── Formatters ───────────────────────────────────────────────────────────────

function fmtBRL(centavos: bigint): string {
  const abs     = centavos < 0n ? -centavos : centavos;
  const reais   = abs / 100n;
  const cents   = abs % 100n;
  const neg     = centavos < 0n ? '-' : '';
  return `${neg}R$ ${reais.toLocaleString('pt-BR')},${String(cents).padStart(2, '0')}`;
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  });
}

function maskCnpj(cnpj: string): string {
  const d = cnpj.replace(/\D/g, '');
  if (d.length !== 14) return cnpj;
  return `${d.slice(0,2)}.${d.slice(2,5)}.${d.slice(5,8)}/${d.slice(8,12)}-${d.slice(12)}`;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

const STATUS_CFG: Record<AuditStatus, { label: string; classes: string; dot: string }> = {
  pending:   { label: 'Pendente',   classes: 'bg-muted/30 text-muted-foreground border border-border/50', dot: 'bg-muted-foreground' },
  conform:   { label: 'Conforme',   classes: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-[inset_0_0_10px_rgba(16,185,129,0.05)]', dot: 'bg-emerald-400' },
  divergent: { label: 'Divergente', classes: 'bg-orange-500/10 text-orange-400 border border-orange-500/20 shadow-[inset_0_0_10px_rgba(249,115,22,0.05)]', dot: 'bg-orange-400' },
};

function StatusBadge({ status }: { status: AuditStatus }) {
  const normalized = (status?.toLowerCase() || 'pending') as AuditStatus;
  const cfg = STATUS_CFG[normalized] || STATUS_CFG.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${cfg.classes}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

const THRESHOLD = 10_000n; // R$ 100,00 in centavos

function DivergenceCell({ centavos }: { centavos: bigint }) {
  const isCritical = centavos > THRESHOLD;
  if (centavos === 0n) return <span className="text-muted-foreground/30 text-sm">—</span>;
  return (
    <span className={`text-sm font-mono font-bold tabular-nums ${isCritical ? 'text-orange-400 drop-shadow-[0_0_8px_rgba(251,146,60,0.3)]' : 'text-muted-foreground'}`}>
      {isCritical && <span className="mr-1">⚠️</span>}
      {fmtBRL(centavos)}
    </span>
  );
}

function ReviewedChip({ isReviewed, reviewedAt }: { isReviewed: boolean; reviewedAt?: string }) {
  if (!isReviewed) return <span className="text-muted-foreground/30 text-xs">—</span>;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-primary font-medium drop-shadow-[0_0_8px_rgba(0,255,65,0.3)]">
      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
      </svg>
      {reviewedAt ? fmtDate(reviewedAt) : 'Revisado'}
    </span>
  );
}

// ─── AuditDrawer ──────────────────────────────────────────────────────────────

function AuditDrawer({ doc, onClose }: { doc: AuditDocument | null; onClose: () => void }) {
  if (!doc) return null;
  const delta      = doc.divergenceCentavos;
  const isCritical = delta > THRESHOLD;
  const isRecovery = doc.recoveryOpportunity;
  const isDivergent = !isRecovery && doc.needsContestation;

  return (
    <>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 animate-in fade-in duration-200" onClick={onClose} />
      <aside className="fixed right-0 top-0 h-full w-full max-w-lg glass border-l border-border/10 shadow-2xl z-50 flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/10 bg-muted/20">
          <div>
            <AdaptiveText
              text={doc.nfeAccessKey}
              variant="middle"
              tailChars={16}
              className="bg-transparent border-none p-0 text-xs text-muted-foreground/70"
            />
            <h2 className="text-base font-bold text-foreground mt-0.5">Detalhamento de Auditoria</h2>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-muted/50 text-muted-foreground hover:text-foreground transition" aria-label="Fechar">✕</button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 custom-scrollbar">

          {/* Recovery opportunity banner */}
          {isRecovery && (
            <div className="rounded-xl border border-purple-500/30 bg-purple-500/10 p-4 shadow-[inset_0_0_15px_rgba(168,85,247,0.08)]">
              <div className="flex items-start gap-3">
                <span className="text-2xl">🟣</span>
                <div>
                  <p className="text-sm font-bold text-purple-300">Tese de Recuperação de Crédito</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    O ICMS destacado na NF (<strong className="text-purple-300">{fmtBRL(doc.icmsXmlCentavos)}</strong>) é
                    superior ao calculado pelo motor Cactos (<strong className="text-purple-300">{fmtBRL(doc.icmsCalculadoCentavos)}</strong>).
                    Diferença de <strong className="text-purple-300">{fmtBRL(delta)}</strong> pode ser recuperada.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Divergência contra o cliente */}
          {isDivergent && (
            <div className="rounded-xl border border-orange-500/20 bg-orange-500/10 p-4 shadow-[inset_0_0_15px_rgba(249,115,22,0.05)]">
              <div className="flex items-start gap-3">
                <span className="text-2xl">⚠️</span>
                <div>
                  <p className="text-sm font-bold text-orange-400">Divergência — Recomenda-se Contestação</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    ICMS calculado difere em <strong className="text-orange-400">{fmtBRL(delta)}</strong> do valor da nota.
                  </p>
                </div>
              </div>
            </div>
          )}

          <section>
            <h3 className="text-xs font-bold text-muted-foreground/60 uppercase tracking-widest mb-3">Dados da Operação</h3>
            <div className="grid grid-cols-2 gap-3">
              <DataField label="Emitente (CNPJ)" value={maskCnpj(doc.emitenteCnpj)} />
              <DataField label="Emissão"          value={fmtDate(doc.emissaoAt)} />
              <DataField label="Valor Total NF"   value={fmtBRL(doc.valorNotaCentavos)} />
              <DataField label="Status"           value={<StatusBadge status={doc.auditStatus} />} />
              {doc.regimeTributario && (
                <DataField label="Regime" value={doc.regimeTributario.replace('_', ' ')} />
              )}
            </div>
          </section>

          {/* Triple comparison: XML vs Engine vs Delta */}
          <section>
            <h3 className="text-xs font-bold text-muted-foreground/60 uppercase tracking-widest mb-3">
              Comparativo CactosTaxEngine v11.0
            </h3>
            <div className="rounded-xl border border-border/10 overflow-hidden bg-muted/10">
              <div className="grid grid-cols-3 bg-muted/20 text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-2.5 border-b border-border/10">
                <span>ICMS (XML)</span>
                <span className="text-center">ICMS Cactos Eng.</span>
                <span className="text-center">Diferença (Δ)</span>
              </div>
              <div className="grid grid-cols-3 px-4 py-3 text-sm">
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {fmtBRL(doc.icmsXmlCentavos)}
                </span>
                <span className={`text-center font-mono font-semibold tabular-nums ${
                  doc.icmsCalculadoCentavos > 0n ? 'text-primary' : 'text-muted-foreground/40'
                }`}>
                  {doc.icmsCalculadoCentavos > 0n ? fmtBRL(doc.icmsCalculadoCentavos) : '—'}
                </span>
                <span className={`text-center font-mono font-bold tabular-nums ${
                  isRecovery
                    ? 'text-purple-300 drop-shadow-[0_0_8px_rgba(168,85,247,0.4)]'
                    : isCritical
                      ? 'text-orange-400 drop-shadow-[0_0_8px_rgba(251,146,60,0.3)]'
                      : 'text-muted-foreground'
                }`}>
                  {delta > 0n ? fmtBRL(delta) : '—'}
                  {isRecovery && <span className="ml-1 text-xs">↑</span>}
                </span>
              </div>
              {/* Tese badge row */}
              {(isRecovery || isDivergent) && (
                <div className="px-4 pb-3 flex justify-end">
                  <RecoveryBadge opportunity={isRecovery} divergent={isDivergent} />
                </div>
              )}
            </div>

            {/* Decreto legal applied */}
            {doc.decretoAplicado && (
              <p className="mt-2 text-xs text-muted-foreground/60">
                📜 Base legal: <span className="text-muted-foreground font-medium">{doc.decretoAplicado}</span>
              </p>
            )}
          </section>

          <section>
            <h3 className="text-xs font-bold text-muted-foreground/60 uppercase tracking-widest mb-2">Chave de Acesso</h3>
            <p className="text-xs font-mono text-muted-foreground bg-muted/20 rounded-lg px-3 py-2.5 break-all select-all border border-border/10">
              {doc.nfeAccessKey}
            </p>
          </section>

        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border/10 flex gap-3 bg-muted/20">
          {doc.needsContestation && (
            <button className="flex-1 bg-orange-500 hover:bg-orange-600 text-slate-950 text-sm font-bold rounded-lg py-2.5 transition shadow-lg shadow-orange-500/20">
              Gerar Contestação
            </button>
          )}
          <button onClick={onClose} className="flex-1 bg-muted/30 hover:bg-muted/50 text-foreground text-sm font-semibold rounded-lg py-2.5 transition border border-border/10">
            Fechar
          </button>
        </div>
      </aside>
    </>
  );
}

function DataField({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="bg-muted/10 p-3 rounded-xl border border-border/5">
      <p className="text-xs text-muted-foreground/70 mb-0.5">{label}</p>
      <div className="text-sm font-semibold text-foreground">{typeof value === 'string' ? value : value}</div>
    </div>
  );
}

function CompareRow({ label, xml, calc }: { label: string; xml: bigint; calc: bigint }) {
  return (
    <div className="grid grid-cols-3 px-4 py-3 text-sm border-b border-border/5 last:border-0 bg-transparent">
      <span className="text-muted-foreground font-medium">{label}</span>
      <span className="text-center font-mono text-muted-foreground/80">{fmtBRL(xml)}</span>
      <span className="text-center font-mono font-bold text-foreground">{fmtBRL(calc)}</span>
    </div>
  );
}

// ─── FloatingActionBar ────────────────────────────────────────────────────────

function FloatingActionBar({
  count, onAudit, onMarkReviewed, onClearSelection, isLoading,
}: {
  count: number; onAudit: () => void; onMarkReviewed: () => void;
  onClearSelection: () => void; isLoading: boolean;
}) {
  if (count === 0) return null;
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 animate-in fade-in slide-in-from-bottom-4 duration-200">
      <div className="flex items-center gap-3 glass text-foreground rounded-2xl px-5 py-3.5 shadow-2xl border border-border/20">
        <span className="text-sm font-semibold">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary text-black text-xs font-bold mr-2 shadow-[0_0_10px_rgba(0,255,65,0.5)]">{count}</span>
          {count === 1 ? 'nota selecionada' : 'notas selecionadas'}
        </span>
        <div className="w-px h-5 bg-border/20" />
        <button onClick={onAudit} disabled={isLoading}
          className="flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary/80 transition disabled:opacity-50">
          {isLoading ? <span className="animate-spin inline-block w-4 h-4 border-2 border-primary border-t-transparent rounded-full" /> : '⊙'}
          Auditar em Lote
        </button>
        <button onClick={onMarkReviewed} disabled={isLoading}
          className="flex items-center gap-1.5 text-sm font-semibold text-accent hover:text-accent/80 transition disabled:opacity-50">
          ✓ Marcar Revisado
        </button>
        <div className="w-px h-5 bg-border/20" />
        <button onClick={onClearSelection} className="text-muted-foreground hover:text-foreground text-xs transition" aria-label="Limpar seleção">✕</button>
      </div>
    </div>
  );
}

// ─── Data fetching ────────────────────────────────────────────────────────────

async function fetchDocuments(): Promise<AuditDocument[]> {
  const res  = await fetch('/api/audit/documents');
  if (!res.ok) throw new Error('Failed to fetch audit documents');
  const data = await res.json() as Array<Record<string, unknown>>;
  return data.map(d => ({
    ...d,
    valorNotaCentavos:     BigInt((d.valorNotaCentavos as number | string) ?? 0),
    icmsXmlCentavos:       BigInt((d.icmsXmlCentavos as number | string) ?? 0),
    icmsCalculadoCentavos: BigInt((d.icmsCalculadoCentavos as string) ?? '0'),
    divergenceCentavos:    BigInt((d.divergenceCentavos as string) ?? '0'),
    auditStatus:           ((d.auditStatus as string)?.toLowerCase() ?? 'pending') as AuditStatus,
    recoveryOpportunity:   (d.recoveryOpportunity as boolean) ?? false,
    decretoAplicado:       (d.decretoAplicado as string | null) ?? undefined,
    regimeTributario:      (d.regimeTributario as string) ?? 'NORMAL',
  })) as unknown as AuditDocument[];
}

// ─── Main Component ───────────────────────────────────────────────────────────

type FilterTab = 'all' | 'pending' | 'conform' | 'divergent' | 'recovery';

export default function AuditDashboard() {
  const queryClient = useQueryClient();

  const { data: documents = [], isLoading } = useQuery({
    queryKey:        ['audit-documents'],
    queryFn:         fetchDocuments,
    refetchInterval: 30_000,
  });

  const [selected,  setSelected]  = useState<Set<string>>(new Set());
  const [filter,    setFilter]    = useState<FilterTab>('all');
  const [regime,    setRegime]    = useState<Regime>('ALL');
  const [drawerDoc, setDrawerDoc] = useState<AuditDocument | null>(null);
  const [searchQ,   setSearchQ]   = useState('');

  // Filter + search + regime
  const filtered = useMemo(() => {
    let docs: AuditDocument[];
    if (filter === 'recovery') {
      docs = documents.filter(d => d.recoveryOpportunity);
    } else if (filter === 'all') {
      docs = [...documents];
    } else {
      docs = documents.filter(d => d.auditStatus === filter);
    }
    if (regime !== 'ALL') {
      docs = docs.filter(d => d.regimeTributario === regime);
    }
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      docs = docs.filter(d => d.nfeAccessKey.includes(q) || d.emitenteCnpj.includes(q));
    }
    return docs;
  }, [documents, filter, regime, searchQ]);

  const counts = useMemo(() => ({
    all:       documents.length,
    pending:   documents.filter(d => d.auditStatus === 'pending').length,
    conform:   documents.filter(d => d.auditStatus === 'conform').length,
    divergent: documents.filter(d => d.auditStatus === 'divergent').length,
    recovery:  documents.filter(d => d.recoveryOpportunity).length,
  }), [documents]);

  const allFilteredIds = useMemo(() => filtered.map(d => d.id), [filtered]);
  const allSelected    = allFilteredIds.length > 0 && allFilteredIds.every(id => selected.has(id));

  const toggleAll = useCallback(() => {
    setSelected(prev => {
      const next = new Set(prev);
      if (allSelected) allFilteredIds.forEach(id => next.delete(id));
      else             allFilteredIds.forEach(id => next.add(id));
      return next;
    });
  }, [allSelected, allFilteredIds]);

  const toggleOne = useCallback((id: string) => {
    setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }, []);

  const batchAudit = useMutation({
    mutationFn: async (ids: string[]) => {
      const r = await fetch('/api/audit/batch', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentIds: ids }),
      });
      return r.json();
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['audit-documents'] }); setSelected(new Set()); },
  });

  const markReviewed = useMutation({
    mutationFn: async (ids: string[]) => {
      const r = await fetch('/api/audit/batch/review', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentIds: ids }),
      });
      return r.json();
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['audit-documents'] }); setSelected(new Set()); },
  });

  const isActionLoading = batchAudit.isPending || markReviewed.isPending;
  const selectedIds     = Array.from(selected);

  const TABS: { key: FilterTab; label: string }[] = [
    { key: 'all',       label: 'Todas' },
    { key: 'pending',   label: 'Pendentes' },
    { key: 'conform',   label: 'Conformes' },
    { key: 'divergent', label: 'Divergentes' },
    { key: 'recovery',  label: '🟣 Recuperação' },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      {/* Header */}
      <header className="glass border-b border-border/10 px-8 py-5 sticky top-0 z-20">
        <div className="flex items-center justify-between max-w-screen-xl mx-auto">
          <div>
            <h1 className="text-lg font-bold text-foreground tracking-tight">Dashboard de Auditoria</h1>
            <p className="text-xs text-muted-foreground mt-0.5">Gestão por exceção · CactosTaxEngine v11.0</p>
          </div>
          <div className="relative">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
            </svg>
            <input
              type="text"
              placeholder="Buscar chave ou CNPJ…"
              value={searchQ}
              onChange={e => setSearchQ(e.target.value)}
              className="pl-9 pr-4 py-2 text-sm bg-muted/30 border border-border/10 rounded-lg w-64 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition text-foreground placeholder-muted-foreground/60"
            />
          </div>
        </div>
      </header>

      <main className="max-w-screen-xl mx-auto px-8 py-6">
        {/* Filter tabs */}
        <nav className="flex gap-1 mb-4 bg-muted/20 p-1 rounded-xl w-fit border border-border/10">
          {TABS.map(({ key, label }) => {
            const active = filter === key;
            const count  = counts[key];
            return (
              <button key={key} onClick={() => setFilter(key)}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition",
                  active
                    ? key === 'recovery'
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/20 shadow-[inset_0_0_15px_rgba(168,85,247,0.05)]'
                      : 'bg-primary/20 text-primary border border-primary/20 shadow-[inset_0_0_15px_rgba(0,255,65,0.05)]'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/10'
                )}>
                {label}
                <span className={cn(
                  "text-xs rounded-full px-1.5 py-0.5 font-bold",
                  key === 'divergent' && count > 0
                    ? 'bg-orange-500/20 text-orange-400'
                    : key === 'recovery' && count > 0
                      ? 'bg-purple-500/20 text-purple-300'
                      : 'bg-muted/30 text-muted-foreground'
                )}>{count}</span>
              </button>
            );
          })}
        </nav>

        {/* Regime filter */}
        <div className="flex items-center gap-3 mb-6">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Regime:</label>
          {(['ALL', 'NORMAL', 'SIMPLES_NACIONAL', 'MEI'] as Regime[]).map(r => (
            <button key={r} onClick={() => setRegime(r)}
              className={cn(
                "px-3 py-1 rounded-full text-xs font-semibold border transition",
                regime === r
                  ? 'bg-primary/15 text-primary border-primary/30'
                  : 'border-border/20 text-muted-foreground hover:border-border/40 hover:text-foreground'
              )}>
              {r === 'ALL' ? 'Todos' : r.replace('_', ' ')}
            </button>
          ))}
        </div>

        {/* Table */}
        <div className="glass rounded-2xl border border-border/10 overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin shadow-[0_0_10px_rgba(0,255,65,0.5)]" />
                <p className="text-sm text-muted-foreground">Carregando notas…</p>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <p className="text-sm font-medium">Nenhuma nota encontrada</p>
            </div>
          ) : (
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/20 border-b border-border/10">
                    <th className="w-10 px-4 py-3">
                      <input type="checkbox" checked={allSelected} onChange={toggleAll}
                        className="w-4 h-4 rounded border-border/30 text-primary cursor-pointer focus:ring-primary/20 bg-muted/20" aria-label="Selecionar todos" />
                    </th>
                    {['Emissão','Emitente','Valor NF','ICMS Nota','ICMS Cactos Engine','Δ Divergência','Tese / Status','Revisado'].map(h => (
                      <th key={h} className="px-4 py-3 text-left font-semibold text-muted-foreground text-xs uppercase tracking-wide last:text-center">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/5">
                  {filtered.map(doc => {
                    const isSelected    = selected.has(doc.id);
                    const isCritical    = doc.divergenceCentavos > THRESHOLD;
                    const isRecovery    = doc.recoveryOpportunity;
                    return (
                      <tr key={doc.id} onClick={() => setDrawerDoc(doc)}
                        className={cn(
                          "cursor-pointer transition-colors",
                          isSelected
                            ? 'bg-primary/5 hover:bg-primary/10'
                            : isRecovery
                              ? 'bg-purple-500/5 hover:bg-purple-500/10'
                              : isCritical
                                ? 'bg-orange-500/5 hover:bg-orange-500/10'
                                : 'hover:bg-muted/5'
                        )}>
                        <td className="px-4 py-3" onClick={e => { e.stopPropagation(); toggleOne(doc.id); }}>
                          <input type="checkbox" checked={isSelected} onChange={() => toggleOne(doc.id)}
                            className="w-4 h-4 rounded border-border/30 text-primary cursor-pointer focus:ring-primary/20 bg-muted/20"
                            aria-label={`Selecionar nota …${doc.nfeAccessKey.slice(-8)}`} />
                        </td>
                        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{fmtDate(doc.emissaoAt)}</td>
                        <td className="px-4 py-3">
                          <p className="text-foreground font-medium">{maskCnpj(doc.emitenteCnpj)}</p>
                          <AdaptiveText
                            text={doc.nfeAccessKey}
                            variant="middle"
                            tailChars={12}
                            className="bg-transparent border-none p-0 text-muted-foreground/50 text-xs"
                          />
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-foreground tabular-nums">{fmtBRL(doc.valorNotaCentavos)}</td>
                        <td className="px-4 py-3 text-right font-mono text-muted-foreground tabular-nums">{fmtBRL(doc.icmsXmlCentavos)}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {doc.icmsCalculadoCentavos > 0n
                            ? <span className={isRecovery ? 'text-purple-300' : 'text-muted-foreground'}>{fmtBRL(doc.icmsCalculadoCentavos)}</span>
                            : <span className="text-muted-foreground/30">—</span>}
                        </td>
                        <td className="px-4 py-3 text-right"><DivergenceCell centavos={doc.divergenceCentavos} /></td>
                        <td className="px-4 py-3 text-center">
                          {isRecovery
                            ? <RecoveryBadge opportunity compact />
                            : <StatusBadge status={doc.auditStatus} />}
                        </td>
                        <td className="px-4 py-3 text-center"><ReviewedChip isReviewed={doc.isReviewed} reviewedAt={doc.reviewedAt} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {!isLoading && filtered.length > 0 && (
          <p className="text-xs text-muted-foreground/60 mt-3 px-1">
            {filtered.length} nota{filtered.length !== 1 ? 's' : ''} · Atualiza a cada 30s
            {selected.size > 0 && <> · <span className="text-primary font-semibold drop-shadow-[0_0_8px_rgba(0,255,65,0.3)]">{selected.size} selecionada{selected.size !== 1 ? 's' : ''}</span></>}
          </p>
        )}
      </main>

      <FloatingActionBar
        count={selected.size} isLoading={isActionLoading}
        onAudit={() => batchAudit.mutate(selectedIds)}
        onMarkReviewed={() => markReviewed.mutate(selectedIds)}
        onClearSelection={() => setSelected(new Set())}
      />

      <AuditDrawer doc={drawerDoc} onClose={() => setDrawerDoc(null)} />
    </div>
  );
}

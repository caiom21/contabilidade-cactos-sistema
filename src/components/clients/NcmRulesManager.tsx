'use client';

/**
 * @since v3.4 — NcmRulesManager
 * UI para gerenciar as "Regras de Ouro" por NCM de um cliente.
 * Permite ao contador definir a finalidade fiscal de NCMs específicos,
 * sobrepondo a detecção automática do Despachante Tributário.
 *
 * API: GET/POST/DELETE /api/admin/clients/[id]/ncm-rules
 */
import { useState, useEffect, useCallback } from 'react';
import { Button }   from '@/components/ui/button';
import { Input }    from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast }    from 'sonner';
import { Trash2, Plus, Shield, AlertCircle } from 'lucide-react';

// ── Types ─────────────────────────────────────────────────────────────────────

interface NcmRule {
  id:               string;
  ncm:              string;
  finalidadeCompra: string;
  observacao?:      string | null;
}

interface NcmRulesManagerProps {
  /** UUID do cliente */
  clientId: string;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const FINALIDADE_OPTIONS = [
  { value: 'REVENDA',       label: 'Revenda' },
  { value: 'USO_CONSUMO',   label: 'Uso e Consumo' },
  { value: 'ATIVO_FIXO',    label: 'Ativo Fixo' },
  { value: 'MATERIA_PRIMA', label: 'Matéria-Prima' },
] as const;

const FINALIDADE_LABELS: Record<string, string> = Object.fromEntries(
  FINALIDADE_OPTIONS.map(({ value, label }) => [value, label])
);

const FINALIDADE_BADGE: Record<string, string> = {
  REVENDA:       'bg-blue-500/10 text-blue-400 border-blue-500/30',
  USO_CONSUMO:   'bg-amber-500/10 text-amber-400 border-amber-500/30',
  ATIVO_FIXO:    'bg-violet-500/10 text-violet-400 border-violet-500/30',
  MATERIA_PRIMA: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
};

// ── Component ─────────────────────────────────────────────────────────────────

export function NcmRulesManager({ clientId }: NcmRulesManagerProps) {
  const [rules,      setRules]      = useState<NcmRule[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [ncm,        setNcm]        = useState('');
  const [finalidade, setFinalidade] = useState('');
  const [observacao, setObs]        = useState('');
  const [saving,     setSaving]     = useState(false);

  // ── Data fetching ──────────────────────────────────────────────────────────
  const loadRules = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await fetch(`/api/admin/clients/${clientId}/ncm-rules`);
      if (!res.ok) throw new Error('Erro ao carregar regras');
      const data = await res.json();
      setRules(data.rules ?? []);
    } catch {
      toast.error('Não foi possível carregar as Regras de Ouro');
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => { loadRules(); }, [loadRules]);

  // ── Add rule ───────────────────────────────────────────────────────────────
  const handleAdd = async () => {
    if (!/^\d{8}$/.test(ncm)) {
      toast.error('NCM deve ter exatamente 8 dígitos numéricos');
      return;
    }
    if (!finalidade) {
      toast.error('Selecione a finalidade fiscal');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/admin/clients/${clientId}/ncm-rules`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          ncm,
          finalidadeCompra: finalidade,
          observacao:       observacao.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error?.formErrors?.[0] ?? err.error ?? 'Erro ao salvar regra');
        return;
      }

      toast.success(`Regra para NCM ${ncm} salva com sucesso`);
      setNcm('');
      setFinalidade('');
      setObs('');
      await loadRules();
    } catch {
      toast.error('Erro de rede ao salvar regra');
    } finally {
      setSaving(false);
    }
  };

  // ── Delete rule ────────────────────────────────────────────────────────────
  const handleDelete = async (ncmToDelete: string) => {
    if (!confirm(`Remover a Regra de Ouro para NCM ${ncmToDelete}?`)) return;

    try {
      const res = await fetch(
        `/api/admin/clients/${clientId}/ncm-rules?ncm=${ncmToDelete}`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        toast.error('Erro ao remover regra');
        return;
      }
      toast.success(`Regra para NCM ${ncmToDelete} removida`);
      await loadRules();
    } catch {
      toast.error('Erro de rede ao remover regra');
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <section className="space-y-5">
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 ring-1 ring-amber-500/30">
          <Shield className="h-4 w-4 text-amber-400" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">Regras de Ouro — Classificação por NCM</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Defina a finalidade fiscal de NCMs específicos para este cliente.
            Estas regras têm prioridade máxima sobre a detecção automática do Despachante Tributário.
          </p>
        </div>
      </div>

      {/* Add form */}
      <div className="rounded-xl border border-border/50 bg-card/50 p-4 backdrop-blur-sm">
        <p className="mb-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">
          Adicionar nova regra
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground">NCM</label>
            <Input
              id="ncm-rules-ncm-input"
              placeholder="00000000"
              value={ncm}
              maxLength={8}
              onChange={(e) => setNcm(e.target.value.replace(/\D/g, ''))}
              className="w-32 font-mono text-xs tracking-widest"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground">Finalidade</label>
            <Select value={finalidade} onValueChange={(val) => setFinalidade(val ?? '')}>
              <SelectTrigger id="ncm-rules-finalidade-select" className="w-44 text-xs">
                <SelectValue placeholder="Selecione...">
                  {(option) => {
                    if (!option) return "Selecione...";
                    return FINALIDADE_LABELS[option.value] ?? option.value;
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {FINALIDADE_OPTIONS.map(({ value, label }) => (
                  <SelectItem key={value} value={value} className="text-xs">
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1 flex-1 min-w-36">
            <label className="text-xs text-muted-foreground">Observação (opcional)</label>
            <Input
              id="ncm-rules-obs-input"
              placeholder="ex: Somente para importação direta"
              value={observacao}
              onChange={(e) => setObs(e.target.value)}
              className="text-xs"
            />
          </div>

          <Button
            id="ncm-rules-add-btn"
            size="sm"
            onClick={handleAdd}
            disabled={saving}
            className="gap-1.5 shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            {saving ? 'Salvando...' : 'Adicionar'}
          </Button>
        </div>
      </div>

      {/* Rules table */}
      {loading ? (
        <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-muted-foreground" />
          Carregando regras...
        </div>
      ) : rules.length === 0 ? (
        <div className="flex items-center gap-2 rounded-lg border border-dashed border-border/50 px-4 py-5 text-xs text-muted-foreground">
          <AlertCircle className="h-4 w-4 shrink-0" />
          Nenhuma Regra de Ouro configurada. O Despachante usará a detecção automática para todos os NCMs.
        </div>
      ) : (
        <div className="rounded-xl border border-border/50 bg-card/30 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent border-border/50">
                <TableHead className="text-xs text-muted-foreground w-28">NCM</TableHead>
                <TableHead className="text-xs text-muted-foreground">Finalidade</TableHead>
                <TableHead className="text-xs text-muted-foreground">Observação</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rules.map((rule) => (
                <TableRow key={rule.id} className="border-border/30 hover:bg-muted/20">
                  <TableCell className="font-mono text-xs font-medium tracking-widest">
                    {rule.ncm}
                  </TableCell>
                  <TableCell>
                    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${FINALIDADE_BADGE[rule.finalidadeCompra] ?? 'bg-muted/30 text-muted-foreground'}`}>
                      {FINALIDADE_LABELS[rule.finalidadeCompra] ?? rule.finalidadeCompra}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {rule.observacao ?? '—'}
                  </TableCell>
                  <TableCell>
                    <Button
                      id={`ncm-rules-delete-${rule.ncm}`}
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 hover:bg-destructive/10"
                      onClick={() => handleDelete(rule.ncm)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      <span className="sr-only">Remover NCM {rule.ncm}</span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

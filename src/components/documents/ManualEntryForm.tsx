'use client';

/**
 * @since v11.0 — ManualEntryForm
 * Assisted manual fiscal entry with real-time CactosTaxEngine suggestions.
 *
 * Flow:
 *   1. User types NCM → system fetches applicable tax rule from /api/tax-rules
 *   2. Engine suggests alíquota and MVA based on regime + UF
 *   3. User fills vBC, confirms, submits → creates Document + runs audit
 */

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

// ─── Types ────────────────────────────────────────────────────────────────────

interface TaxRuleSuggestion {
  ncm:             string;
  description?:    string;
  aliquotaInterna: number; // bps
  isSubstTrib:     boolean;
  mvaOriginal?:    number;
  beneficioTipo?:  string;
  source:          'NCM_EXACT' | 'NCM_PREFIX' | 'MODAL_DEFAULT';
}

interface ManualEntryFormProps {
  clientId:  string;
  onSuccess?: (documentId: string) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function bpsToPercent(bps: number): string {
  return `${(bps / 100).toFixed(1)}%`;
}

function formatReais(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// ─── Sub-component: Rule suggestion pill ─────────────────────────────────────

function RuleSuggestionPill({ rule }: { rule: TaxRuleSuggestion }) {
  const isModal = rule.source === 'MODAL_DEFAULT';
  const isPrefx = rule.source === 'NCM_PREFIX';
  return (
    <div className={cn(
      'flex items-center gap-3 p-3 rounded-xl border text-sm transition-all',
      isModal
        ? 'border-yellow-500/20 bg-yellow-500/5 text-yellow-400'
        : 'border-primary/20 bg-primary/5 text-primary',
    )}>
      <div className="flex-1 min-w-0">
        <p className="font-semibold">
          Alíquota sugerida: <span className="font-mono">{bpsToPercent(rule.aliquotaInterna)}</span>
        </p>
        {rule.description && (
          <p className="text-xs text-muted-foreground truncate mt-0.5">{rule.description}</p>
        )}
        {rule.beneficioTipo && (
          <p className="text-xs mt-0.5">
            Benefício: <span className="font-medium">{rule.beneficioTipo}</span>
          </p>
        )}
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        <Badge variant="outline" className={cn(
          'text-[10px] h-5',
          isModal
            ? 'border-yellow-500/30 text-yellow-500 bg-yellow-500/10'
            : isPrefx
              ? 'border-blue-500/30 text-blue-400 bg-blue-500/10'
              : 'border-primary/30 text-primary bg-primary/10',
        )}>
          {isModal ? 'MODAL' : isPrefx ? 'PREFIXO' : 'EXATO'}
        </Badge>
        {rule.isSubstTrib && (
          <Badge variant="outline" className="text-[10px] h-5 border-orange-500/30 text-orange-400 bg-orange-500/10">
            ST
          </Badge>
        )}
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function ManualEntryForm({ clientId, onSuccess }: ManualEntryFormProps) {
  const router = useRouter();

  // Form state
  const [ncm,           setNcm]           = useState('');
  const [cst,           setCst]           = useState('');
  const [cfop,          setCfop]          = useState('');
  const [ufOrigem,      setUfOrigem]      = useState('PE');
  const [dhEmissao,     setDhEmissao]     = useState(new Date().toISOString().slice(0, 10));
  const [vBcStr,        setVBcStr]        = useState('');
  const [vIcmsStr,      setVIcmsStr]      = useState('');
  const [vIcmsStStr,    setVIcmsStStr]    = useState('');
  const [vProdStr,      setVProdStr]      = useState('');
  const [fileName,      setFileName]      = useState('');
  const [regime,        setRegime]        = useState<'SIMPLES_NACIONAL' | 'NORMAL' | 'MEI'>('NORMAL');

  // Engine state
  const [suggestion,    setSuggestion]    = useState<TaxRuleSuggestion | null>(null);
  const [loadingRule,   setLoadingRule]   = useState(false);
  const [isSubmitting,  setIsSubmitting]  = useState(false);

  // Auto-fill vICMS when BC + suggestion are available
  useEffect(() => {
    if (!suggestion || !vBcStr) return;
    const bc = parseFloat(vBcStr.replace(',', '.'));
    if (isNaN(bc) || bc <= 0) return;
    const suggested = Math.round(bc * suggestion.aliquotaInterna) / 10000;
    setVIcmsStr(suggested.toFixed(2).replace('.', ','));
  }, [suggestion, vBcStr]);

  // Fetch rule whenever NCM reaches 8 digits
  const fetchRule = useCallback(async (ncmValue: string) => {
    if (ncmValue.replace(/\D/g, '').length < 4) {
      setSuggestion(null);
      return;
    }
    setLoadingRule(true);
    try {
      const res = await fetch(`/api/tax-rules?ncm=${ncmValue}&date=${dhEmissao}`);
      if (!res.ok) throw new Error('Rule not found');
      const data = await res.json() as TaxRuleSuggestion;
      setSuggestion(data);
    } catch {
      setSuggestion(null);
    } finally {
      setLoadingRule(false);
    }
  }, [dhEmissao]);

  function handleNcmChange(v: string) {
    const digits = v.replace(/\D/g, '').slice(0, 8);
    setNcm(digits);
    if (digits.length >= 4) fetchRule(digits);
    else setSuggestion(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const body = {
        clientId,
        ncm,
        cst,
        cfop,
        ufOrigem,
        dhEmissao,
        regimeTributario: regime,
        vBC:   Math.round(parseFloat((vBcStr  || '0').replace(',', '.')) * 100),
        vICMS: Math.round(parseFloat((vIcmsStr || '0').replace(',', '.')) * 100),
        vICMSST: Math.round(parseFloat((vIcmsStStr || '0').replace(',', '.')) * 100),
        vProd: Math.round(parseFloat((vProdStr || '0').replace(',', '.')) * 100),
        fileName: fileName || `Lançamento Manual – NCM ${ncm} – ${dhEmissao}`,
      };

      const res = await fetch('/api/documents/manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? 'Erro ao criar lançamento');
      }

      const { documentId } = await res.json() as { documentId: string };
      toast.success('Lançamento criado e auditoria iniciada!');

      if (onSuccess) {
        onSuccess(documentId);
      } else {
        router.push(`/documentos/${documentId}`);
      }
    } catch (err: any) {
      toast.error(err.message ?? 'Erro inesperado');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* NCM + Rule Suggestion */}
      <div className="space-y-3">
        <div className="space-y-2">
          <Label htmlFor="manual-ncm">NCM <span className="text-destructive">*</span></Label>
          <Input
            id="manual-ncm"
            value={ncm}
            onChange={e => handleNcmChange(e.target.value)}
            placeholder="Ex: 84715010"
            maxLength={8}
            inputMode="numeric"
            className={cn('font-mono', loadingRule && 'opacity-70')}
            required
          />
          <p className="text-xs text-muted-foreground">Digite 4–8 dígitos para buscar a regra tributária.</p>
        </div>

        {loadingRule && (
          <div className="h-12 rounded-xl bg-muted/20 animate-pulse" aria-label="Buscando regra…" />
        )}

        {suggestion && !loadingRule && <RuleSuggestionPill rule={suggestion} />}
      </div>

      {/* Base fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="manual-cfop">CFOP</Label>
          <Input id="manual-cfop" value={cfop} onChange={e => setCfop(e.target.value)} placeholder="Ex: 1102" maxLength={4} inputMode="numeric" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="manual-cst">CST / CSOSN</Label>
          <Input id="manual-cst" value={cst} onChange={e => setCst(e.target.value)} placeholder="Ex: 020" maxLength={3} inputMode="numeric" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="manual-uf">UF Origem</Label>
          <Select value={ufOrigem} onValueChange={(v: any) => setUfOrigem(v as string)}>
            <SelectTrigger id="manual-uf">
              <SelectValue>
                {(option) => {
                  if (!option) return "Selecione...";
                  return option.value;
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {['AC','AL','AM','AP','BA','CE','DF','ES','GO','MA','MG','MS','MT','PA','PB','PE','PI','PR','RJ','RN','RO','RR','RS','SC','SE','SP','TO'].map(uf => (
                <SelectItem key={uf} value={uf}>{uf}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="manual-regime">Regime Tributário</Label>
          <Select value={regime} onValueChange={(v: any) => setRegime(v as any)}>
            <SelectTrigger id="manual-regime">
              <SelectValue>
                {(option) => {
                  if (!option) return "Selecione...";
                  const regimeLabels: Record<string, string> = {
                    NORMAL: "Normal",
                    SIMPLES_NACIONAL: "Simples Nacional",
                    MEI: "MEI"
                  };
                  return regimeLabels[option.value] ?? option.value;
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="NORMAL">Normal</SelectItem>
              <SelectItem value="SIMPLES_NACIONAL">Simples Nacional</SelectItem>
              <SelectItem value="MEI">MEI</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="manual-dhemi">Data de Emissão</Label>
          <Input id="manual-dhemi" type="date" value={dhEmissao} onChange={e => setDhEmissao(e.target.value)} />
        </div>
      </div>

      {/* Monetary values */}
      <div className="p-4 rounded-xl border border-border/10 bg-muted/10 space-y-4">
        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Valores Fiscais (R$)</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="manual-vprod">Valor dos Produtos (vProd)</Label>
            <Input id="manual-vprod" value={vProdStr} onChange={e => setVProdStr(e.target.value)} placeholder="0,00" inputMode="decimal" className="font-mono" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="manual-vbc">Base de Cálculo ICMS (vBC) <span className="text-destructive">*</span></Label>
            <Input id="manual-vbc" value={vBcStr} onChange={e => setVBcStr(e.target.value)} placeholder="0,00" inputMode="decimal" className="font-mono" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="manual-vicms">ICMS Destacado (vICMS)</Label>
            <div className="relative">
              <Input
                id="manual-vicms"
                value={vIcmsStr}
                onChange={e => setVIcmsStr(e.target.value)}
                placeholder="0,00"
                inputMode="decimal"
                className="font-mono"
              />
              {suggestion && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
                  Sugerido
                </span>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="manual-vicmsst">ICMS-ST (vICMSST)</Label>
            <Input id="manual-vicmsst" value={vIcmsStStr} onChange={e => setVIcmsStStr(e.target.value)} placeholder="0,00" inputMode="decimal" className="font-mono" />
          </div>
        </div>
      </div>

      {/* Document label */}
      <div className="space-y-2">
        <Label htmlFor="manual-filename">Identificação do Lançamento</Label>
        <Input
          id="manual-filename"
          value={fileName}
          onChange={e => setFileName(e.target.value)}
          placeholder={`Lançamento Manual – NCM ${ncm || '?'} – ${dhEmissao}`}
        />
      </div>

      <Button
        type="submit"
        disabled={isSubmitting || !ncm || !vBcStr}
        className="w-full h-11 bg-primary text-black font-bold hover:bg-primary/90 disabled:opacity-50"
        id="manual-entry-submit"
      >
        {isSubmitting ? 'Criando e auditando…' : 'Criar Lançamento e Auditar'}
      </Button>
    </form>
  );
}

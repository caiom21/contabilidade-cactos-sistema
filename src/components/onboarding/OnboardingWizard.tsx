'use client';

import { useState, useRef, memo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
    Building2,
    FileKey,
    Rocket,
    Eye,
    EyeOff,
    Upload,
    Check,
    Loader2,
    Paperclip,
    ArrowRight,
    ArrowLeft,
    ShieldCheck
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

// ============================================================================
// Utility Components (Premium Standard)
// ============================================================================

const SectionHeader = memo(({ icon: Icon, title, subtitle }: { icon: any, title: string, subtitle?: string }) => (
  <div className="text-center space-y-3 mb-10">
    <div className="w-20 h-20 bg-accent/10 border border-accent/20 rounded-[2rem] flex items-center justify-center mx-auto shadow-2xl shadow-accent/10 group-hover:scale-105 transition-transform duration-500">
        <Icon className="w-10 h-10 text-accent" />
    </div>
    <div className="space-y-1">
        <h2 className="text-2xl font-black tracking-tight text-foreground">{title}</h2>
        {subtitle && <p className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">{subtitle}</p>}
    </div>
  </div>
));
SectionHeader.displayName = "SectionHeader";

const FormLabel = memo(({ children }: { children: React.ReactNode }) => (
  <label className="text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground/70 mb-2 block ml-1">
    {children}
  </label>
));
FormLabel.displayName = "FormLabel";

// ============================================================================
// Step 1: A1 Upload
// ============================================================================

function StepA1Upload({ onExtracted, isLoading }: { onExtracted: (data: any, file: File, pass: string) => void, isLoading: boolean }) {
    const [file, setFile] = useState<File | null>(null);
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [extracting, setExtracting] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selected = e.target.files?.[0];
        if (selected && (selected.name.endsWith('.pfx') || selected.name.endsWith('.p12'))) {
            setFile(selected);
        } else if (selected) {
            toast.error("Por favor, selecione um arquivo .pfx ou .p12");
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!file || !password) return;

        setExtracting(true);
        const formData = new FormData();
        formData.append('certificate', file);
        formData.append('password', password);

        try {
            const res = await fetch('/api/onboarding/extract', { method: 'POST', body: formData });
            const result = await res.json();
            
            if (!res.ok) throw new Error(result.error || 'Erro na extração');
            
            onExtracted(result, file, password);
            toast.success('Metadados extraídos com sucesso!');
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setExtracting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <SectionHeader 
                icon={FileKey} 
                title="One-Click Onboarding" 
                subtitle="Inicie com seu Certificado Digital A1" 
            />

            <div className="space-y-6">
                {/* Dropzone */}
                <div className="group">
                    <FormLabel>Certificado Digital (.pfx / .p12)</FormLabel>
                    <div
                        onClick={() => fileInputRef.current?.click()}
                        className={cn(
                            "relative overflow-hidden border-2 border-dashed rounded-[2rem] p-12 text-center cursor-pointer transition-all duration-500",
                            file 
                                ? "border-accent/40 bg-accent/5" 
                                : "border-white/10 bg-white/[0.02] hover:border-accent/30 hover:bg-white/[0.04]"
                        )}
                    >
                        <input ref={fileInputRef} type="file" accept=".pfx,.p12" onChange={handleFileSelect} className="hidden" />
                        
                        {file ? (
                            <div className="flex flex-col items-center gap-4">
                                <div className="w-14 h-14 rounded-2xl bg-accent/20 flex items-center justify-center">
                                    <Check className="w-7 h-7 text-accent" />
                                </div>
                                <div className="space-y-1">
                                    <p className="font-bold text-sm text-foreground">{file.name}</p>
                                    <p className="text-[10px] font-black uppercase tracking-widest text-accent/60">Arquivo Selecionado</p>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div className="w-16 h-16 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center mx-auto group-hover:scale-110 group-hover:rotate-3 transition-all duration-500">
                                    <Upload className="w-7 h-7 text-muted-foreground/50 group-hover:text-accent transition-colors" />
                                </div>
                                <div className="space-y-1">
                                    <p className="text-sm font-bold text-muted-foreground/80">Clique ou arraste o arquivo</p>
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/40">Tamanho máximo: 10MB</p>
                                </div>
                            </div>
                        )}

                        {/* Scanline decoration */}
                        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-accent/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity animate-scan" />
                    </div>
                </div>

                {/* Password */}
                <div className="space-y-2">
                    <FormLabel>Senha do Certificado</FormLabel>
                    <div className="relative group">
                        <input
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            className="w-full h-14 px-5 bg-white/[0.03] border border-white/10 rounded-2xl focus:border-accent/40 focus:ring-4 focus:ring-accent/5 outline-none transition-all font-medium text-sm pr-12"
                            placeholder="Sua senha secreta"
                            required
                        />
                        <button 
                            type="button" 
                            onClick={() => setShowPassword(!showPassword)} 
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground/50 hover:text-accent transition-colors"
                        >
                            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                        </button>
                    </div>
                </div>
            </div>

            <Button 
                type="submit" 
                disabled={extracting || !file || !password} 
                className="w-full h-16 bg-accent text-accent-foreground hover:bg-accent/90 rounded-[1.5rem] text-sm font-black uppercase tracking-[0.2em] shadow-2xl shadow-accent/20 transition-all active:scale-95 group"
            >
                {extracting ? (
                    <div className="flex items-center gap-3">
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>Extraindo Dados...</span>
                    </div>
                ) : (
                    <div className="flex items-center gap-3">
                        <span>Iniciar Extração</span>
                        <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
                    </div>
                )}
            </Button>

            <div className="flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground/40">
                <ShieldCheck className="w-3.5 h-3.5" />
                Seus dados são criptografados de ponta a ponta
            </div>
        </form>
    );
}

// ============================================================================
// Step 2: Confirm Data
// ============================================================================

function StepConfirmData({ extracted, file, password, onComplete, onBack }: { extracted: any, file: File, password: string, onComplete: (data: any) => void, onBack: () => void }) {
    const [data, setData] = useState({
        cnpj: extracted.cnpj,
        razaoSocial: extracted.razaoSocial,
        nomeFantasia: '',
        regimeTributario: 'NORMAL',
        ufPrincipal: 'PE',
        email: '',
        telefone: ''
    });
    const [isLookupLoading, setIsLookupLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    useState(() => {
        const lookup = async () => {
            try {
                const res = await fetch(`/api/clients/lookup/${extracted.cnpj}`);
                if (res.ok) {
                    const enriched = await res.json();
                    setData(prev => ({
                        ...prev,
                        nomeFantasia: enriched.fantasia || prev.nomeFantasia,
                        razaoSocial: enriched.nome || prev.razaoSocial,
                        email: enriched.email || prev.email,
                        telefone: enriched.telefone || prev.telefone
                    }));
                }
            } finally { setIsLookupLoading(false); }
        };
        if (extracted.cnpj) lookup();
        else setIsLookupLoading(false);
    });

    const handleSave = async () => {
        setIsSaving(true);
        const formData = new FormData();
        formData.append('certificate', file);
        formData.append('password', password);
        formData.append('data', JSON.stringify(data));

        try {
            const res = await fetch('/api/onboarding/complete', { method: 'POST', body: formData });
            const result = await res.json();
            if (!res.ok) throw new Error(result.error);
            onComplete(result);
            toast.success('Cliente cadastrado com sucesso!');
        } catch (err: any) {
            toast.error(err.message);
        } finally { setIsSaving(false); }
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
            <SectionHeader 
                icon={Building2} 
                title="Configuração Final" 
                subtitle="Validamos os dados da sua empresa" 
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2 col-span-full">
                   <div className="bg-accent/5 border border-accent/20 rounded-2xl p-4 flex items-center justify-between">
                        <div className="flex flex-col">
                            <span className="text-[10px] font-black uppercase tracking-widest text-accent/60">CNPJ Identificado</span>
                            <span className="font-mono text-lg font-black text-accent tracking-tighter">{extracted.cnpj}</span>
                        </div>
                        <div className="w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center">
                            <Check className="w-5 h-5 text-accent" />
                        </div>
                   </div>
                </div>

                <div className="space-y-2">
                    <FormLabel>Razão Social</FormLabel>
                    <input 
                        value={data.razaoSocial} 
                        onChange={e => setData({ ...data, razaoSocial: e.target.value })} 
                        className="w-full h-12 px-4 bg-white/[0.03] border border-white/10 rounded-xl focus:border-accent/40 outline-none transition-all text-sm font-medium" 
                    />
                </div>

                <div className="space-y-2">
                    <FormLabel>Nome Fantasia</FormLabel>
                    <input 
                        value={data.nomeFantasia} 
                        onChange={e => setData({ ...data, nomeFantasia: e.target.value })} 
                        className="w-full h-12 px-4 bg-white/[0.03] border border-white/10 rounded-xl focus:border-accent/40 outline-none transition-all text-sm font-medium" 
                        placeholder="Ex: Cactos Contabilidade"
                    />
                </div>

                <div className="space-y-2 col-span-full">
                    <FormLabel>Regime Tributário</FormLabel>
                    <div className="grid grid-cols-3 gap-3">
                        {['SIMPLES_NACIONAL', 'NORMAL', 'MEI'].map(r => (
                            <button
                                key={r}
                                onClick={() => setData({ ...data, regimeTributario: r as any })}
                                className={cn(
                                    "py-3 border-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                                    data.regimeTributario === r 
                                        ? "border-accent bg-accent/10 text-accent shadow-lg shadow-accent/5" 
                                        : "border-white/5 bg-white/[0.02] text-muted-foreground/60 hover:bg-white/[0.04]"
                                )}
                            >
                                {r.replace('_', ' ')}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            <div className="flex gap-4 pt-6">
                <Button 
                    variant="ghost" 
                    onClick={onBack} 
                    className="h-14 px-8 text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 hover:bg-white/5 rounded-2xl transition-all"
                >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Voltar
                </Button>
                <Button 
                    onClick={handleSave} 
                    disabled={isSaving} 
                    className="flex-1 h-14 bg-accent text-accent-foreground hover:bg-accent/90 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-accent/10 transition-all group"
                >
                    {isSaving ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                        <div className="flex items-center gap-2">
                            <span>Confirmar e Cadastrar</span>
                            <Check className="w-4 h-4 transition-transform group-hover:scale-125" />
                        </div>
                    )}
                </Button>
            </div>
        </div>
    );
}

// ============================================================================
// Step 3: Activation
// ============================================================================

function StepActivation({ clientId, onDone }: { clientId: string, onDone: () => void }) {
    const [isActivating, setIsActivating] = useState(false);

    const handleActivate = async () => {
        setIsActivating(true);
        try {
            const res = await fetch('/api/onboarding/activate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ clientId })
            });
            if (!res.ok) throw new Error((await res.json()).error);
            onDone();
            toast.success('Captura SEFAZ ativada com sucesso!');
        } catch (err: any) { toast.error(err.message); }
        finally { setIsActivating(false); }
    };

    return (
        <div className="text-center space-y-10 py-10 animate-in zoom-in-95 fade-in duration-700">
            <SectionHeader 
                icon={Rocket} 
                title="Lançamento Autorizado" 
                subtitle="Tudo pronto para iniciarmos" 
            />

            <div className="max-w-sm mx-auto space-y-4">
                <p className="text-sm font-medium text-muted-foreground leading-relaxed">
                    A estrutura está pronta. Agora, ative a <span className="text-accent font-black">Captura Automática</span> para sincronizar seus documentos fiscais em tempo real.
                </p>
            </div>

            <div className="space-y-4">
                <Button 
                    onClick={handleActivate} 
                    disabled={isActivating} 
                    className="w-full h-20 bg-accent text-accent-foreground hover:bg-accent/90 rounded-[2rem] text-lg font-black uppercase tracking-[0.2em] shadow-[0_20px_50px_rgba(16,185,129,0.2)] transition-all active:scale-95 group overflow-hidden relative"
                >
                    <div className="relative z-10 flex items-center justify-center gap-4">
                        {isActivating ? <Loader2 className="w-7 h-7 animate-spin" /> : (
                            <>
                                <span>Ativar Captura Automática</span>
                                <Rocket className="w-7 h-7 transition-transform group-hover:translate-x-2 group-hover:-translate-y-2" />
                            </>
                        )}
                    </div>
                    {/* Animated background flare */}
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
                </Button>

                <Button 
                    variant="ghost" 
                    onClick={onDone} 
                    className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground/40 hover:text-muted-foreground/60 transition-colors"
                >
                    Configurar Depois
                </Button>
            </div>
        </div>
    );
}

// ============================================================================
// Main OnboardingWizard
// ============================================================================

const steps = [
    { id: 1, title: 'Upload A1', icon: FileKey },
    { id: 2, title: 'Confirmação', icon: Building2 },
    { id: 3, title: 'Ativação', icon: Rocket },
] as const;

export function OnboardingWizard({ onSuccess }: { onSuccess?: () => void }) {
    const router = useRouter();
    const [currentStep, setCurrentStep] = useState<number>(1);
    const [clientId, setClientId] = useState<string | null>(null);

    // Storage for extraction results
    const [extracted, setExtracted] = useState<any>(null);
    const [pfxFile, setPfxFile] = useState<File | null>(null);
    const [pfxPass, setPfxPass] = useState('');

    const handleExtracted = useCallback((data: any, file: File, pass: string) => {
        setExtracted(data);
        setPfxFile(file);
        setPfxPass(pass);
        setCurrentStep(2);
    }, []);

    const handleComplete = useCallback((result: any) => {
        setClientId(result.clientId);
        setCurrentStep(3);
    }, []);

    const handleDone = useCallback(() => {
        if (onSuccess) {
            onSuccess();
        } else {
            router.push(`/clientes/${clientId}`);
        }
    }, [onSuccess, router, clientId]);

    return (
        <div className="max-w-2xl mx-auto p-1">
            {/* Stepper Bar - Premium Version */}
            <div className="mb-12 relative px-4">
                <div className="absolute top-[22px] left-12 right-12 h-[2px] bg-white/[0.05] -z-10" />
                <div className="flex items-center justify-between">
                    {steps.map((step) => {
                        const Icon = step.icon;
                        const isActive = currentStep === step.id;
                        const isDone = currentStep > step.id;
                        return (
                            <div key={step.id} className="flex flex-col items-center gap-3">
                                <div className={cn(
                                    "w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-500 border-2 z-10",
                                    isDone 
                                        ? "bg-accent border-accent text-accent-foreground shadow-lg shadow-accent/20" 
                                        : isActive 
                                            ? "bg-accent/10 border-accent/40 text-accent ring-8 ring-accent/5 scale-110" 
                                            : "bg-background border-white/10 text-muted-foreground/30"
                                )}>
                                    {isDone ? <Check size={20} className="stroke-[3]" /> : <Icon size={20} />}
                                </div>
                                <span className={cn(
                                    "text-[9px] font-black uppercase tracking-[0.2em] transition-colors duration-500",
                                    isActive ? "text-accent" : "text-muted-foreground/30"
                                )}>
                                    {step.title}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Step Content Card */}
            <div className="bg-card/40 backdrop-blur-3xl rounded-[2.5rem] border border-white/10 p-8 sm:p-12 shadow-2xl shadow-black/20">
                {currentStep === 1 && (
                    <StepA1Upload onExtracted={handleExtracted} isLoading={false} />
                )}
                {currentStep === 2 && (extracted && pfxFile) && (
                    <StepConfirmData
                        extracted={extracted}
                        file={pfxFile}
                        password={pfxPass}
                        onComplete={handleComplete}
                        onBack={() => setCurrentStep(1)}
                    />
                )}
                {currentStep === 3 && (
                    <StepActivation clientId={clientId!} onDone={handleDone} />
                )}
            </div>

            {/* Support Link */}
            <div className="mt-8 text-center animate-in fade-in duration-1000">
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/30">
                    Precisa de ajuda com o certificado? <a href="#" className="text-accent/60 hover:text-accent transition-colors underline decoration-accent/20">Acesse o tutorial</a>
                </p>
            </div>
        </div>
    );
}
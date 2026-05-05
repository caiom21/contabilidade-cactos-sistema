

'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
    Building2,
    FileKey,
    CheckCircle,
    Rocket,
    ChevronRight,
    ChevronLeft,
    Eye,
    EyeOff,
    Upload,
    AlertCircle,
    Check,
    Loader2,
    FileWarning,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

// ============================================================================
// Utility Functions
// ============================================================================

function formatCNPJ(value: string): string {
    const digits = value.replace(/\D/g, '');
    if (digits.length <= 2) return digits;
    if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
    if (digits.length <= 8)
        return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
    if (digits.length <= 12)
        return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
}

// ============================================================================
// Step Components (A1-First Flow)
// ============================================================================

function StepA1Upload({ onExtracted, isLoading }: { onExtracted: (data: any, file: File, pass: string) => void, isLoading: boolean }) {
    const [file, setFile] = useState<File | null>(null);
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selected = e.target.files?.[0];
        if (selected && selected.name.endsWith('.pfx')) setFile(selected);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!file || !password) return;

        const formData = new FormData();
        formData.append('certificate', file);
        formData.append('password', password);

        try {
            const res = await fetch('/api/onboarding/extract', { method: 'POST', body: formData });
            if (!res.ok) throw new Error((await res.json()).error);
            const result = await res.json();
            onExtracted(result, file, password);
            toast.success('Metadados extraídos com sucesso!');
        } catch (err: any) {
            toast.error(err.message);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="text-center space-y-2 mb-8">
                <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mx-auto">
                    <FileKey className="w-8 h-8 text-emerald-600" />
                </div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">One-Click Onboarding</h2>
                <p className="text-gray-600 dark:text-gray-400">Suba o certificado A1 para preencher os dados automaticamente.</p>
            </div>

            <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Certificado A1 (.pfx)</label>
                <div
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all ${file ? 'border-emerald-500 bg-emerald-50/50' : 'border-gray-300 hover:border-emerald-400'}`}
                >
                    <input ref={fileInputRef} type="file" accept=".pfx" onChange={handleFileSelect} className="hidden" />
                    {file ? (
                        <div className="flex items-center justify-center gap-3">
                            <CheckCircle className="w-8 h-8 text-emerald-600" />
                            <span className="font-medium">{file.name}</span>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            <Upload className="w-10 h-10 text-gray-400 mx-auto" />
                            <p className="text-sm font-medium">Clique ou arraste o arquivo .pfx</p>
                        </div>
                    )}
                </div>
            </div>

            <div className="space-y-2">
                <label className="text-sm font-medium">Senha do Certificado</label>
                <div className="relative">
                    <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        className="w-full px-4 py-3 rounded-lg border focus:ring-2 focus:ring-emerald-500 outline-none"
                        placeholder="Digite a senha"
                        required
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400">
                        {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                </div>
            </div>

            <Button type="submit" disabled={isLoading || !file || !password} className="w-full bg-emerald-600 py-6 text-lg font-bold">
                {isLoading ? <Loader2 className="animate-spin" /> : "Iniciar Extração"}
            </Button>
        </form>
    );
}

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
            if (!res.ok) throw new Error((await res.json()).error);
            const result = await res.json();
            onComplete(result);
            toast.success('Cliente cadastrado com sucesso!');
        } catch (err: any) {
            toast.error(err.message);
        } finally { setIsSaving(false); }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center border-b pb-4">
                <h3 className="text-lg font-bold">Confirmar Dados da Empresa</h3>
                {isLookupLoading && <Loader2 className="animate-spin text-emerald-600" size={20} />}
            </div>

            <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <label className="text-xs font-bold uppercase text-gray-500">CNPJ (Extraído)</label>
                    <div className="px-4 py-3 bg-gray-50 rounded-lg font-mono text-emerald-700">{formatCNPJ(data.cnpj)}</div>
                </div>
                <div className="space-y-2">
                    <label className="text-xs font-bold uppercase text-gray-500">Razão Social</label>
                    <input value={data.razaoSocial} onChange={e => setData({ ...data, razaoSocial: e.target.value })} className="w-full px-4 py-3 border rounded-lg" />
                </div>
                <div className="space-y-2 col-span-2">
                    <label className="text-xs font-bold uppercase text-gray-500">Regime Tributário</label>
                    <div className="flex gap-4">
                        {['SIMPLES_NACIONAL', 'NORMAL', 'MEI'].map(r => (
                            <button
                                key={r}
                                onClick={() => setData({ ...data, regimeTributario: r as any })}
                                className={`flex-1 py-3 border-2 rounded-lg font-medium transition-all ${data.regimeTributario === r ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-gray-200'}`}
                            >
                                {r.replace('_', ' ')}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            <div className="flex gap-4 pt-6">
                <Button variant="outline" onClick={onBack} className="flex-1">Voltar</Button>
                <Button onClick={handleSave} disabled={isSaving} className="flex-1 bg-emerald-600">
                    {isSaving ? <Loader2 className="animate-spin" /> : "Salvar e Continuar"}
                </Button>
            </div>
        </div>
    );
}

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
        <div className="text-center space-y-6 py-8">
            <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto text-emerald-600">
                <Rocket size={40} />
            </div>
            <div className="space-y-2">
                <h2 className="text-2xl font-bold">Tudo Pronto!</h2>
                <p className="text-gray-600">Agora só falta ativar a captura automática de documentos do SEFAZ.</p>
            </div>
            <Button onClick={handleActivate} disabled={isActivating} className="w-full bg-emerald-600 py-8 text-xl font-bold shadow-lg shadow-emerald-200">
                {isActivating ? <Loader2 className="animate-spin" /> : "Ativar Captura Automática"}
            </Button>
        </div>
    );
}

// ============================================================================
// Main OnboardingWizard Component
// ============================================================================

const steps = [
    { id: 1, title: 'Upload A1', icon: FileKey },
    { id: 2, title: 'Confirmação', icon: Building2 },
    { id: 3, title: 'Ativação', icon: Rocket },
] as const;

export function OnboardingWizard({ onSuccess }: { onSuccess?: () => void }) {
    const router = useRouter();
    const [currentStep, setCurrentStep] = useState<number>(1);
    const [isLoading, setIsLoading] = useState(false);
    const [clientId, setClientId] = useState<string | null>(null);

    // Temp storage for A1 until completion
    const [extracted, setExtracted] = useState<any>(null);
    const [pfxFile, setPfxFile] = useState<File | null>(null);
    const [pfxPass, setPfxPass] = useState('');

    const handleExtracted = (data: any, file: File, pass: string) => {
        setExtracted(data);
        setPfxFile(file);
        setPfxPass(pass);
        setCurrentStep(2);
    };

    const handleComplete = (result: any) => {
        setClientId(result.clientId);
        setCurrentStep(3);
    };

    const handleDone = () => {
        if (onSuccess) {
            onSuccess();
        } else {
            router.push(`/clientes/${clientId}`);
        }
    };

    return (
        <div className="max-w-2xl mx-auto">
            {/* Stepper Bar */}
            <div className="mb-12">
                <div className="flex items-center justify-between relative">
                    <div className="absolute top-1/2 left-0 w-full h-0.5 bg-gray-100 dark:bg-gray-800 -translate-y-1/2 -z-10" />
                    {steps.map((step) => {
                        const Icon = step.icon;
                        const isActive = currentStep === step.id;
                        const isDone = currentStep > step.id;
                        return (
                            <div key={step.id} className="flex flex-col items-center gap-2 bg-white dark:bg-gray-900 px-4">
                                <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${isDone ? 'bg-emerald-600 text-white' : isActive ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 ring-4 ring-emerald-50 dark:ring-emerald-900/20' : 'bg-gray-50 dark:bg-gray-800 text-gray-400'}`}>
                                    {isDone ? <Check size={24} /> : <Icon size={24} />}
                                </div>
                                <span className={`text-xs font-bold uppercase tracking-wider ${isActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-gray-400'}`}>{step.title}</span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Step Content */}
            <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl shadow-gray-200/50 dark:shadow-none border border-gray-100 dark:border-gray-800 p-8">
                {currentStep === 1 && (
                    <StepA1Upload onExtracted={handleExtracted} isLoading={isLoading} />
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

            {/* Help text */}
            <div className="mt-8 text-center">
                <p className="text-sm text-gray-500">Precisa de ajuda? <a href="#" className="text-emerald-600 font-medium underline">Consulte nossa central</a></p>
            </div>
        </div>
    );
}
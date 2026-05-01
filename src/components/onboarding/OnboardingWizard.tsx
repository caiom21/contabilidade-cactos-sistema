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

// ============================================================================
// Types
// ============================================================================

type OnboardingStep = 1 | 2 | 3 | 4;

interface CompanyData {
    cnpj: string;
    razaoSocial: string;
    nomeFantasia?: string;
    regimeTributario: 'SIMPLES_NACIONAL' | 'NORMAL';
}

interface CertificateData {
    file: File | null;
    password: string;
}

interface ValidationResult {
    isValid: boolean;
    cnpjMatch: boolean;
    certificateValid: boolean;
    expiryDate?: string;
    sefazStatus?: 'connected' | 'warning' | 'error';
    message?: string;
}

interface StepOneProps {
    data: CompanyData;
    onChange: (data: Partial<CompanyData>) => void;
    onNext: () => void;
    isLoading: boolean;
}

interface StepTwoProps {
    data: CertificateData;
    onChange: (data: Partial<CertificateData>) => void;
    onNext: () => void;
    onBack: () => void;
    isLoading: boolean;
}

interface StepThreeProps {
    result: ValidationResult | null;
    isValidating: boolean;
    onBack: () => void;
    onNext: () => void;
}

interface StepFourProps {
    companyData: CompanyData;
    validationResult: ValidationResult | null;
    onBack: () => void;
    onConfirm: () => void;
    isActivating: boolean;
}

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
// Step Components
// ============================================================================

function StepOne({ data, onChange, onNext, isLoading }: StepOneProps) {
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (data.cnpj.replace(/\D/g, '').length === 14 && data.razaoSocial.trim()) {
            onNext();
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
                <label
                    htmlFor="cnpj"
                    className="text-sm font-medium text-gray-700 dark:text-gray-300"
                >
                    CNPJ da Empresa
                </label>
                <input
                    id="cnpj"
                    type="text"
                    value={formatCNPJ(data.cnpj)}
                    onChange={(e) => onChange({ cnpj: e.target.value })}
                    placeholder="00.000.000/0000-00"
                    className="w-full px-4 py-3 rounded-lg border border-gray-300 dark:border-gray-600 
                     bg-white dark:bg-gray-800 text-gray-900 dark:text-white
                     focus:ring-2 focus:ring-emerald-500 focus:border-transparent
                     transition-all duration-200"
                    maxLength={18}
                    required
                />
                <p className="text-xs text-gray-500 dark:text-gray-400">
                    Digite o CNPJ completo da empresa que está sendo onboardada.
                </p>
            </div>

            <div className="space-y-2">
                <label
                    htmlFor="razaoSocial"
                    className="text-sm font-medium text-gray-700 dark:text-gray-300"
                >
                    Razão Social
                </label>
                <input
                    id="razaoSocial"
                    type="text"
                    value={data.razaoSocial}
                    onChange={(e) => onChange({ razaoSocial: e.target.value })}
                    placeholder="Ex: Empresa Exemplo Ltda"
                    className="w-full px-4 py-3 rounded-lg border border-gray-300 dark:border-gray-600 
                     bg-white dark:bg-gray-800 text-gray-900 dark:text-white
                     focus:ring-2 focus:ring-emerald-500 focus:border-transparent
                     transition-all duration-200"
                    required
                />
            </div>

            <div className="space-y-2">
                <label
                    htmlFor="nomeFantasia"
                    className="text-sm font-medium text-gray-700 dark:text-gray-300"
                >
                    Nome Fantasia (opcional)
                </label>
                <input
                    id="nomeFantasia"
                    type="text"
                    value={data.nomeFantasia || ''}
                    onChange={(e) => onChange({ nomeFantasia: e.target.value })}
                    placeholder="Ex: Empresa Exemplo"
                    className="w-full px-4 py-3 rounded-lg border border-gray-300 dark:border-gray-600 
                     bg-white dark:bg-gray-800 text-gray-900 dark:text-white
                     focus:ring-2 focus:ring-emerald-500 focus:border-transparent
                     transition-all duration-200"
                />
            </div>

            <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Regime Tributário
                </label>
                <div className="grid grid-cols-2 gap-4">
                    <button
                        type="button"
                        onClick={() => onChange({ regimeTributario: 'SIMPLES_NACIONAL' })}
                        className={`p-4 rounded-lg border-2 transition-all duration-200 text-left ${data.regimeTributario === 'SIMPLES_NACIONAL'
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20'
                            : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                            }`}
                    >
                        <div className="font-medium text-gray-900 dark:text-white">
                            Simples Nacional
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            MEI, ME ou EPP
                        </div>
                    </button>
                    <button
                        type="button"
                        onClick={() => onChange({ regimeTributario: 'NORMAL' })}
                        className={`p-4 rounded-lg border-2 transition-all duration-200 text-left ${data.regimeTributario === 'NORMAL'
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20'
                            : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                            }`}
                    >
                        <div className="font-medium text-gray-900 dark:text-white">
                            Regime Normal
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            Lucro Presumido/Real
                        </div>
                    </button>
                </div>
            </div>

            <Button
                type="submit"
                disabled={
                    isLoading ||
                    data.cnpj.replace(/\D/g, '').length !== 14 ||
                    !data.razaoSocial.trim()
                }
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-6 text-lg font-semibold"
            >
                {isLoading ? (
                    <>
                        <Loader2 className="w-5 h-5 animate-spin mr-2" />
                        Processando...
                    </>
                ) : (
                    <>
                        Próximo
                        <ChevronRight className="w-5 h-5 ml-2" />
                    </>
                )}
            </Button>
        </form>
    );
}

function StepTwo({ data, onChange, onNext, onBack, isLoading }: StepTwoProps) {
    const [showPassword, setShowPassword] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        const file = e.dataTransfer.files[0];
        if (file && file.name.endsWith('.pfx')) {
            onChange({ file });
        }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            onChange({ file });
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (data.file && data.password) {
            onNext();
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Upload do Certificado A1 (.pfx)
                </label>
                <div
                    onDrop={handleDrop}
                    onDragOver={(e) => e.preventDefault()}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all duration-200 ${data.file
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20'
                        : 'border-gray-300 dark:border-gray-600 hover:border-emerald-400 hover:bg-gray-50 dark:hover:bg-gray-800'
                        }`}
                >
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pfx"
                        onChange={handleFileSelect}
                        className="hidden"
                    />
                    {data.file ? (
                        <div className="flex items-center justify-center gap-3">
                            <FileKey className="w-8 h-8 text-emerald-600" />
                            <div>
                                <p className="font-medium text-gray-900 dark:text-white">
                                    {data.file.name}
                                </p>
                                <p className="text-sm text-gray-500 dark:text-gray-400">
                                    {(data.file.size / 1024).toFixed(1)} KB
                                </p>
                            </div>
                        </div>
                    ) : (
                        <>
                            <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                            <p className="text-gray-700 dark:text-gray-300 font-medium">
                                Arraste e solte o arquivo .pfx aqui
                            </p>
                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                ou clique para selecionar
                            </p>
                        </>
                    )}
                </div>
            </div>

            <div className="space-y-2">
                <label
                    htmlFor="password"
                    className="text-sm font-medium text-gray-700 dark:text-gray-300"
                >
                    Senha do Certificado
                </label>
                <div className="relative">
                    <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        value={data.password}
                        onChange={(e) => onChange({ password: e.target.value })}
                        placeholder="Digite a senha do certificado"
                        className="w-full px-4 py-3 pr-12 rounded-lg border border-gray-300 dark:border-gray-600 
                       bg-white dark:bg-gray-800 text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-emerald-500 focus:border-transparent
                       transition-all duration-200"
                        required
                    />
                    <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                    >
                        {showPassword ? (
                            <EyeOff className="w-5 h-5" />
                        ) : (
                            <Eye className="w-5 h-5" />
                        )}
                    </button>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                    A senha será usada apenas para validação e não será armazenada.
                </p>
            </div>

            <div className="flex gap-4">
                <Button
                    type="button"
                    variant="outline"
                    onClick={onBack}
                    className="flex-1 border-gray-300 dark:border-gray-600"
                >
                    <ChevronLeft className="w-5 h-5 mr-2" />
                    Voltar
                </Button>
                <Button
                    type="submit"
                    disabled={isLoading || !data.file || !data.password}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-6 text-lg font-semibold"
                >
                    {isLoading ? (
                        <>
                            <Loader2 className="w-5 h-5 animate-spin mr-2" />
                            Validando...
                        </>
                    ) : (
                        <>
                            Validar Certificado
                            <ChevronRight className="w-5 h-5 ml-2" />
                        </>
                    )}
                </Button>
            </div>
        </form>
    );
}

function StepThree({ result, isValidating, onBack, onNext }: StepThreeProps) {
    if (isValidating || !result) {
        return (
            <div className="flex flex-col items-center justify-center py-16 space-y-6">
                <Loader2 className="w-16 h-16 text-emerald-600 animate-spin" />
                <div className="text-center space-y-2">
                    <p className="text-lg font-medium text-gray-900 dark:text-white">
                        Validando Certificado...
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        Verificando autenticidade e conexão com SEFAZ
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div
                className={`rounded-lg p-6 ${result.isValid
                    ? 'bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800'
                    : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'
                    }`}
            >
                <div className="flex items-start gap-4">
                    {result.isValid ? (
                        <CheckCircle className="w-8 h-8 text-emerald-600 flex-shrink-0" />
                    ) : (
                        <AlertCircle className="w-8 h-8 text-red-600 flex-shrink-0" />
                    )}
                    <div className="space-y-2">
                        <p
                            className={`font-medium ${result.isValid
                                ? 'text-emerald-900 dark:text-emerald-100'
                                : 'text-red-900 dark:text-red-100'
                                }`}
                        >
                            {result.isValid
                                ? 'Certificado Validado com Sucesso!'
                                : 'Erro na Validação'}
                        </p>
                        {result.message && (
                            <p
                                className={`text-sm ${result.isValid
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : 'text-red-700 dark:text-red-300'
                                    }`}
                            >
                                {result.message}
                            </p>
                        )}
                    </div>
                </div>
            </div>

            <div className="space-y-4">
                <h3 className="font-medium text-gray-900 dark:text-white">
                    Detalhes da Validação
                </h3>

                <div className="space-y-3">
                    <div className="flex items-center justify-between py-3 px-4 rounded-lg bg-gray-50 dark:bg-gray-800">
                        <span className="text-sm text-gray-600 dark:text-gray-400">
                            Validade do Certificado
                        </span>
                        <span
                            className={`font-medium ${result.expiryDate
                                ? 'text-gray-900 dark:text-white'
                                : 'text-gray-500'
                                }`}
                        >
                            {result.expiryDate || 'N/A'}
                        </span>
                    </div>

                    <div className="flex items-center justify-between py-3 px-4 rounded-lg bg-gray-50 dark:bg-gray-800">
                        <span className="text-sm text-gray-600 dark:text-gray-400">
                            CNPJ do Certificado
                        </span>
                        <div className="flex items-center gap-2">
                            <span
                                className={`font-medium ${result.cnpjMatch
                                    ? 'text-emerald-600'
                                    : 'text-red-600'
                                    }`}
                            >
                                {result.cnpjMatch ? 'Compatível' : 'Incompatível'}
                            </span>
                            {result.cnpjMatch ? (
                                <Check className="w-4 h-4 text-emerald-600" />
                            ) : (
                                <FileWarning className="w-4 h-4 text-red-600" />
                            )}
                        </div>
                    </div>

                    <div className="flex items-center justify-between py-3 px-4 rounded-lg bg-gray-50 dark:bg-gray-800">
                        <span className="text-sm text-gray-600 dark:text-gray-400">
                            Status SEFAZ
                        </span>
                        <div className="flex items-center gap-2">
                            <span
                                className={`font-medium ${result.sefazStatus === 'connected'
                                    ? 'text-emerald-600'
                                    : result.sefazStatus === 'warning'
                                        ? 'text-yellow-600'
                                        : 'text-red-600'
                                    }`}
                            >
                                {result.sefazStatus === 'connected'
                                    ? 'Conectado'
                                    : result.sefazStatus === 'warning'
                                        ? 'Atenção'
                                        : 'Erro'}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex gap-4">
                <Button
                    type="button"
                    variant="outline"
                    onClick={onBack}
                    className="flex-1 border-gray-300 dark:border-gray-600"
                >
                    <ChevronLeft className="w-5 h-5 mr-2" />
                    Voltar
                </Button>
                <Button
                    type="button"
                    onClick={onNext}
                    disabled={!result.isValid}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white py-6 text-lg font-semibold"
                >
                    Próximo
                    <ChevronRight className="w-5 h-5 ml-2" />
                </Button>
            </div>
        </div>
    );
}

function StepFour({
    companyData,
    validationResult,
    onBack,
    onConfirm,
    isActivating,
}: StepFourProps) {
    return (
        <div className="space-y-6">
            <div className="text-center space-y-2">
                <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mx-auto">
                    <Rocket className="w-8 h-8 text-emerald-600" />
                </div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                    Quase lá!
                </h2>
                <p className="text-gray-600 dark:text-gray-400">
                    Revise os dados e confirme para iniciar a sincronização.
                </p>
            </div>

            <div className="space-y-4">
                <div className="rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
                    <div className="bg-gray-50 dark:bg-gray-800 px-4 py-3">
                        <h3 className="font-medium text-gray-900 dark:text-white">
                            Dados da Empresa
                        </h3>
                    </div>
                    <div className="p-4 space-y-3">
                        <div className="flex justify-between">
                            <span className="text-sm text-gray-500 dark:text-gray-400">
                                CNPJ
                            </span>
                            <span className="font-medium text-gray-900 dark:text-white">
                                {formatCNPJ(companyData.cnpj)}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-sm text-gray-500 dark:text-gray-400">
                                Razão Social
                            </span>
                            <span className="font-medium text-gray-900 dark:text-white text-right ml-4">
                                {companyData.razaoSocial}
                            </span>
                        </div>
                        {companyData.nomeFantasia && (
                            <div className="flex justify-between">
                                <span className="text-sm text-gray-500 dark:text-gray-400">
                                    Nome Fantasia
                                </span>
                                <span className="font-medium text-gray-900 dark:text-white text-right ml-4">
                                    {companyData.nomeFantasia}
                                </span>
                            </div>
                        )}
                        <div className="flex justify-between">
                            <span className="text-sm text-gray-500 dark:text-gray-400">
                                Regime
                            </span>
                            <span className="font-medium text-gray-900 dark:text-white">
                                {companyData.regimeTributario === 'SIMPLES_NACIONAL'
                                    ? 'Simples Nacional'
                                    : 'Regime Normal'}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
                    <div className="bg-gray-50 dark:bg-gray-800 px-4 py-3">
                        <h3 className="font-medium text-gray-900 dark:text-white">
                            Certificado Digital
                        </h3>
                    </div>
                    <div className="p-4 space-y-3">
                        <div className="flex justify-between">
                            <span className="text-sm text-gray-500 dark:text-gray-400">
                                Status
                            </span>
                            <span className="font-medium text-emerald-600 flex items-center gap-1">
                                <Check className="w-4 h-4" />
                                Validado
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-sm text-gray-500 dark:text-gray-400">
                                Validade
                            </span>
                            <span className="font-medium text-gray-900 dark:text-white">
                                {validationResult?.expiryDate || 'N/A'}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 p-4">
                    <p className="text-sm text-blue-800 dark:text-blue-200">
                        <strong>Atenção:</strong> Ao confirmar, iniciaremos a captura
                        automática de documentos fiscais dos últimos 90 dias na SEFAZ.
                    </p>
                </div>
            </div>

            <div className="flex gap-4">
                <Button
                    type="button"
                    variant="outline"
                    onClick={onBack}
                    className="flex-1 border-gray-300 dark:border-gray-600"
                >
                    <ChevronLeft className="w-5 h-5 mr-2" />
                    Voltar
                </Button>
                <Button
                    type="button"
                    onClick={onConfirm}
                    disabled={isActivating}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-6 text-lg font-semibold"
                >
                    {isActivating ? (
                        <>
                            <Loader2 className="w-5 h-5 animate-spin mr-2" />
                            Ativando...
                        </>
                    ) : (
                        <>
                            Confirmar e Iniciar
                            <Rocket className="w-5 h-5 ml-2" />
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
}

// ============================================================================
// Main OnboardingWizard Component
// ============================================================================

const steps = [
    { id: 1, title: 'Dados da Empresa', icon: Building2 },
    { id: 2, title: 'Certificado', icon: FileKey },
    { id: 3, title: 'Validação', icon: CheckCircle },
    { id: 4, title: 'Ativação', icon: Rocket },
] as const;

export function OnboardingWizard() {
    const router = useRouter();
    const [currentStep, setCurrentStep] = useState<OnboardingStep>(1);
    const [isLoading, setIsLoading] = useState(false);
    const [isActivating, setIsActivating] = useState(false);
    const [clientId, setClientId] = useState<string | null>(null);

    const [companyData, setCompanyData] = useState<CompanyData>({
        cnpj: '',
        razaoSocial: '',
        nomeFantasia: '',
        regimeTributario: 'NORMAL',
    });

    const [certificateData, setCertificateData] = useState<CertificateData>({
        file: null,
        password: '',
    });

    const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);

    const handleStep1Submit = async () => {
        setIsLoading(true);
        try {
            const response = await fetch('/api/onboarding/step1', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    cnpj: companyData.cnpj.replace(/\D/g, ''),
                    razaoSocial: companyData.razaoSocial,
                    nomeFantasia: companyData.nomeFantasia || null,
                    regimeTributario: companyData.regimeTributario,
                }),
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Falha ao criar cliente');
            }

            const result = await response.json();
            setClientId(result.client.id);
            setCurrentStep(2);
        } catch (error) {
            alert(error instanceof Error ? error.message : 'Erro desconhecido');
        } finally {
            setIsLoading(false);
        }
    };

    const handleStep2Submit = async () => {
        if (!certificateData.file || !clientId) return;

        setIsLoading(true);
        try {
            const formData = new FormData();
            formData.append('certificate', certificateData.file);
            formData.append('clientId', clientId);
            formData.append('password', certificateData.password);

            const response = await fetch('/api/onboarding/step2', {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Falha na validação do certificado');
            }

            const result = await response.json();

            setValidationResult({
                isValid: result.valid,
                cnpjMatch: result.cnpjMatch,
                certificateValid: result.certificateValid,
                expiryDate: result.expiryDate,
                sefazStatus: result.sefazStatus,
                message: result.message,
            });

            setCurrentStep(3);
        } catch (error) {
            alert(error instanceof Error ? error.message : 'Erro desconhecido');
        } finally {
            setIsLoading(false);
        }
    };

    const handleActivate = async () => {
        if (!clientId) return;

        setIsActivating(true);
        try {
            const response = await fetch('/api/onboarding/activate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ clientId }),
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Falha na ativação');
            }

            // Success - redirect to client detail page
            router.push(`/clientes/${clientId}`);
        } catch (error) {
            alert(error instanceof Error ? error.message : 'Erro desconhecido');
            setIsActivating(false);
        }
    };

    const goToPreviousStep = () => {
        if (currentStep > 1) {
            setCurrentStep((currentStep - 1) as OnboardingStep);
        }
    };

    return (
        <div className="max-w-2xl mx-auto">
            {/* Stepper Bar */}
            <div className="mb-8">
                <div className="flex items-center justify-between">
                    {steps.map((step, index) => {
                        const Icon = step.icon;
                        const isCompleted = currentStep > step.id;
                        const isCurrent = currentStep === step.id;

                        return (
                            <div key={step.id} className="flex items-center">
                                <div
                                    className={`flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all duration-200 ${isCompleted
                                        ? 'bg-emerald-600 border-emerald-600 text-white'
                                        : isCurrent
                                            ? 'border-emerald-600 text-emerald-600 bg-white dark:bg-gray-800'
                                            : 'border-gray-300 dark:border-gray-600 text-gray-400'
                                        }`}
                                >
                                    {isCompleted ? (
                                        <Check className="w-5 h-5" />
                                    ) : (
                                        <Icon className="w-5 h-5" />
                                    )}
                                </div>
                                {index < steps.length - 1 && (
                                    <div
                                        className={`w-12 sm:w-24 h-1 mx-2 transition-all duration-200 ${currentStep > step.id
                                            ? 'bg-emerald-600'
                                            : 'bg-gray-300 dark:bg-gray-600'
                                            }`}
                                    />
                                )}
                            </div>
                        );
                    })}
                </div>
                <div className="flex justify-between mt-2">
                    {steps.map((step) => (
                        <span
                            key={step.id}
                            className={`text-xs font-medium ${currentStep === step.id
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-gray-500 dark:text-gray-400'
                                }`}
                        >
                            {step.title}
                        </span>
                    ))}
                </div>
            </div>

            {/* Step Content */}
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 sm:p-8">
                {currentStep === 1 && (
                    <StepOne
                        data={companyData}
                        onChange={(data) => setCompanyData(prev => ({ ...prev, ...data }))}
                        onNext={handleStep1Submit}
                        isLoading={isLoading}
                    />
                )}
                {currentStep === 2 && (
                    <StepTwo
                        data={certificateData}
                        onChange={(data) => setCertificateData(prev => ({ ...prev, ...data }))}
                        onNext={handleStep2Submit}
                        onBack={goToPreviousStep}
                        isLoading={isLoading}
                    />
                )}
                {currentStep === 3 && (
                    <StepThree
                        result={validationResult}
                        isValidating={isLoading}
                        onBack={goToPreviousStep}
                        onNext={() => setCurrentStep(4)}
                    />
                )}
                {currentStep === 4 && (
                    <StepFour
                        companyData={companyData}
                        validationResult={validationResult}
                        onBack={goToPreviousStep}
                        onConfirm={handleActivate}
                        isActivating={isActivating}
                    />
                )}
            </div>
        </div>
    );
}
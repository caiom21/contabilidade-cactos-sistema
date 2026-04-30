export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variável de ambiente obrigatória não definida: ${name}`);
  }
  return value;
}

export const systaxConfig = {
  baseUrl: process.env.SYSTAX_BASE_URL || 'https://api.systax.com.br/v2',
  appKey: process.env.SYSTAX_APP_KEY || '',
  accountKey: process.env.SYSTAX_ACCOUNT_KEY || '',
  cacheTtlMs: 24 * 60 * 60 * 1000, // 24 hours
};

// Validate required env vars only if we are actually going to use the API
export function validateSystaxConfig() {
  requireEnv('SYSTAX_APP_KEY');
  requireEnv('SYSTAX_ACCOUNT_KEY');
}

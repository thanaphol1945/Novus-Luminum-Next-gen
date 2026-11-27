import type { FreeAiMode } from '../types';

export type AiProviderId = 'gemini' | 'groq' | 'openrouter' | 'mistral' | 'cerebras';

export interface FreeProviderSpec {
  id: AiProviderId;
  name: string;
  shortName: string;
  envVar: string;
  endpoint: string;
  defaultModel: string;
  freeTierNote: string;
}

export interface FreeModelSpec {
  id: string;
  provider: AiProviderId;
  company: string;
  label: string;
  shortLabel: string;
  supportsJsonFormat: boolean;
  isReasoningModel?: boolean;
}

export const DEFAULT_FREE_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_FREE_MODEL = 'gemini-3.1-flash-lite';

export const FREE_PROVIDER_SPECS: Record<AiProviderId, FreeProviderSpec> = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    shortName: 'Gemini',
    envVar: 'GEMINI_API_KEY',
    endpoint: '',
    defaultModel: 'gemini-4-hydrogen',
    freeTierNote: 'Gemini API Free Tier',
  },
  groq: {
    id: 'groq',
    name: 'Groq Cloud',
    shortName: 'Groq',
    envVar: 'GROQ_API_KEY',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'openai/gpt-oss-120b',
    freeTierNote: 'Groq Developer Free Tier',
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter (:free)',
    shortName: 'OpenRouter',
    envVar: 'OPENROUTER_API_KEY',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModel: 'openrouter/free',
    freeTierNote: 'OpenRouter Zero-Cost (:free) Models',
  },
  mistral: {
    id: 'mistral',
    name: 'Mistral AI',
    shortName: 'Mistral',
    envVar: 'MISTRAL_API_KEY',
    endpoint: 'https://api.mistral.ai/v1/chat/completions',
    defaultModel: 'mistral-small-latest',
    freeTierNote: 'Mistral Experiment Free Tier',
  },
  cerebras: {
    id: 'cerebras',
    name: 'Cerebras Inference',
    shortName: 'Cerebras',
    envVar: 'CEREBRAS_API_KEY',
    endpoint: 'https://api.cerebras.ai/v1/chat/completions',
    defaultModel: 'llama-3.3-70b',
    freeTierNote: 'Cerebras Free Tier',
  },
};

export const FREE_PROVIDER_ORDER: AiProviderId[] = [
  'gemini',
  'groq',
  'openrouter',
  'mistral',
  'cerebras',
];

export const FREE_MODEL_CATALOG: FreeModelSpec[] = [
  // Google Gemini Free Tier
  {
    id: 'gemini-4-hydrogen',
    provider: 'gemini',
    company: 'Google',
    label: 'Gemini 4 Hydrogen (Google · Free Tier แนะนำ)',
    shortLabel: 'Gemini 4 Hydrogen',
    supportsJsonFormat: true,
  },
  {
    id: 'gemini-3.1-flash-lite',
    provider: 'gemini',
    company: 'Google',
    label: 'Gemini 3.1 Flash Lite (Google · ตอบไวและประหยัด)',
    shortLabel: 'Gemini 3.1 Flash Lite',
    supportsJsonFormat: true,
  },
  // Groq Free / Production Open-Weight Tier
  {
    id: 'openai/gpt-oss-120b',
    provider: 'groq',
    company: 'OpenAI Open-Weight (via Groq)',
    label: 'GPT-OSS 120B (Groq · รุ่นหลัก 120B แรงและเสถียร)',
    shortLabel: 'GPT-OSS 120B · Groq',
    supportsJsonFormat: true,
    isReasoningModel: true,
  },
  {
    id: 'openai/gpt-oss-20b',
    provider: 'groq',
    company: 'OpenAI Open-Weight (via Groq)',
    label: 'GPT-OSS 20B (Groq · ตอบไวมาก 1,000 t/s)',
    shortLabel: 'GPT-OSS 20B · Groq',
    supportsJsonFormat: true,
    isReasoningModel: true,
  },
  {
    id: 'meta-llama/llama-4-scout-17b-16e-instruct',
    provider: 'groq',
    company: 'Meta (via Groq)',
    label: 'Llama 4 Scout 17B (Groq · รุ่นใหม่รวดเร็ว)',
    shortLabel: 'Llama 4 Scout · Groq',
    supportsJsonFormat: true,
  },
  {
    id: 'qwen/qwen3-32b',
    provider: 'groq',
    company: 'Alibaba Qwen (via Groq)',
    label: 'Qwen 3 32B (Groq · ฉลาดและวิเคราะห์บริบทดี)',
    shortLabel: 'Qwen 3 32B · Groq',
    supportsJsonFormat: false,
    isReasoningModel: true,
  },
  // OpenRouter :free Zero-Cost Models
  {
    id: 'openrouter/free',
    provider: 'openrouter',
    company: 'OpenRouter',
    label: 'OpenRouter Free Auto-Router (เลือกโมเดลฟรี $0 ให้อัตโนมัติ)',
    shortLabel: 'OpenRouter :free Auto',
    supportsJsonFormat: false,
  },
  {
    id: 'deepseek/deepseek-chat-v3-0324:free',
    provider: 'openrouter',
    company: 'DeepSeek (via OpenRouter)',
    label: 'DeepSeek V3 :free (OpenRouter · เล่าเรื่องอนิเมะดีมาก)',
    shortLabel: 'DeepSeek V3 :free',
    supportsJsonFormat: true,
  },
  {
    id: 'deepseek/deepseek-r1-0528:free',
    provider: 'openrouter',
    company: 'DeepSeek (via OpenRouter)',
    label: 'DeepSeek R1 :free (OpenRouter · วางปมเนื้อเรื่องลึก)',
    shortLabel: 'DeepSeek R1 :free',
    supportsJsonFormat: false,
    isReasoningModel: true,
  },
  {
    id: 'meta-llama/llama-3.3-70b-instruct:free',
    provider: 'openrouter',
    company: 'Meta (via OpenRouter)',
    label: 'Llama 3.3 70B Instruct :free (OpenRouter · ฟรี)',
    shortLabel: 'Llama 3.3 70B :free',
    supportsJsonFormat: true,
  },
  {
    id: 'qwen/qwen3-235b-a22b:free',
    provider: 'openrouter',
    company: 'Alibaba Qwen (via OpenRouter)',
    label: 'Qwen 3 235B :free (OpenRouter · โมเดลใหญ่ฟรี)',
    shortLabel: 'Qwen 3 235B :free',
    supportsJsonFormat: false,
    isReasoningModel: true,
  },
  {
    id: 'mistralai/mistral-small-3.1-24b-instruct:free',
    provider: 'openrouter',
    company: 'Mistral (via OpenRouter)',
    label: 'Mistral Small 3.1 24B :free (OpenRouter · ฟรี)',
    shortLabel: 'Mistral Small 3.1 :free',
    supportsJsonFormat: true,
  },
  {
    id: 'google/gemma-3-27b-it:free',
    provider: 'openrouter',
    company: 'Google Gemma (via OpenRouter)',
    label: 'Gemma 3 27B :free (OpenRouter · ฟรี)',
    shortLabel: 'Gemma 3 27B :free',
    supportsJsonFormat: false,
  },
  // Mistral AI Free Experiment Tier
  {
    id: 'mistral-small-latest',
    provider: 'mistral',
    company: 'Mistral AI',
    label: 'Mistral Small (Mistral Free Tier · สมดุลและไว)',
    shortLabel: 'Mistral Small',
    supportsJsonFormat: true,
  },
  {
    id: 'open-mistral-nemo',
    provider: 'mistral',
    company: 'Mistral AI',
    label: 'Mistral Nemo (Mistral Free Tier · น้ำหนักเบา)',
    shortLabel: 'Mistral Nemo',
    supportsJsonFormat: true,
  },
  // Cerebras Free Tier
  {
    id: 'llama-3.3-70b',
    provider: 'cerebras',
    company: 'Meta (via Cerebras)',
    label: 'Llama 3.3 70B (Cerebras Free · ความเร็วสูงมาก)',
    shortLabel: 'Llama 3.3 70B · Cerebras',
    supportsJsonFormat: true,
  },
  {
    id: 'gpt-oss-120b',
    provider: 'cerebras',
    company: 'OpenAI Open-Weight (via Cerebras)',
    label: 'GPT-OSS 120B (Cerebras · โมเดลใหญ่ความเร็วสูง)',
    shortLabel: 'GPT-OSS 120B · Cerebras',
    supportsJsonFormat: true,
    isReasoningModel: true,
  },
  {
    id: 'qwen-3-32b',
    provider: 'cerebras',
    company: 'Alibaba Qwen (via Cerebras)',
    label: 'Qwen 3 32B (Cerebras Free · ฟรี)',
    shortLabel: 'Qwen 3 32B · Cerebras',
    supportsJsonFormat: false,
    isReasoningModel: true,
  },
];

export const FREE_MODEL_MAP = new Map<string, FreeModelSpec>(
  FREE_MODEL_CATALOG.map((m) => [m.id, m]),
);

export const ALLOWED_FREE_MODELS = new Set<string>(FREE_MODEL_CATALOG.map((m) => m.id));
export const ALLOWED_FREE_MODES = new Set<FreeAiMode>(['auto', 'gemini']);

export const DEPRECATED_MODEL_ALIASES: Record<string, string> = {
  'llama-3.1-8b-instant': 'openai/gpt-oss-20b',
  'llama-3.3-70b-versatile': 'openai/gpt-oss-120b',
};

export function resolveFreeAiMode(requested?: unknown): FreeAiMode {
  if (requested === 'gemini') return 'gemini';
  return 'auto';
}

export function resolveFreeModel(requested?: unknown): string {
  if (typeof requested === 'string') {
    const aliased = DEPRECATED_MODEL_ALIASES[requested] || requested;
    if (ALLOWED_FREE_MODELS.has(aliased)) {
      return aliased;
    }
  }
  return DEFAULT_FREE_MODEL;
}

export function getFreeModelSpec(modelId?: unknown): FreeModelSpec {
  const resolved = resolveFreeModel(modelId);
  return FREE_MODEL_MAP.get(resolved) || FREE_MODEL_CATALOG[0];
}

export function getDynamicFreeModelSpec(provider: AiProviderId, modelId: string): FreeModelSpec {
  const existing = FREE_MODEL_MAP.get(modelId);
  if (existing) return existing;
  const providerSpec = FREE_PROVIDER_SPECS[provider];
  const shortRaw = modelId.split('/').pop()?.replace(/:free$/i, '') || modelId;
  return {
    id: modelId,
    provider,
    company: providerSpec.name,
    label: `${modelId} (${providerSpec.shortName} · Live)`,
    shortLabel: `${shortRaw} · ${providerSpec.shortName}`,
    supportsJsonFormat: false,
    isReasoningModel: /r1|reason|think|qwen3|qwq|gpt-oss/i.test(modelId),
  };
}

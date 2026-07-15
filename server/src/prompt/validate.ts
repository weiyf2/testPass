import Ajv from 'ajv';
import type { AssistantPayload } from '../types';
import type { ModelProvider, GenerateInput } from '../providers/types';
import { assistantPayloadSchema } from './schema';

const ajv = new Ajv({ allErrors: true });
const validatePayload = ajv.compile<AssistantPayload>(assistantPayloadSchema);

export interface ValidatedPayload {
  payload: AssistantPayload;
  degraded: boolean;
}

export function isAssistantPayload(value: unknown): value is AssistantPayload {
  return validatePayload(value);
}

export async function finalizeAndValidate(
  provider: ModelProvider,
  input: GenerateInput,
  generatedContent: string
): Promise<ValidatedPayload> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const payload = await provider.finalize(input);
    if (isAssistantPayload(payload)) return { payload, degraded: false };
  }
  if (generatedContent.trim()) {
    return { payload: { type: 'general', text: generatedContent }, degraded: true };
  }
  throw new Error('OUTPUT_SCHEMA_INVALID');
}

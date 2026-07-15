export const assistantPayloadSchema = {
  oneOf: [
    { type: 'object', required: ['type', 'conclusion', 'risks', 'toConfirm', 'nextSteps'],
      additionalProperties: false,
      properties: {
        type: { const: 'risk_summary' },
        conclusion: { type: 'string', minLength: 1 },
        risks: { type: 'array', items: { type: 'object', required: ['title', 'impact'],
          additionalProperties: false,
          properties: { title: { type: 'string' }, impact: { type: 'string' } } } },
        toConfirm: { type: 'array', items: { type: 'string' } },
        nextSteps: { type: 'array', items: { type: 'string' } }
      } },
    { type: 'object', required: ['type', 'questions'], additionalProperties: false,
      properties: { type: { const: 'clarification' },
        questions: { type: 'array', minItems: 1, maxItems: 3, items: { type: 'string' } } } },
    { type: 'object', required: ['type', 'reason', 'offer'], additionalProperties: false,
      properties: { type: { const: 'refusal' },
        reason: { type: 'string' }, offer: { type: 'string' } } },
    { type: 'object', required: ['type', 'text'], additionalProperties: false,
      properties: { type: { const: 'general' }, text: { type: 'string' } } }
  ]
} as const;

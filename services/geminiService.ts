import type {
  CritiqueReport,
  GenerationResponse,
  PlanOption,
  UserRequirements,
} from '../types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  let payload: { error?: string } & T;
  try {
    payload = (await response.json()) as { error?: string } & T;
  } catch {
    throw new Error(`Server returned an unexpected response (${response.status}).`);
  }

  if (!response.ok) {
    throw new Error(payload?.error || `Request failed with status ${response.status}.`);
  }

  return payload;
}

export async function generateFloorPlans(
  requirements: UserRequirements
): Promise<GenerationResponse> {
  return postJson<GenerationResponse>('/api/generate', requirements);
}

export async function refineFloorPlan(
  requirements: UserRequirements,
  plan: PlanOption,
  instruction: string
): Promise<{ option: PlanOption }> {
  return postJson<{ option: PlanOption }>('/api/refine', {
    requirements,
    plan,
    instruction,
  });
}

export async function critiqueFloorPlan(
  requirements: UserRequirements,
  plan: PlanOption
): Promise<{ report: CritiqueReport }> {
  return postJson<{ report: CritiqueReport }>('/api/critique', {
    requirements,
    plan,
  });
}

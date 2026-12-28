import type {
  CritiqueReport,
  GenerationResponse,
  PlanOption,
  UserRequirements,
} from '../types';

const REQUEST_TIMEOUT_MS = 90_000;

async function postJson<T>(
  url: string,
  body: unknown,
  externalSignal?: AbortSignal
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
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
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      if (timedOut) {
        throw new Error(
          'Drafting timed out after 90 seconds. The AI service is busy right now — please try again.'
        );
      }
      throw err;
    }
    throw err;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function generateFloorPlans(
  requirements: UserRequirements,
  signal?: AbortSignal
): Promise<GenerationResponse> {
  return postJson<GenerationResponse>('/api/generate', requirements, signal);
}

export async function refineFloorPlan(
  requirements: UserRequirements,
  plan: PlanOption,
  instruction: string,
  signal?: AbortSignal
): Promise<{ option: PlanOption }> {
  return postJson<{ option: PlanOption }>(
    '/api/refine',
    {
      requirements,
      plan,
      instruction,
    },
    signal
  );
}

export async function critiqueFloorPlan(
  requirements: UserRequirements,
  plan: PlanOption,
  signal?: AbortSignal
): Promise<{ report: CritiqueReport }> {
  return postJson<{ report: CritiqueReport }>(
    '/api/critique',
    {
      requirements,
      plan,
    },
    signal
  );
}


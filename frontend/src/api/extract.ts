import { EXTRACT_TIMEOUT_MS } from '../constants';
import type { ExtractResponse } from '../types';
import { getTodayIso } from '../utils/dates';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

/** Quietly wakes up the Render free-tier backend on page load. */
export function pingHealth(): void {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 15_000);
  fetch(apiUrl('/health'), {
    method: 'GET',
    signal: controller.signal,
  })
    .catch(() => {
      // Non-blocking wake-up ping; errors surface if the user runs Extract.
    })
    .finally(() => window.clearTimeout(timer));
}

export async function extractTasksFromNotes(
  notes: string,
  meetingDate: string = getTodayIso(),
): Promise<ExtractResponse> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), EXTRACT_TIMEOUT_MS);

  try {
    const response = await fetch(apiUrl('/api/extract'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        notes,
        meeting_date: meetingDate,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = `Extraction failed (${response.status}).`;
      try {
        const errorBody = (await response.json()) as { error?: string; detail?: string };
        if (errorBody.detail) detail = errorBody.detail;
        else if (errorBody.error) detail = errorBody.error;
      } catch {
        // Keep generic message when body isn't JSON.
      }
      throw new Error(detail);
    }

    const data = (await response.json()) as ExtractResponse;
    if (!data || !Array.isArray(data.tasks)) {
      throw new Error('Unexpected response format from the extraction server.');
    }
    return data;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        'The server took longer than 60 seconds to respond (Render free tier may still be waking up). Please try again.',
      );
    }
    if (err instanceof TypeError) {
      throw new Error('Could not reach the extraction server. Check your connection or backend URL.');
    }
    throw err instanceof Error ? err : new Error('Failed to extract action items.');
  } finally {
    window.clearTimeout(timer);
  }
}

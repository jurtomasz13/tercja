import type { Recording } from '../song/recording';
import { db } from './db';

const DRAFT_KEY = 'recording';

export async function loadDraft(): Promise<Recording | null> {
  return (await (await db()).get('drafts', DRAFT_KEY)) ?? null;
}

export async function saveDraft(recording: Recording): Promise<void> {
  await (await db()).put('drafts', recording, DRAFT_KEY);
}

export async function clearDraft(): Promise<void> {
  await (await db()).delete('drafts', DRAFT_KEY);
}

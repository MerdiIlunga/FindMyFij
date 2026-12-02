'use server';

import { revalidatePath } from 'next/cache';
import { insertFij, insertManyFij, removeFij, editFij, listZones } from '@/app/api/fij/fij-queries';
import { fijBatchSchema, fijCreateSchema, fijInputSchema } from '@/lib/validation/fij';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { databaseMode } from '@/lib/db/config';
import type { FijInput, ZoneOption } from '@/types/fij';

export async function listZonesAction(): Promise<ZoneOption[]> {
  await requireAdmin();
  if (databaseMode() === 'mock') throw new Error('Zones indisponibles en mode simulé.');
  return listZones();
}

export async function createFijAction(input: FijInput): Promise<{ error: 'zone-invalid' | 'invalid-input' | 'unavailable' | 'access-denied' | 'unexpected' } | null> {
  const parsed = fijCreateSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues.some(issue => issue.path[0] === 'zoneId') ? 'zone-invalid' : 'invalid-input' };
  try {
    await requireAdmin();
    await insertFij(parsed.data);
    revalidatePath('/admin/fij');
    revalidatePath('/');
    return null;
  } catch (error) {
    const dbError = error as { parent?: { code?: string }; original?: { code?: string } };
    const code = dbError.parent?.code ?? dbError.original?.code;
    if (code === '23503' || (code === '23502' && /zone_id/.test(String(error)))) return { error: 'zone-invalid' };
    if (error instanceof Error && error.message === 'Accès refusé.') return { error: 'access-denied' };
    if (error instanceof Error && /mode simulé/.test(error.message)) return { error: 'unavailable' };
    return { error: 'unexpected' };
  }
}

export async function createManyFijAction(inputs: FijInput[]): Promise<void> {
  await requireAdmin();
  if (inputs.length) await insertManyFij(fijBatchSchema.parse(inputs));
  revalidatePath('/admin/fij');
  revalidatePath('/');
}

export async function updateFijAction(id: string, input: FijInput): Promise<void> {
  await requireAdmin();
  await editFij(id, fijInputSchema.parse(input));
  revalidatePath('/admin/fij');
  revalidatePath(`/admin/fij/${id}/edit`);
  revalidatePath('/');
}

export async function deleteFijAction(id: string): Promise<void> {
  await requireAdmin();
  await removeFij(id);
  revalidatePath('/admin/fij');
  revalidatePath('/');
}

async function requireAdmin(): Promise<void> {
  const { data: { user } } = await getSupabaseServerClient().auth.getUser();
  if (!user) throw new Error('Accès refusé.');
}

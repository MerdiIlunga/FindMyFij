'use server';

import { revalidatePath } from 'next/cache';
import { insertFij, insertManyFij, removeFij, editFij } from '@/app/api/fij/fij-queries';
import { fijBatchSchema, fijInputSchema } from '@/lib/validation/fij';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import type { FijInput } from '@/types/fij';

export async function createFijAction(input: FijInput): Promise<void> {
  await requireAdmin();
  await insertFij(fijInputSchema.parse(input));
  revalidatePath('/admin/fij');
  revalidatePath('/');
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

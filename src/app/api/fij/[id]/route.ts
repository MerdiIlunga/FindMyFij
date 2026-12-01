import { NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { fijUpdateSchema } from '@/lib/validation/fij';
import { editFij, findFij, removeFij } from '../fij-queries';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
async function authorized() {
  try { const { data: { user } } = await getSupabaseServerClient().auth.getUser(); return Boolean(user); }
  catch { return false; }
}
export async function GET(_: Request, { params }: { params: { id: string } }) {
  try {
    const fij = await findFij(params.id);
    return fij ? NextResponse.json(fij) : NextResponse.json({ error: 'FIJ introuvable.' }, { status: 404 });
  } catch { return NextResponse.json({ error: 'Impossible de charger la FIJ.' }, { status: 503 }); }
}
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  if (!await authorized()) return NextResponse.json({ error: 'Accès refusé.' }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: 'Corps JSON invalide.' }, { status: 400 }); }
  const parsed = fijUpdateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Données FIJ invalides.' }, { status: 400 });
  try { return NextResponse.json(await editFij(params.id, parsed.data)); }
  catch { return NextResponse.json({ error: 'Impossible de modifier la FIJ.' }, { status: 503 }); }
}
export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  if (!await authorized()) return NextResponse.json({ error: 'Accès refusé.' }, { status: 401 });
  try { await removeFij(params.id); return new Response(null, { status: 204 }); }
  catch { return NextResponse.json({ error: 'Impossible de supprimer la FIJ.' }, { status: 503 }); }
}

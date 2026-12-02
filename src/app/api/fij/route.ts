import { NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { fijBatchSchema, fijCreateSchema } from '@/lib/validation/fij';
import { insertFij, insertManyFij, listFij } from './fij-queries';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function authorized() {
  try {
    const { data: { user } } = await getSupabaseServerClient().auth.getUser();
    return Boolean(user);
  } catch { return false; }
}

export async function GET() {
  try { return NextResponse.json(await listFij()); }
  catch { return NextResponse.json({ error: 'Impossible de charger les FIJ. Vérifiez la configuration serveur.' }, { status: 503 }); }
}

export async function POST(request: Request) {
  if (!await authorized()) return NextResponse.json({ error: 'Accès refusé.' }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: 'Corps JSON invalide.' }, { status: 400 }); }
  if (Array.isArray(body)) {
    const parsed = fijBatchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: 'Données FIJ invalides.' }, { status: 400 });
    try { return NextResponse.json(await insertManyFij(parsed.data), { status: 201 }); }
    catch { return NextResponse.json({ error: 'Impossible d’importer les FIJ.' }, { status: 503 }); }
  }
  const parsed = fijCreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Données FIJ invalides.' }, { status: 400 });
  try { return NextResponse.json(await insertFij(parsed.data), { status: 201 }); }
  catch { return NextResponse.json({ error: 'Impossible de créer la FIJ.' }, { status: 503 }); }
}

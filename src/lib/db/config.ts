export function databaseMode(): 'mock' | 'postgres' {
  return process.env.DATABASE_URL?.trim() ? 'postgres' : 'mock';
}

export function databaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (!url || !/^postgres(?:ql)?:\/\//i.test(url)) {
    throw new Error('Configuration PostgreSQL invalide : vérifiez DATABASE_URL.');
  }
  return url;
}

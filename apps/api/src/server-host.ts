export function resolveListenHost(
  env: NodeJS.ProcessEnv = process.env,
): string {
  const configured = env.HOST?.trim();
  if (env.HOST !== undefined && !configured) {
    throw new Error('HOST must not be empty');
  }
  return configured || '0.0.0.0';
}

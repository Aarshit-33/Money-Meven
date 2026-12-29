const MIN_SECRET_LENGTH = 32;

/** Stops the server from starting with missing or unsafe settings. */
export function validateEnv(env: Record<string, unknown>) {
    const problems: string[] = [];
    if (!env.DATABASE_URL) problems.push('DATABASE_URL is not set');
    const secret = env.JWT_SECRET;
    if (typeof secret !== 'string' || secret.length < MIN_SECRET_LENGTH) {
        problems.push(`JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters`);
    }
    if (problems.length > 0) {
        throw new Error(`Check your .env file (see .env.example): ${problems.join('; ')}`);
    }
    return env;
}

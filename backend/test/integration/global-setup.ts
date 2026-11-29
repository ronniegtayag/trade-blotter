import { execSync } from 'node:child_process';
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { GenericContainer, Wait } from 'testcontainers';

const ENV_FILE = path.resolve(__dirname, '../../.vitest-integration-env.json');

export default async function globalSetup(): Promise<() => Promise<void>> {
  const postgres = await new PostgreSqlContainer('postgres:16-alpine').start();
  const redis = await new GenericContainer('redis:7-alpine')
    .withExposedPorts(6379)
    .withWaitStrategy(Wait.forListeningPorts())
    .start();

  const databaseUrl = postgres.getConnectionUri();
  const redisUrl = `redis://${redis.getHost()}:${redis.getMappedPort(6379)}`;

  const env = {
    NODE_ENV: 'test',
    PORT: '4000',
    DATABASE_URL: databaseUrl,
    REDIS_URL: redisUrl,
    JWT_SECRET: 'integration-test-secret-32chars-min',
    JWT_EXPIRES_SECONDS: '28800',
    CORS_ORIGIN: 'http://localhost:3000',
  };

  writeFileSync(ENV_FILE, JSON.stringify(env), 'utf8');

  execSync('npx prisma db push --skip-generate', {
    cwd: path.resolve(__dirname, '../..'),
    env: { ...process.env, ...env },
    stdio: 'inherit',
  });

  return async () => {
    await redis.stop();
    await postgres.stop();
  };
}
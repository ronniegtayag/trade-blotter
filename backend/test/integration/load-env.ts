import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const ENV_FILE = path.resolve(__dirname, '../../.vitest-integration-env.json');

const raw = readFileSync(ENV_FILE, 'utf8');
const env = JSON.parse(raw) as Record<string, string>;
Object.assign(process.env, env);
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { mavenJavaEnv } from './karafDeploy';

describe('mavenJavaEnv', () => {
  it('sem jdkPath ou com caminho inexistente, herda o ambiente', () => {
    expect(mavenJavaEnv(undefined)).toBeUndefined();
    expect(mavenJavaEnv(path.join(os.tmpdir(), 'nao-existe-jdk-xyz'))).toBeUndefined();
  });

  it('com jdkPath válido, fixa JAVA_HOME e põe o bin do JDK na frente do PATH', () => {
    const jdk = fs.mkdtempSync(path.join(os.tmpdir(), 'jdk8-'));
    const env = mavenJavaEnv(jdk)!;
    expect(env.JAVA_HOME).toBe(jdk);
    const pathKey = Object.keys(env).find((k) => k.toUpperCase() === 'PATH')!;
    expect(env[pathKey]!.split(path.delimiter)[0]).toBe(path.join(jdk, 'bin'));
    fs.rmSync(jdk, { recursive: true });
  });
});

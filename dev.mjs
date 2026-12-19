// dev.mjs — запускает сервер и React-клиент параллельно
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const isWin = process.platform === 'win32';

const tasks = [
  {
    name: 'server',
    cwd: path.join(root, 'server'),
    cmd: isWin ? 'npx.cmd' : 'npx',
    args: ['tsx', 'watch', 'src/server.ts'],
  },
  { name: 'client', cwd: path.join(root, 'client'), cmd: 'npm', args: ['run', 'dev'] },
];

let stopping = false;

function shutdown() {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null) continue;
    if (isWin) {
      // На Windows убиваем всё дерево процессов (npm/tsx запускают cmd.exe)
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  }
  setTimeout(() => process.exit(0), 500);
}

const children = tasks.map(({ name, cwd, cmd, args }) => {
  const child = spawn(cmd, args, {
    cwd,
    shell: isWin,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const log = (stream) => (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line.trim()) stream.write(`[${name}] ${line}\n`);
    }
  };
  child.stdout.on('data', log(process.stdout));
  child.stderr.on('data', log(process.stderr));

  child.on('exit', (code) => {
    console.log(`[${name}] завершился с кодом ${code}`);
    shutdown();
  });

  return child;
});

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

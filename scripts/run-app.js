const { spawn } = require('child_process');

const mode = process.argv[2];
if (!['dev', 'start'].includes(mode) || !process.env.npm_execpath) {
  console.error('Run this through npm run dev or npm start.');
  process.exit(1);
}

const npm = process.env.npm_execpath;
const commands = mode === 'dev'
  ? [['--prefix', 'backend', 'run', 'dev'], ['--prefix', 'frontend', 'run', 'dev']]
  : [['--prefix', 'backend', 'run', 'start'], ['--prefix', 'frontend', 'run', 'preview', '--', '--host', '127.0.0.1', '--port', '5173', '--strictPort']];
const children = commands.map(args => spawn(process.execPath, [npm, ...args], { stdio: 'inherit' }));
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) if (child.exitCode === null) child.kill();
}
for (const child of children) {
  child.on('error', error => { console.error(error.message); stop(1); });
  child.on('exit', code => stop(code ?? 1));
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

import { spawnSync } from 'node:child_process';
const files = ['estimate-formula', 'start-date-calculation', 'remaining-time', 'work-forecast', 'deadline-label']
  .map(name => `tests/${name}.mjs`);
const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', ...files], { stdio: 'inherit' });
if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;

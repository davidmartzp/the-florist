const { spawn } = require('child_process');

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const processes = [
  {
    name: 'backend',
    child: spawn(npmCommand, ['--prefix', 'Backend', 'run', 'dev'], {
      stdio: 'inherit',
    }),
  },
  {
    name: 'frontend',
    child: spawn(npmCommand, ['--prefix', 'Frontend', 'run', 'start', '--', '--host', '0.0.0.0'], {
      stdio: 'inherit',
    }),
  },
];

let shuttingDown = false;

function stopChildren(signal) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  for (const processInfo of processes) {
    if (!processInfo.child.killed) {
      processInfo.child.kill(signal);
    }
  }
}

function scheduleForceExit() {
  setTimeout(() => {
    for (const processInfo of processes) {
      if (!processInfo.child.killed) {
        processInfo.child.kill('SIGKILL');
      }
    }
  }, 3000).unref();
}

let exitedChildren = 0;

for (const processInfo of processes) {
  processInfo.child.on('exit', (code) => {
    exitedChildren += 1;

    if (!shuttingDown) {
      process.exitCode = code || 0;
      stopChildren('SIGTERM');
      scheduleForceExit();
    }

    if (exitedChildren === processes.length) {
      process.exit(process.exitCode || 0);
    }
  });
}

process.on('SIGINT', () => {
  process.exitCode = 0;
  stopChildren('SIGINT');
  scheduleForceExit();
});

process.on('SIGTERM', () => {
  process.exitCode = 0;
  stopChildren('SIGTERM');
  scheduleForceExit();
});

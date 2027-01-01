const { randomBytes } = require('node:crypto');
const { existsSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { spawnSync } = require('node:child_process');
const { createConnection } = require('node:net');

const root = resolve(__dirname, '..');
const backend = resolve(root, 'backend');
const envFile = resolve(backend, '.env.local');
const database = 'postgresql://sms_local:sms_local_dev@127.0.0.1:55432/sms_dev?schema=public';

// Keep setup pointed at the dedicated loopback database.
const env = { ...process.env, DATABASE_URL: database, DIRECT_URL: database };

function run(command, args, cwd) {
    const result = spawnSync(command, args, { cwd, env, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`${command} exited with status ${result.status}`);
}

function databasePortIsOpen() {
    return new Promise((resolve) => {
        const socket = createConnection({ host: '127.0.0.1', port: 55432 });
        socket.setTimeout(1_000);
        socket.once('connect', () => { socket.destroy(); resolve(true); });
        socket.once('error', () => resolve(false));
        socket.once('timeout', () => { socket.destroy(); resolve(false); });
    });
}

async function setup() {
    if (!existsSync(resolve(backend, 'node_modules/prisma/build/index.js'))) {
        throw new Error('Install the repository dependencies before setting up the local database.');
    }

    if (!existsSync(envFile)) {
        writeFileSync(envFile, [
            'NODE_ENV=development',
            'PORT=3001',
            'HOST=127.0.0.1',
            `DATABASE_URL=${database}`,
            `DIRECT_URL=${database}`,
            `JWT_SECRET=${randomBytes(48).toString('hex')}`,
            'JWT_EXPIRES_IN=30m',
            '',
        ].join('\n'), { flag: 'wx', mode: 0o600 });
    }

    if (await databasePortIsOpen()) {
        console.log('Using the database already listening on 127.0.0.1:55432.');
    } else {
        run('docker', ['compose', 'up', '-d', '--wait', 'db'], root);
    }
    run(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], backend);
    run(process.execPath, ['-r', 'ts-node/register', 'prisma/seed.ts'], backend);
}

setup().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});

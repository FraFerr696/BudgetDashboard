// Manda l'APK di release su Telegram, così si installa dal telefono senza cavo.
//
//   npm run send-apk              manda app-release.apk (con versione nella didascalia)
//   npm run send-apk -- --setup   trova il chat id dopo aver scritto /start al bot
//   npm run send-apk -- --debug   manda app-debug.apk
//
// Configurazione in mobile/.env.telegram (git-ignored, mai committarlo):
//   TELEGRAM_BOT_TOKEN=123456:ABC...   da @BotFather → /newbot
//   TELEGRAM_CHAT_ID=987654321         scritto da --setup
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MOBILE = join(dirname(fileURLToPath(import.meta.url)), '..');
const ENV_FILE = join(MOBILE, '.env.telegram');
const args = process.argv.slice(2);

function die(msg) { console.error('✗ ' + msg); process.exit(1); }

function readEnv() {
  if (!existsSync(ENV_FILE)) die(`Manca ${ENV_FILE}: crealo con TELEGRAM_BOT_TOKEN=<token di @BotFather>`);
  const env = {};
  for (const line of readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  if (!env.TELEGRAM_BOT_TOKEN) die('TELEGRAM_BOT_TOKEN mancante in .env.telegram');
  return env;
}

async function tg(token, method, body) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', body });
  const data = await res.json().catch(() => ({}));
  if (!data.ok) die(`Telegram ${method}: ${data.description || 'HTTP ' + res.status}`);
  return data.result;
}

const env = readEnv();

if (args.includes('--setup')) {
  const updates = await tg(env.TELEGRAM_BOT_TOKEN, 'getUpdates');
  const chat = updates.map(u => u.message?.chat).filter(Boolean).pop();
  if (!chat) die('Nessun messaggio ricevuto: apri il bot su Telegram, scrivigli /start e riprova.');
  const text = readFileSync(ENV_FILE, 'utf8').replace(/^\s*TELEGRAM_CHAT_ID=.*\r?\n?/m, '').replace(/\s*$/, '\n');
  writeFileSync(ENV_FILE, text + `TELEGRAM_CHAT_ID=${chat.id}\n`);
  console.log(`✓ Chat trovata (${chat.first_name || chat.title || chat.id}), salvata in .env.telegram`);
  process.exit(0);
}

if (!env.TELEGRAM_CHAT_ID) die('TELEGRAM_CHAT_ID mancante: scrivi /start al bot, poi npm run send-apk -- --setup');

const variant = args.includes('--debug') ? 'debug' : 'release';
const apk = join(MOBILE, 'android', 'app', 'build', 'outputs', 'apk', variant, `app-${variant}.apk`);
if (!existsSync(apk)) die(`APK non trovato: ${apk} (compila prima con gradlew assemble${variant === 'debug' ? 'Debug' : 'Release'})`);

const gradle = readFileSync(join(MOBILE, 'android', 'app', 'build.gradle'), 'utf8');
const versionName = gradle.match(/versionName\s+"([^"]+)"/)?.[1] ?? '?';
const versionCode = gradle.match(/versionCode\s+(\d+)/)?.[1] ?? '?';
const built = statSync(apk).mtime.toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const note = args.filter(a => !a.startsWith('--')).join(' ');

const form = new FormData();
form.append('chat_id', env.TELEGRAM_CHAT_ID);
form.append('caption', `Budget ${versionName} (${versionCode}) · ${variant} · compilata ${built}${note ? '\n' + note : ''}`);
form.append('document', new Blob([readFileSync(apk)], { type: 'application/vnd.android.package-archive' }),
  `Budget-${versionName}${variant === 'debug' ? '-debug' : ''}.apk`);
await tg(env.TELEGRAM_BOT_TOKEN, 'sendDocument', form);
console.log(`✓ Inviata su Telegram: Budget ${versionName} (${variant})`);

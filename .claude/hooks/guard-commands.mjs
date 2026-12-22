#!/usr/bin/env node
// PreToolUse guard for Claude Code's Bash and PowerShell tools.
//
// Second line of defense behind the permission rules in .claude/settings.json.
// Permission rules match the command text as Claude usually writes it; this hook
// also catches rewritten forms such as `git -C . push`, `bash -c "git commit"`,
// absolute paths, and redirects that write outside the project.
//
// Exit 0 = no objection (normal permission flow continues).
// Exit 2 = block. The message on stderr goes back to Claude.
//
// It is best-effort text inspection, not a sandbox. Keep it simple and readable.

import os from 'node:os';
import path from 'node:path';

const isWindows = process.platform === 'win32';
const p = isWindows ? path.win32 : path.posix;

function block(reason) {
  process.stderr.write(
    `Blocked by .claude/hooks/guard-commands.mjs: ${reason}\n` +
      'Do not try another way to run this. Stop and tell the developer what you need.\n',
  );
  process.exit(2);
}

async function readStdin() {
  let data = '';
  for await (const chunk of process.stdin) data += chunk;
  return data;
}

// ---------- input ----------

let input;
try {
  input = JSON.parse(await readStdin());
} catch {
  block('could not read the hook input.');
}

const command = String(input?.tool_input?.command ?? '');
if (!command.trim()) process.exit(0);

const projectDir = normalize(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
let cwd = normalize(input.cwd || projectDir);
const tempDir = normalize(os.tmpdir());

// ---------- tokenizing ----------

const SEPARATORS = new Set(['&&', '||', ';', '|', '&', '(', ')', '`', '{', '}', '$(']);
const REDIRECTS = new Set(['>', '>>', '1>', '2>', '1>>', '2>>', '*>', '*>>']);

function tokenize(text) {
  return text
    .replace(/(\$\(|&&|\|\||[;|&()`{}\n\r])/g, ' $1 ')
    .replace(/(^|\s)(\d?\*?>>?)(?=\S)/g, '$1$2 ') // split ">file" into "> file"
    .split(/\s+/)
    .map((t) => t.replace(/^['"]+|['"]+$/g, ''))
    .filter(Boolean)
    .map((t) => (t === '\n' || t === '\r' ? ';' : t));
}

function programName(token) {
  return p
    .basename(token.replace(/\\/g, '/'))
    .toLowerCase()
    .replace(/\.(exe|cmd|bat|ps1)$/, '');
}

const tokens = tokenize(command);

// Split into simple commands so each program is checked with its own arguments.
const segments = [];
let current = [];
for (const t of tokens) {
  if (SEPARATORS.has(t)) {
    if (current.length) segments.push(current);
    current = [];
  } else {
    current.push(t);
  }
}
if (current.length) segments.push(current);

// Strip wrappers that just run their argument, e.g. `bash -c "git push"` or `cmd /c ...`.
const WRAPPERS = new Set([
  'bash',
  'sh',
  'zsh',
  'cmd',
  'powershell',
  'pwsh',
  'env',
  'timeout',
  'nohup',
  'time',
  'nice',
  'command',
  'xargs',
]);
function unwrap(seg) {
  let s = seg;
  for (let guard = 0; guard < 5 && s.length; guard++) {
    const prog = programName(s[0]);
    if (!WRAPPERS.has(prog)) break;
    s = s.slice(1);
    while (
      s.length &&
      (s[0].startsWith('-') ||
        (s[0].startsWith('/') && s[0].length <= 3) ||
        /^[A-Z_][A-Z0-9_]*=/.test(s[0]))
    ) {
      s = s.slice(1);
    }
  }
  // Leading env assignments: FOO=bar cmd
  while (s.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(s[0])) s = s.slice(1);
  return s;
}

// ---------- path checks ----------

function normalize(dir) {
  let d = String(dir).replace(/\\/g, '/');
  if (isWindows) {
    const gitBash = d.match(/^\/([a-zA-Z])(\/|$)/); // /c/Users/... from Git Bash
    if (gitBash) d = `${gitBash[1]}:/${d.slice(3)}`;
  }
  const resolved = p.resolve(d);
  return isWindows ? resolved.toLowerCase().replace(/\\/g, '/') : resolved;
}

const SAFE_SINKS = new Set(['/dev/null', 'nul', '$null', '/dev/stdout', '/dev/stderr']);

function isInside(target, root) {
  return target === root || target.startsWith(root.endsWith('/') ? root : `${root}/`);
}

function resolvePath(raw) {
  let t = raw.replace(/^['"]|['"]$/g, '');
  if (SAFE_SINKS.has(t.toLowerCase())) return null;
  if (/^(\$HOME|\$env:|%[A-Z_]+%|\$\{?[A-Z_]+)/i.test(t)) return 'UNRESOLVED';
  if (t === '~' || t.startsWith('~/') || t.startsWith('~\\')) t = p.join(os.homedir(), t.slice(1));
  return normalize(
    p.isAbsolute(t) || /^[a-zA-Z]:[\\/]/.test(t) || t.startsWith('/') ? t : p.join(cwd, t),
  );
}

function checkPath(raw, why) {
  const resolved = resolvePath(raw);
  if (resolved === null) return;
  if (resolved === 'UNRESOLVED')
    block(`${why} uses an environment-variable path (${raw}). Use a path inside the project.`);
  if (isInside(resolved, projectDir) || isInside(resolved, tempDir)) {
    if (/(^|\/)\.git(\/|$)/.test(resolved) && why !== 'reading')
      block(`${why} touches the .git folder (${raw}).`);
    return;
  }
  block(`${why} targets a path outside the project (${raw}). Only work inside ${projectDir}.`);
}

// ---------- rules ----------

const GIT_BLOCKED = new Set([
  'commit',
  'push',
  'merge',
  'rebase',
  'reset',
  'tag',
  'cherry-pick',
  'revert',
  'am',
  'clean',
  'restore',
  'filter-branch',
  'filter-repo',
  'update-ref',
  'replace',
  'gc',
  'prune',
  'remote',
  'config',
]);
const GIT_OPTS_WITH_VALUE = new Set([
  '-c',
  '-C',
  '--git-dir',
  '--work-tree',
  '--namespace',
  '--exec-path',
]);

function checkGit(args) {
  let i = 0;
  while (i < args.length && args[i].startsWith('-')) i += GIT_OPTS_WITH_VALUE.has(args[i]) ? 2 : 1;
  const sub = (args[i] || '').toLowerCase();
  const rest = args.slice(i + 1);
  const msg =
    'commits, pushes, merges, history rewrites and discarding changes are done by the developer. Prepare the change and run /ship-prep instead.';
  if (GIT_BLOCKED.has(sub)) {
    if (sub === 'remote' && (rest.length === 0 || ['-v', 'show', 'get-url'].includes(rest[0])))
      return;
    if (sub === 'config' && rest.some((a) => ['--get', '--list', '-l', '--get-all'].includes(a)))
      return;
    block(`git ${sub}: ${msg}`);
  }
  if (
    sub === 'checkout' &&
    rest.some((a) => a === '--' || a === '.' || a === '-f' || a === '--force')
  )
    block(`git checkout that discards changes: ${msg}`);
  if (
    sub === 'switch' &&
    rest.some((a) => ['-f', '--force', '--discard-changes', '-C'].includes(a))
  )
    block(`forced git switch: ${msg}`);
  if (
    sub === 'branch' &&
    rest.some((a) =>
      ['-d', '-D', '--delete', '-m', '-M', '--move', '-f', '--force', '-c', '-C'].includes(a),
    )
  )
    block(`deleting, renaming or forcing branches: ${msg}`);
  if (sub === 'stash' && ['drop', 'clear'].includes((rest[0] || '').toLowerCase()))
    block(`git stash ${rest[0]}: ${msg}`);
  if (sub === 'worktree' && ['remove', 'prune'].includes((rest[0] || '').toLowerCase()))
    block(`git worktree ${rest[0]}: ${msg}`);
}

const GH_READ_ONLY = new Set(['view', 'list', 'status', 'checks', 'diff', 'watch']);
function checkGh(args) {
  const [group = '', action = ''] = args.map((a) => a.toLowerCase());
  if (
    ['pr', 'issue', 'run', 'workflow', 'release', 'repo'].includes(group) &&
    GH_READ_ONLY.has(action)
  )
    return;
  block(
    `gh ${group} ${action}: Claude drafts PRs, issues and releases as text; the developer publishes them.`,
  );
}

function checkNpm(prog, args) {
  const a = args.map((x) => x.toLowerCase());
  if (a.includes('-g') || a.includes('--global') || a.includes('--location=global'))
    block(`${prog} global install: install tools as devDependencies instead.`);
  if (
    [
      'publish',
      'unpublish',
      'link',
      'adduser',
      'login',
      'logout',
      'token',
      'owner',
      'access',
      'deprecate',
    ].includes(a[0])
  )
    block(`${prog} ${a[0]} is not allowed.`);
  if (a[0] === 'config' && a[1] !== 'get' && a[1] !== 'list')
    block(`${prog} config changes are not allowed.`);
  if (prog === 'npx' && (a.includes('-y') || a.includes('--yes')))
    block('npx --yes downloads and runs packages without asking. Add the tool to devDependencies.');
  if (a.includes('drizzle-kit') && a.includes('push'))
    block('drizzle-kit push skips migrations. Use npm run db:generate and npm run db:migrate.');
  if (a.includes('drizzle-kit') && (a.includes('migrate') || a.includes('studio')))
    block(
      'drizzle-kit migrate and studio connect to whatever DATABASE_URL holds, skipping the local-only check. Use npm run db:migrate.',
    );
  if (a.some((x) => x.startsWith('db:migrate:remote')))
    block(
      'db:migrate:remote migrates staging or production and runs only in GitHub Actions. Use npm run db:migrate for the local database.',
    );
}

const SYSTEM_PROGRAMS = new Set([
  'sudo',
  'su',
  'runas',
  'shutdown',
  'reboot',
  'halt',
  'format',
  'diskpart',
  'mkfs',
  'fdisk',
  'reg',
  'regedit',
  'setx',
  'sc',
  'net',
  'netsh',
  'takeown',
  'icacls',
  'schtasks',
  'bcdedit',
  'choco',
  'winget',
  'scoop',
  'apt',
  'apt-get',
  'brew',
  'dnf',
  'yum',
  'pacman',
  'chown',
  'crontab',
  'launchctl',
  'systemctl',
  'stop-computer',
  'restart-computer',
  'format-volume',
  'clear-disk',
  'set-executionpolicy',
  'set-itemproperty',
  'new-itemproperty',
  'remove-itemproperty',
  'start-process',
  'invoke-expression',
  'iex',
  'set-service',
  'new-service',
]);

const FILE_WRITERS = new Set([
  'rm',
  'rmdir',
  'del',
  'erase',
  'rd',
  'mv',
  'move',
  'cp',
  'copy',
  'xcopy',
  'robocopy',
  'mkdir',
  'md',
  'touch',
  'tee',
  'ln',
  'chmod',
  'truncate',
  'dd',
  'sed',
  'remove-item',
  'ri',
  'move-item',
  'mi',
  'copy-item',
  'cpi',
  'new-item',
  'ni',
  'set-content',
  'sc',
  'add-content',
  'ac',
  'out-file',
  'rename-item',
  'rni',
  'clear-content',
]);

const ENV_FILE = /(^|[\\/])\.env(\.(?!example$)[\w.-]+)?$/i;
const DOWNLOADERS = new Set([
  'curl',
  'wget',
  'invoke-webrequest',
  'iwr',
  'invoke-restmethod',
  'irm',
]);
const SHELLS = new Set([
  'sh',
  'bash',
  'zsh',
  'pwsh',
  'powershell',
  'iex',
  'invoke-expression',
  'node',
  'python',
  'python3',
]);

// Download piped into a shell anywhere in the command.
for (let i = 0; i < tokens.length; i++) {
  if (DOWNLOADERS.has(programName(tokens[i]))) {
    for (let j = i + 1; j < tokens.length; j++) {
      if (tokens[j] === '|' && SHELLS.has(programName(tokens[j + 1] || ''))) {
        block('downloading a script and piping it into a shell is not allowed.');
      }
    }
  }
}

for (const rawSeg of segments) {
  const seg = unwrap(rawSeg);
  if (!seg.length) continue;
  const prog = programName(seg[0]);
  const args = seg.slice(1);

  // Track directory changes so later relative paths resolve correctly.
  if (['cd', 'pushd', 'set-location', 'sl', 'chdir'].includes(prog)) {
    const target = args.find((a) => !a.startsWith('-'));
    if (target) {
      const resolved = resolvePath(target);
      if (resolved === 'UNRESOLVED') block(`cd to an environment-variable path (${target}).`);
      if (resolved && !isInside(resolved, projectDir) && !isInside(resolved, tempDir)) {
        block(`cd to ${target} leaves the project. Only work inside ${projectDir}.`);
      }
      if (resolved) cwd = resolved;
    }
    continue;
  }

  if (SYSTEM_PROGRAMS.has(prog))
    block(`${prog} changes system settings or runs with elevated rights.`);
  if (prog === 'git') checkGit(args);
  if (prog === 'gh') checkGh(args);
  if (prog === 'npm' || prog === 'npx' || prog === 'pnpm' || prog === 'yarn' || prog === 'bun')
    checkNpm(prog, args);

  // Secrets: any argument that names a real .env file (.env.example is fine).
  for (const a of args) {
    if (ENV_FILE.test(a.replace(/^-[\w-]+[:=]/, '')))
      block(`${a} may hold secrets. Only .env.example may be read or edited.`);
  }

  // Recursive deletes of broad targets.
  const recursive = args.some(
    (a) => /^-[a-z]*r[a-z]*$/i.test(a) || /^-recurse$/i.test(a) || /^\/s$/i.test(a),
  );
  if (recursive && ['rm', 'rmdir', 'rd', 'del', 'erase', 'remove-item', 'ri'].includes(prog)) {
    for (const a of args) {
      if (['/', '/*', '*', '.', './', '..', '~', 'c:', 'c:/', 'c:\\'].includes(a.toLowerCase()))
        block(`recursive delete of "${a}" is too broad.`);
    }
  }

  // File writers: every path-looking argument must stay inside the project.
  if (FILE_WRITERS.has(prog)) {
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (/^-/.test(a)) continue; // options; PowerShell values are checked as the next token
      if (/^\/[a-z]$/i.test(a)) continue; // cmd.exe switches like /s /q
      if (prog === 'sed' && i === 0) continue; // sed script
      checkPath(a, `${prog}`);
    }
  }
}

// Redirections (`> file`, `>> file`, `2> file`) from any program.
for (let i = 0; i < tokens.length - 1; i++) {
  if (REDIRECTS.has(tokens[i])) {
    const target = tokens[i + 1];
    if (SEPARATORS.has(target) || /^&\d$/.test(target)) continue;
    if (ENV_FILE.test(target)) block(`redirecting output into ${target} is not allowed.`);
    checkPath(target, 'redirect');
  }
}

process.exit(0);

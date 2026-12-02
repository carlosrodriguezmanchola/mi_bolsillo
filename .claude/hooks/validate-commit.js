#!/usr/bin/env node
// Hook PreToolUse (Bash): valida los mensajes de `git commit`.
//  1. Sin coautoría ni referencias a la sesión de Claude.
//  2. Estructura Conventional Commits: type(scope)!: descripción
//  3. Descripción en español.
// Si algo no cumple, termina con código 2 y explica el motivo a Claude (stderr).

const TIPOS = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert'];

// Verbos en inglés (imperativo/pasado) que delatan una descripción en inglés.
const VERBOS_INGLES = new Set([
  'add', 'added', 'adds', 'fix', 'fixed', 'fixes', 'update', 'updated', 'updates', 'remove', 'removed',
  'create', 'created', 'implement', 'implemented', 'change', 'changed', 'improve', 'improved', 'refactor',
  'refactored', 'move', 'moved', 'rename', 'renamed', 'delete', 'deleted', 'initial', 'init', 'set', 'use',
  'make', 'merge', 'bump', 'enable', 'disable', 'handle', 'support', 'allow', 'prevent', 'ensure', 'replace',
  'organize', 'unify', 'configure', 'install', 'setup', 'introduce', 'clean', 'cleanup', 'rework', 'simplify',
]);

const PROHIBIDO = [
  [/co-authored-by/i, 'contiene un trailer "Co-Authored-By" (no se permite coautoría)'],
  [/noreply@anthropic\.com/i, 'referencia a noreply@anthropic.com'],
  [/claude\.ai\/code/i, 'contiene el enlace a la sesión de Claude'],
  [/generated with.{0,40}claude/i, 'contiene la marca "Generated with Claude Code"'],
  [/\bsession_[A-Za-z0-9]{6,}/, 'contiene un identificador de sesión de Claude'],
];

function salir(motivos) {
  const msg = [
    'Commit bloqueado por el hook validate-commit:',
    ...motivos.map((m) => `  - ${m}`),
    '',
    'Reglas del repo:',
    '  * Formato Conventional Commits: tipo(alcance opcional)!: descripción',
    `  * Tipos permitidos: ${TIPOS.join(', ')}`,
    '  * Descripción en español, en imperativo/infinitivo breve (ej: "docs(mer): agregar modelo entidad-relación").',
    '  * Cuerpo y pie opcionales, también en español.',
    '  * Sin Co-Authored-By, sin enlace ni identificador de sesión de Claude.',
    'Corrige el mensaje y vuelve a ejecutar el commit.',
  ].join('\n');
  process.stderr.write(msg + '\n');
  process.exit(2);
}

// Extrae el texto del mensaje de commit del comando (-m "...", -m '...', heredoc, here-string).
function extraerMensaje(cmd) {
  const partes = [];

  // Heredoc: <<'EOF' ... EOF   |   PowerShell here-string: @' ... '@  /  @" ... "@
  const heredoc = cmd.match(/<<-?\s*['"]?(\w+)['"]?\r?\n([\s\S]*?)\r?\n\s*\1\b/);
  if (heredoc) partes.push(heredoc[2]);
  const hereString = cmd.match(/@(['"])\r?\n([\s\S]*?)\r?\n\1@/);
  if (hereString) partes.push(hereString[2]);

  // -m "..." / -m '...' / --message="..."
  const re = /(?:^|\s)(?:-m|--message)(?:\s+|=)(?:"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+))/g;
  let m;
  while ((m = re.exec(cmd)) !== null) partes.push(m[1] ?? m[2] ?? m[3] ?? '');

  return partes.length ? partes.join('\n\n') : null;
}

let entrada = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => (entrada += c));
process.stdin.on('end', () => {
  let cmd = '';
  try {
    cmd = (JSON.parse(entrada).tool_input || {}).command || '';
  } catch {
    process.exit(0);
  }

  if (!/\bgit\b[^\n|;&]*\bcommit\b/.test(cmd)) process.exit(0);

  const motivos = [];

  for (const [re, texto] of PROHIBIDO) {
    if (re.test(cmd)) motivos.push(texto);
  }

  const mensaje = extraerMensaje(cmd);
  // Sin mensaje explícito (ej. --amend --no-edit): solo se aplican las reglas de contenido prohibido.
  if (mensaje !== null) {
    const cabecera = mensaje.replace(/\\"/g, '"').split(/\r?\n/).find((l) => l.trim() !== '') || '';
    const f = cabecera.trim().match(/^(\w+)(\([^)\s]+\))?(!)?:\s+(.+)$/);

    if (!f) {
      motivos.push(`la primera línea "${cabecera.trim()}" no sigue el formato "tipo(alcance)!: descripción"`);
    } else {
      const [, tipo, , , descripcion] = f;
      if (!TIPOS.includes(tipo)) motivos.push(`tipo "${tipo}" no permitido`);
      const primera = descripcion.split(/\s+/)[0].toLowerCase().replace(/[^a-z]/g, '');
      if (VERBOS_INGLES.has(primera)) motivos.push(`la descripción parece estar en inglés ("${primera}..."); debe estar en español`);
      if (descripcion.length > 100) motivos.push('la descripción supera los 100 caracteres');
      if (/\.$/.test(descripcion.trim())) motivos.push('la descripción no debe terminar en punto');
    }
  }

  if (motivos.length) salir(motivos);
  process.exit(0);
});

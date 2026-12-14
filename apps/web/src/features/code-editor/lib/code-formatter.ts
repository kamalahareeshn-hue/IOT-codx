import type { FirmwareLanguage } from '@/types/ide';

export function detectMonacoLanguage(
  filePath: string,
  projectLanguage: FirmwareLanguage
): 'cpp' | 'python' {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.py')) return 'python';
  if (
    lower.endsWith('.ino') ||
    lower.endsWith('.cpp') ||
    lower.endsWith('.c') ||
    lower.endsWith('.h') ||
    lower.endsWith('.hpp')
  ) {
    return 'cpp';
  }
  return projectLanguage === 'MicroPython' ? 'python' : 'cpp';
}

export function formatCppCode(source: string, tabSize: 2 | 4 = 2): string {
  const indentUnit = ' '.repeat(tabSize);
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const formatted: string[] = [];
  let depth = 0;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed === '') {
      if (formatted.length > 0 && formatted[formatted.length - 1] !== '') {
        formatted.push('');
      }
      continue;
    }

    // Decrease indent before closing brace lines
    if (trimmed.startsWith('}')) {
      depth = Math.max(0, depth - 1);
    }

    if (trimmed.startsWith('#')) {
      formatted.push(trimmed);
    } else {
      formatted.push(`${indentUnit.repeat(depth)}${trimmed}`);
    }

    // Adjust brace depth for subsequent lines (ignoring string literals simply)
    const stripped = trimmed.replace(/"(?:\\.|[^"\\])*"/g, '');
    const opens = (stripped.match(/\{/g) ?? []).length;
    const closes = (stripped.match(/\}/g) ?? []).length;
    const net = opens - closes;
    if (trimmed.startsWith('}')) {
      depth = Math.max(0, depth + net + 1);
    } else {
      depth = Math.max(0, depth + net);
    }
  }

  while (formatted.length > 0 && formatted[formatted.length - 1] === '') {
    formatted.pop();
  }

  return `${formatted.join('\n')}\n`;
}

export function formatPythonCode(source: string): string {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const normalized = lines.map((line) => line.replace(/\t/g, '    ').replace(/\s+$/g, ''));

  const collapsed: string[] = [];
  let blankStreak = 0;
  for (const line of normalized) {
    if (line === '') {
      blankStreak += 1;
      if (blankStreak <= 2) collapsed.push('');
    } else {
      blankStreak = 0;
      collapsed.push(line);
    }
  }

  while (collapsed.length > 0 && collapsed[collapsed.length - 1] === '') {
    collapsed.pop();
  }

  return `${collapsed.join('\n')}\n`;
}

export function formatFirmwareCode(
  source: string,
  filePath: string,
  projectLanguage: FirmwareLanguage,
  tabSize: 2 | 4 = 2
): string {
  const lang = detectMonacoLanguage(filePath, projectLanguage);
  if (lang === 'python') {
    return formatPythonCode(source);
  }
  return formatCppCode(source, tabSize);
}

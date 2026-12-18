const WORKFLOW_SECTION = /\s*\[([A-Z][A-Z0-9_]*):[\s\S]*?:\1\]/g;

export function readableWorkflowNotes(value, fallback = '') {
  const notes = String(value || '').replace(/\\n/g, '\n');
  const readable = notes
    .replace(WORKFLOW_SECTION, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
  return readable || fallback;
}

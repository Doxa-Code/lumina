/** One line of a JavaScript stack trace. Line and column are 1-based, as browsers print them. */
export interface StackFrame {
  functionName: string | null;
  fileUrl: string;
  line: number;
  column: number;
}

const CHROME_FRAME = /^\s*at (?:(.+?) \()?((?:https?|file|webpack|blob):[^\s)]+?):(\d+):(\d+)\)?\s*$/;
const GECKO_FRAME = /^\s*(.*?)@((?:https?|file|webpack|blob):[^\s]+?):(\d+):(\d+)\s*$/;

/** The frames of a stack trace printed by Chrome, Edge, Firefox or Safari; lines that are not frames are skipped. */
export function parseStackTrace(stack: string): StackFrame[] {
  return stack.split('\n').flatMap((line) => {
    const match = CHROME_FRAME.exec(line) ?? GECKO_FRAME.exec(line);
    if (!match) return [];
    const [, functionName, fileUrl, lineNumber, column] = match;
    return [{ functionName: functionName && functionName.trim() !== '' ? functionName.trim() : null, fileUrl: fileUrl as string, line: Number(lineNumber), column: Number(column) }];
  });
}

export function formatStackFrame(frame: StackFrame): string {
  const location = `${frame.fileUrl}:${frame.line}:${frame.column}`;
  return frame.functionName ? `at ${frame.functionName} (${location})` : `at ${location}`;
}

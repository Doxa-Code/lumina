interface TokenPattern {
  pattern: RegExp;
  className: string;
}

/** Simple syntax highlighting for common languages: the HTML of the code, with a span around each token. */
export function highlightCode(code: string, language: string): string {
  const escapeHtml = (str: string) =>
    str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const escaped = escapeHtml(code);

  const patterns: Record<string, TokenPattern[]> = {
    typescript: [
      { pattern: /(\/\/.*$)/gm, className: 'text-gray-500' }, // Comments
      { pattern: /(\/\*[\s\S]*?\*\/)/g, className: 'text-gray-500' }, // Multi-line comments
      { pattern: /('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)/g, className: 'text-emerald-400' }, // Strings
      { pattern: /\b(import|export|from|const|let|var|function|return|if|else|for|while|class|extends|new|async|await|try|catch|throw|typeof|instanceof)\b/g, className: 'text-purple-400' }, // Keywords
      { pattern: /\b(true|false|null|undefined|NaN|Infinity)\b/g, className: 'text-orange-400' }, // Literals
      { pattern: /\b(\d+\.?\d*)\b/g, className: 'text-orange-400' }, // Numbers
      { pattern: /(@\w+)/g, className: 'text-yellow-400' }, // Decorators
      { pattern: /\b([A-Z][a-zA-Z0-9]*)\b/g, className: 'text-cyan-400' }, // Types/Classes
    ],
    javascript: [
      { pattern: /(\/\/.*$)/gm, className: 'text-gray-500' },
      { pattern: /(\/\*[\s\S]*?\*\/)/g, className: 'text-gray-500' },
      { pattern: /('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)/g, className: 'text-emerald-400' },
      { pattern: /\b(import|export|from|const|let|var|function|return|if|else|for|while|class|extends|new|async|await|try|catch|throw|typeof|instanceof|require)\b/g, className: 'text-purple-400' },
      { pattern: /\b(true|false|null|undefined|NaN|Infinity)\b/g, className: 'text-orange-400' },
      { pattern: /\b(\d+\.?\d*)\b/g, className: 'text-orange-400' },
    ],
    python: [
      { pattern: /(#.*$)/gm, className: 'text-gray-500' },
      { pattern: /('''[\s\S]*?'''|"""[\s\S]*?""")/g, className: 'text-gray-500' },
      { pattern: /('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g, className: 'text-emerald-400' },
      { pattern: /\b(import|from|as|def|return|if|elif|else|for|while|class|with|try|except|raise|lambda|yield|async|await|True|False|None)\b/g, className: 'text-purple-400' },
      { pattern: /\b(\d+\.?\d*)\b/g, className: 'text-orange-400' },
      { pattern: /@(\w+)/g, className: 'text-yellow-400' },
    ],
    go: [
      { pattern: /(\/\/.*$)/gm, className: 'text-gray-500' },
      { pattern: /(\/\*[\s\S]*?\*\/)/g, className: 'text-gray-500' },
      { pattern: /('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`[^`]*`)/g, className: 'text-emerald-400' },
      { pattern: /\b(package|import|func|return|if|else|for|range|switch|case|default|var|const|type|struct|interface|map|chan|go|defer|select|break|continue|fallthrough|goto)\b/g, className: 'text-purple-400' },
      { pattern: /\b(true|false|nil|iota)\b/g, className: 'text-orange-400' },
      { pattern: /\b(\d+\.?\d*)\b/g, className: 'text-orange-400' },
    ],
    bash: [
      { pattern: /(#.*$)/gm, className: 'text-gray-500' },
      { pattern: /('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g, className: 'text-emerald-400' },
      { pattern: /\b(curl|npm|pip|go|docker|export|echo|cd|ls|mkdir|rm|cp|mv)\b/g, className: 'text-purple-400' },
      { pattern: /(-[a-zA-Z]+|--[a-zA-Z-]+)/g, className: 'text-cyan-400' },
      { pattern: /(\$\w+|\$\{[^}]+\})/g, className: 'text-yellow-400' },
    ],
    java: [
      { pattern: /(\/\/.*$)/gm, className: 'text-gray-500' },
      { pattern: /(\/\*[\s\S]*?\*\/)/g, className: 'text-gray-500' },
      { pattern: /('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g, className: 'text-emerald-400' },
      { pattern: /\b(import|package|public|private|protected|class|interface|extends|implements|new|return|if|else|for|while|try|catch|throw|throws|static|final|void|int|long|double|float|boolean|String)\b/g, className: 'text-purple-400' },
      { pattern: /\b(true|false|null)\b/g, className: 'text-orange-400' },
      { pattern: /\b(\d+\.?\d*[dDfFlL]?)\b/g, className: 'text-orange-400' },
      { pattern: /@(\w+)/g, className: 'text-yellow-400' },
    ],
    ruby: [
      { pattern: /(#.*$)/gm, className: 'text-gray-500' },
      { pattern: /('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g, className: 'text-emerald-400' },
      { pattern: /\b(require|require_relative|def|end|class|module|if|elsif|else|unless|case|when|while|until|for|do|return|yield|begin|rescue|ensure|raise)\b/g, className: 'text-purple-400' },
      { pattern: /\b(true|false|nil)\b/g, className: 'text-orange-400' },
      { pattern: /(:\w+)/g, className: 'text-cyan-400' },
      { pattern: /(@\w+)/g, className: 'text-yellow-400' },
    ],
    rust: [
      { pattern: /(\/\/.*$)/gm, className: 'text-gray-500' },
      { pattern: /(\/\*[\s\S]*?\*\/)/g, className: 'text-gray-500' },
      { pattern: /('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g, className: 'text-emerald-400' },
      { pattern: /\b(use|mod|pub|fn|let|mut|const|static|struct|enum|impl|trait|where|for|loop|while|if|else|match|return|async|await|move|unsafe|extern|crate|self|super|dyn|ref|in)\b/g, className: 'text-purple-400' },
      { pattern: /\b(true|false|None|Some|Ok|Err)\b/g, className: 'text-orange-400' },
      { pattern: /\b(\d+\.?\d*)\b/g, className: 'text-orange-400' },
      { pattern: /(#\[[\w(,\s="']+\])/g, className: 'text-yellow-400' },
    ],
    php: [
      { pattern: /(\/\/.*$|#.*$)/gm, className: 'text-gray-500' },
      { pattern: /(\/\*[\s\S]*?\*\/)/g, className: 'text-gray-500' },
      { pattern: /('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g, className: 'text-emerald-400' },
      { pattern: /\b(use|namespace|class|function|return|if|else|elseif|for|foreach|while|try|catch|throw|new|public|private|protected|static|final|abstract|extends|implements|require|include)\b/g, className: 'text-purple-400' },
      { pattern: /\b(true|false|null)\b/g, className: 'text-orange-400' },
      { pattern: /(\$\w+)/g, className: 'text-yellow-400' },
    ],
    dotnet: [
      { pattern: /(\/\/.*$)/gm, className: 'text-gray-500' },
      { pattern: /(\/\*[\s\S]*?\*\/)/g, className: 'text-gray-500' },
      { pattern: /('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g, className: 'text-emerald-400' },
      { pattern: /\b(using|namespace|class|public|private|protected|internal|static|void|var|new|return|if|else|for|foreach|while|try|catch|throw|async|await|interface|struct|enum|delegate|event|override|virtual|abstract|sealed|partial)\b/g, className: 'text-purple-400' },
      { pattern: /\b(true|false|null)\b/g, className: 'text-orange-400' },
      { pattern: /\b(\d+\.?\d*[dDfFmM]?)\b/g, className: 'text-orange-400' },
      { pattern: /\[(\w+)\]/g, className: 'text-yellow-400' },
    ],
  };

  // Normalize language aliases
  const langMap: Record<string, string> = {
    ts: 'typescript',
    js: 'javascript',
    py: 'python',
    rb: 'ruby',
    rs: 'rust',
    sh: 'bash',
    shell: 'bash',
    csharp: 'dotnet',
    'c#': 'dotnet',
  };

  const normalizedLang = langMap[language.toLowerCase()] || language.toLowerCase();
  const langPatterns = patterns[normalizedLang];

  if (!langPatterns) {
    return escaped;
  }

  return tokenize(escaped, langPatterns);
}

/**
 * One pass over the code, like a lexer: at each point the token that starts first wins, the earlier pattern on a tie.
 * So a `//` inside a string stays part of the string, and a quote inside a comment stays part of the comment.
 */
function tokenize(text: string, patterns: TokenPattern[]): string {
  const scanners = patterns.map(({ pattern, className }) => ({
    regex: new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`),
    className,
    next: undefined as RegExpExecArray | null | undefined,
  }));
  let html = '';
  let position = 0;

  while (position < text.length) {
    let best: { index: number; token: string; className: string } | null = null;
    for (const scanner of scanners) {
      if (scanner.next === undefined || (scanner.next && scanner.next.index < position)) {
        scanner.regex.lastIndex = position;
        scanner.next = nextNonEmptyMatch(scanner.regex, text);
      }
      const match = scanner.next;
      if (match && (!best || match.index < best.index)) best = { index: match.index, token: match[0], className: scanner.className };
    }
    if (!best) break;
    html += `${text.slice(position, best.index)}<span class="${best.className}">${best.token}</span>`;
    position = best.index + best.token.length;
  }

  return html + text.slice(position);
}

function nextNonEmptyMatch(regex: RegExp, text: string): RegExpExecArray | null {
  let match = regex.exec(text);
  while (match && match[0].length === 0) {
    regex.lastIndex = match.index + 1;
    match = regex.exec(text);
  }
  return match;
}

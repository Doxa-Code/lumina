import type { Context } from '../../../../../kernel/infra/drivers/trpc/context.js';
import type { AssistantTool, ProjectTools, ToolResult } from '../../../application/usecases/assistant-ports.js';
import type { ToolCall } from '../../../domain/assistant-prompt.js';

/**
 * The queries of a project as the platform offers them (the MCP module's platform operations, wired in the app
 * router): their tools, and running one in the context of a request.
 */
export interface ProjectOperations {
  projectQueries(): Array<{ name: string; description: string; inputSchema: Record<string, unknown> }>;
  runInProject(name: string, args: Record<string, unknown>, context: Context): Promise<{ content: Array<{ text: string }>; isError?: boolean }>;
}

/**
 * Project queries the assistant never runs: its own; those that show a secret (the help desk signing secret, the
 * webhook URLs and addresses of the alert channels); and the session recording, too big to read.
 */
const WITHHELD = /^(assistant_|helpdesk_integration$|alerts_listChannels$|browser_recording$)/;

const failure = (error: string, message: string): ToolResult => ({ ok: false, content: JSON.stringify({ error, message }) });

/** The arguments the model wrote, as the object a procedure takes; empty arguments are none. */
function argumentsOf(call: ToolCall): Record<string, unknown> | null {
  if (!call.arguments.trim()) return {};
  try {
    const parsed: unknown = JSON.parse(call.arguments);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * The project queries of the platform (the same operations the MCP server offers), run in the request of the
 * member who asked: as them and in their project, so the assistant sees only what they can see on their screens.
 */
export class PlatformProjectTools implements ProjectTools {
  readonly catalog: readonly AssistantTool[];

  constructor(
    private readonly operations: ProjectOperations,
    private readonly context: Context,
  ) {
    this.catalog = operations
      .projectQueries()
      .filter((tool) => !WITHHELD.test(tool.name))
      .map((tool) => ({ name: tool.name, description: tool.description, parameters: tool.inputSchema }));
  }

  async run(call: ToolCall): Promise<ToolResult> {
    if (!this.catalog.some((tool) => tool.name === call.name)) return failure('UNKNOWN_TOOL', `There is no tool named ${call.name}.`);
    const args = argumentsOf(call);
    if (!args) return failure('ARGUMENTS_INVALID', 'The arguments must be a JSON object.');
    const answer = await this.operations.runInProject(call.name, args, this.context);
    return { ok: !answer.isError, content: answer.content.map((part) => part.text).join('\n') };
  }
}

/** What the assistant wrote, in Markdown. */
export interface AssistantAnswer {
  text: string;
}

/** The answer of the project assistant, and the tools it consulted to write it. */
export interface ProjectAssistantAnswer {
  text: string;
  consulted: string[];
}

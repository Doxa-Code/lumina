import type { SourceMapOutput } from '../dto/browser-dto.js';
import type { SourceMapRepository } from './browser-ports.js';

const LIMIT = 100;

export class ListSourceMaps {
  constructor(private readonly sourceMaps: SourceMapRepository) {}

  async execute(input: { projectId: string }): Promise<SourceMapOutput[]> {
    return (await this.sourceMaps.list(input.projectId, LIMIT)).map((upload) => upload.snapshot());
  }
}

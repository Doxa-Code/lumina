import { describe, expect, it } from 'vitest';
import { procedureAccess, projectProcedure, protectedProcedure, publicProcedure } from './trpc.js';

describe('procedureAccess', () => {
  it('tells what a procedure needs from its caller', () => {
    expect(procedureAccess(publicProcedure.query(() => 1))).toBe('public');
    expect(procedureAccess(protectedProcedure.query(() => 1))).toBe('user');
    expect(procedureAccess(projectProcedure.mutation(() => 1))).toBe('project');
  });
});

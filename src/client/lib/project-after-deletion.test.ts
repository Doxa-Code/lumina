import { describe, expect, it } from 'vitest';
import { projectAfterDeletion } from './project-after-deletion';

const dilion = { id: 'dilion' };
const olivia = { id: 'olivia' };
const cadencia = { id: 'cadencia' };

describe('projectAfterDeletion', () => {
  it('selects the project that comes after the deleted one in the list', () => {
    expect(projectAfterDeletion([dilion, olivia, cadencia], 'dilion')).toBe(olivia);
    expect(projectAfterDeletion([dilion, olivia, cadencia], 'olivia')).toBe(cadencia);
  });

  it('selects the one before when the deleted project was the last of the list', () => {
    expect(projectAfterDeletion([dilion, olivia, cadencia], 'cadencia')).toBe(olivia);
  });

  it('selects the first project when the deleted one is not in the list', () => {
    expect(projectAfterDeletion([dilion, olivia], 'unknown')).toBe(dilion);
  });

  it('selects nothing when the deleted project was the only one', () => {
    expect(projectAfterDeletion([dilion], 'dilion')).toBeNull();
    expect(projectAfterDeletion([], 'dilion')).toBeNull();
  });
});

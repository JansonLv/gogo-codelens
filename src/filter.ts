import type { Location } from 'vscode';

export type Targets = {
  all: Location[];
  nonTest: Location[];
  testCount: number;
};

// Only the destination filename matters. Keep every position, including
// multiple references in the same file, in the language server's order.
export function splitLocations(all: Location[]): Targets {
  const nonTest = all.filter((loc) => !loc.uri.path.endsWith('_test.go'));
  const testCount = all.length - nonTest.length;
  return { all, nonTest: testCount ? nonTest : all, testCount };
}

export function visibleTargets(targets: Targets, hidden: boolean): Location[] {
  return hidden ? targets.nonTest : targets.all;
}

import * as vscode from 'vscode';

import { Targets, splitLocations, visibleTargets } from '../filter';
import { Renderable } from '../renderer/Renderable';

export type RelationKind = 'implementation' | 'reference';
export type Source = {
  uri: vscode.Uri;
  position: vscode.Position;
  version: number;
};

export type ResultSet = {
  origin: Source;
  kind: RelationKind;
  targets: Targets;
};

// Cache the original targets, not the current visibility preference.
export class RelationLens extends vscode.CodeLens {
  readonly targets: Targets;

  constructor(
    range: vscode.Range,
    public readonly kind: RelationKind,
    locations: vscode.Location[],
    private readonly label: (count: number) => string,
  ) {
    super(range);
    this.targets = splitLocations(locations);
  }

  render(origin: Source, hidden: boolean): vscode.CodeLens | undefined {
    const locations = visibleTargets(this.targets, hidden);
    // Don't label hidden implementations as missing. The switch stays available.
    if (!locations.length && this.targets.testCount) {
      return undefined;
    }
    const title = this.label(locations.length);
    if (!title) {
      return undefined;
    }
    if (!locations.length) {
      return new vscode.CodeLens(this.range, { title, command: '' });
    }
    const set: ResultSet = { origin, kind: this.kind, targets: this.targets };
    return new vscode.CodeLens(this.range, {
      title,
      command: 'goFocusLens.open',
      arguments: [origin.uri, origin.position, locations, set],
    });
  }
}

export class CodeLensMaker {
  constructor(
    private readonly singularTitleTemplate: Renderable,
    private readonly pluralTitleTemplate: Renderable,
    private readonly emptyTitleText: string,
    private readonly shouldShow: boolean,
  ) {}

  getShouldShow(): boolean {
    return this.shouldShow;
  }
  isEmptyTitleTextConfigure(): boolean {
    return this.emptyTitleText.length > 0;
  }

  build(
    _uri: vscode.Uri,
    range: vscode.Range,
    locations: vscode.Location[],
    kind: RelationKind = 'reference',
  ): RelationLens {
    return new RelationLens(range, kind, locations, (count) => {
      if (count === 0) {
        return this.emptyTitleText;
      }
      return (count === 1 ? this.singularTitleTemplate : this.pluralTitleTemplate).render({ count });
    });
  }
}

// An interface may have both implementation and reference counts. Emit a
// single control after them, even when all of one kind are hidden.
export function renderRows(doc: vscode.TextDocument, lenses: vscode.CodeLens[], hidden: boolean): vscode.CodeLens[] {
  const rows = new Map<number, RelationLens[]>();
  for (const lens of lenses) {
    if (!(lens instanceof RelationLens)) {
      continue;
    }
    const line = lens.range.start.line;
    const row = rows.get(line) ?? [];
    row.push(lens);
    rows.set(line, row);
  }
  const output: vscode.CodeLens[] = [];
  for (const row of rows.values()) {
    const controlOrigin: Source = { uri: doc.uri, version: doc.version, position: row[0].range.start };
    let references = 0;
    let implementations = 0;
    for (const item of row) {
      const lens = item.render({ ...controlOrigin, position: item.range.start }, hidden);
      if (lens) {
        output.push(lens);
      }
      if (item.kind === 'reference') {
        references += item.targets.testCount;
      } else {
        implementations += item.targets.testCount;
      }
    }
    if (implementations || references) {
      output.push(
        new vscode.CodeLens(row[0].range, {
          title: hidden ? vscode.l10n.t('Show tests') : vscode.l10n.t('Hide tests'),
          tooltip: vscode.l10n.t(
            'In *_test.go files this line has {0} implementation or interface locations and {1} references. This switch applies to all Go files in this profile.',
            implementations,
            references,
          ),
          command: 'goFocusLens.toggleTests',
          arguments: [controlOrigin],
        }),
      );
    }
  }
  return output;
}

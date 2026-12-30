import * as vscode from 'vscode';

import type { CodeLensResultCache } from '@/src/codelens/provider/cache/CodeLensResultCache';
import type { SymbolHandlerRegistry } from '@/src/symbol/SymbolHandlerRegistry';
import type { VsCodeWrapper } from '@/src/vscode/VsCodeWrapper';

import { hideTests } from '../../navigation';
import { renderRows } from '../CodeLensMaker';

type Scan = {
  version: number;
  revision: number;
  callers: vscode.CancellationToken[];
  result: Promise<vscode.CodeLens[]>;
};

export class RelationCodeLensProvider implements vscode.CodeLensProvider {
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChangeCodeLenses = this.changed.event;
  private readonly pending = new WeakMap<vscode.TextDocument, Scan>();
  private revision = 0;
  private disposed = false;
  private readonly edits = vscode.workspace.onDidChangeTextDocument(({ document, contentChanges }) => {
    if (document.languageId === 'go' && contentChanges.length) {
      // An edit can affect other files. Let their existing callers finish,
      // but only reuse results from scans started after the last Go edit.
      this.revision++;
      this.cache.clear();
    }
  });

  constructor(
    private readonly vsCodeWrapper: VsCodeWrapper,
    private readonly createHandlers: (queries: VsCodeWrapper) => SymbolHandlerRegistry,
    private readonly cache: CodeLensResultCache,
  ) {}

  refresh(): void {
    this.changed.fire();
  }

  dispose(): void {
    this.disposed = true;
    this.edits.dispose();
    this.cache.clear();
    this.changed.dispose();
  }

  async provideCodeLenses(document: vscode.TextDocument, token: vscode.CancellationToken): Promise<vscode.CodeLens[]> {
    if (token.isCancellationRequested || document.isClosed || this.disposed) {
      return [];
    }
    const cached = this.cache.get(document);
    if (cached !== undefined) {
      return renderRows(document, cached, hideTests());
    }

    // Only share raw locations. Each caller gets fresh commands and the
    // visibility preference at the time its results are displayed.
    const { version } = document;
    let scan = this.pending.get(document);
    if (
      scan?.version === version &&
      scan.revision === this.revision &&
      scan.callers.some((c) => !c.isCancellationRequested)
    ) {
      scan.callers.push(token);
    } else {
      scan = this.startScan(document, token);
    }
    const lenses = await scan.result;
    if (token.isCancellationRequested || this.disposed || document.isClosed || version !== document.version) {
      return [];
    }
    return renderRows(document, lenses, hideTests());
  }

  private startScan(document: vscode.TextDocument, token: vscode.CancellationToken): Scan {
    const { version } = document;
    const revision = this.revision;
    const callers = [token];
    const active = () =>
      !this.disposed &&
      !document.isClosed &&
      document.version === version &&
      this.pending.get(document) === scan &&
      callers.some((c) => !c.isCancellationRequested);

    const result = this.collect(document, active, revision).finally(() => {
      if (this.pending.get(document) === scan) {
        this.pending.delete(document);
      }
    });
    const scan: Scan = { version, revision, callers, result };
    this.pending.set(document, scan);
    return scan;
  }

  private async collect(
    document: vscode.TextDocument,
    active: () => boolean,
    revision: number,
  ): Promise<vscode.CodeLens[]> {
    const symbols = await this.vsCodeWrapper.executeDocumentSymbolProvider(document.uri);
    if (!active() || !symbols.length) {
      return [];
    }

    const handlers = this.createHandlers(this.vsCodeWrapper.forScan(active));
    const jobs: Promise<vscode.CodeLens[]>[] = [];
    for (const symbol of symbols) {
      const handler = handlers.getSymbolHandlerBySymbolKind(symbol.kind);
      if (handler) {
        jobs.push(handler.generateCodeLensFromSymbol(document, symbol));
      }
    }

    const results = await Promise.all(jobs);
    if (!active()) {
      return [];
    }
    const lenses = results.flat();
    if (revision === this.revision) {
      this.cache.set(document, lenses);
    }
    return lenses;
  }
}

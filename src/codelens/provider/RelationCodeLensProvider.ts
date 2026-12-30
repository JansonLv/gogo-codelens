import * as vscode from 'vscode';

import { CodeLensResultCache } from '@/src/codelens/provider/cache/CodeLensResultCache';
import { SymbolHandlerRegistry } from '@/src/symbol/SymbolHandlerRegistry';
import { VsCodeWrapper } from '@/src/vscode/VsCodeWrapper';

import { hideTests } from '../../navigation';
import { renderRows } from '../CodeLensMaker';

export class RelationCodeLensProvider implements vscode.CodeLensProvider {
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChangeCodeLenses = this.changed.event;
  refresh(): void {
    this.changed.fire();
  }
  dispose(): void {
    this.changed.dispose();
  }

  private readonly vsCodeWrapper: VsCodeWrapper;
  private readonly symbolHandlerRegistry: SymbolHandlerRegistry;

  private readonly codeLensResultCache: CodeLensResultCache;

  public constructor(
    vscodeWrapper: VsCodeWrapper,
    symbolHandlerRegistry: SymbolHandlerRegistry,
    codeLensResultCache: CodeLensResultCache,
  ) {
    this.vsCodeWrapper = vscodeWrapper;
    this.symbolHandlerRegistry = symbolHandlerRegistry;
    this.codeLensResultCache = codeLensResultCache;
  }

  public async provideCodeLenses(
    document: vscode.TextDocument,
    token: vscode.CancellationToken,
  ): Promise<vscode.CodeLens[]> {
    if (token.isCancellationRequested) {
      return [];
    }

    const cacheCodeLens = this.codeLensResultCache.get(document);
    if (cacheCodeLens !== undefined) {
      return renderRows(document, cacheCodeLens, hideTests());
    }

    const version = document.version;
    const symbols = await this.vsCodeWrapper.executeDocumentSymbolProvider(document.uri);
    if (token.isCancellationRequested || symbols.length === 0) {
      return [];
    }

    const futureCodeLenses: Promise<vscode.CodeLens[]>[] = [];

    for (const symbol of symbols) {
      const symbolHandler = this.symbolHandlerRegistry.getSymbolHandlerBySymbolKind(symbol.kind);
      if (symbolHandler) {
        futureCodeLenses.push(symbolHandler.generateCodeLensFromSymbol(document, symbol));
      }
    }

    if (futureCodeLenses.length === 0) {
      return [];
    }

    const codeLens = await Promise.all(futureCodeLenses);
    if (token.isCancellationRequested) {
      return [];
    }

    const flattedCodeLens = codeLens.flat();

    if (document.version !== version) {
      return [];
    }
    if (flattedCodeLens.length) {
      this.codeLensResultCache.set(document, flattedCodeLens);
    }

    return renderRows(document, flattedCodeLens, hideTests());
  }
}

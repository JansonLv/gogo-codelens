import * as vscode from 'vscode';

type Symbols = (vscode.SymbolInformation & vscode.DocumentSymbol)[];

// VS Code's provider commands do not accept a cancellation token. Share the
// limit across files and check whether a queued call is still wanted at dispatch.
const maxQueries = 16;

class QueryQueue {
  private running = 0;
  private readonly waiting: (() => void)[] = [];

  async run(active: () => boolean, query: () => Thenable<vscode.Location[]>): Promise<vscode.Location[]> {
    if (!active()) {
      return [];
    }
    if (this.running < maxQueries) {
      this.running++;
    } else {
      await new Promise<void>((resume) => this.waiting.push(resume));
    }
    try {
      return active() ? ((await query()) ?? []) : [];
    } finally {
      // Pass the existing slot directly to the oldest waiter.
      const next = this.waiting.shift();
      if (next) {
        next();
      } else {
        this.running--;
      }
    }
  }
}

export class VsCodeWrapper {
  constructor(
    private readonly queue = new QueryQueue(),
    private readonly active: () => boolean = () => true,
  ) {}

  forScan(active: () => boolean): VsCodeWrapper {
    return new VsCodeWrapper(this.queue, active);
  }

  public async executeDocumentSymbolProvider(uri: vscode.Uri): Promise<Symbols> {
    return (await vscode.commands.executeCommand<Symbols>('vscode.executeDocumentSymbolProvider', uri)) ?? [];
  }

  public executeImplementationProvider(uri: vscode.Uri, line: number, character: number): Promise<vscode.Location[]> {
    return this.queue.run(this.active, () =>
      vscode.commands.executeCommand<vscode.Location[]>(
        'vscode.executeImplementationProvider',
        uri,
        new vscode.Position(line, character),
      ),
    );
  }

  public executeReferenceProvider(uri: vscode.Uri, line: number, character: number): Promise<vscode.Location[]> {
    return this.queue.run(this.active, () =>
      vscode.commands.executeCommand<vscode.Location[]>(
        'vscode.executeReferenceProvider',
        uri,
        new vscode.Position(line, character),
      ),
    );
  }
}

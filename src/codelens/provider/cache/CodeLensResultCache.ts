import * as vscode from 'vscode';

export interface CodeLensResultCache {
  clear(): void;
  get(document: vscode.TextDocument): vscode.CodeLens[] | undefined;
  set(document: vscode.TextDocument, codeLenses: vscode.CodeLens[]): void;
}

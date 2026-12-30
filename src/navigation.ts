import * as vscode from 'vscode';

import type { ResultSet, Source } from './codelens/CodeLensMaker';
import { visibleTargets } from './filter';

const key = 'goFocusLens.hideTestFiles';

export function hideTests(): boolean {
  return vscode.workspace.getConfiguration().get<boolean>(key, true);
}

function sameLine(a: Source, b: Source): boolean {
  return a.uri.toString() === b.uri.toString() && a.version === b.version && a.position.line === b.position.line;
}

export function registerNavigation(context: vscode.ExtensionContext, refreshLenses: () => void): void {
  // Only a result list opened from our own lens can be refreshed. Never take
  // over native Go navigation or switch a references list to implementations.
  let lastPeek: ResultSet | undefined;
  let pending: Promise<void> = Promise.resolve();
  const open = async (set: ResultSet, reopen = false) => {
    const { uri, position } = set.origin;
    const results = visibleTargets(set.targets, hideTests());
    // A filter click alone must never navigate, even if only one entry remains.
    if (!results.length || (reopen && results.length === 1)) {
      lastPeek = undefined;
      return;
    }
    // Both counts share the same anchor. Without closing the first list,
    // VS Code interprets a click on the other count as a second click to dismiss.
    if (!reopen && lastPeek && lastPeek.kind !== set.kind && sameLine(lastPeek.origin, set.origin)) {
      await vscode.commands.executeCommand('closeReferenceSearch');
    }
    lastPeek = results.length > 1 ? set : undefined;
    // Use the normal navigation picker. Explicit peekLocations keeps the
    // widget attached to the destination after Enter or a tree double-click.
    await vscode.commands.executeCommand('editor.action.goToLocations', uri, position, results, 'peek');
  };

  const toggle = async (origin?: Source) => {
    const current = lastPeek;
    const refresh = current && origin?.uri && sameLine(origin, current.origin);
    // Machine scope + explicit global target: never create .vscode/settings.json.
    await vscode.workspace.getConfiguration().update(key, !hideTests(), vscode.ConfigurationTarget.Global);
    if (current && lastPeek === current && refresh) {
      // VS Code treats a second Peek at the same position as a request to close it.
      await vscode.commands.executeCommand('closeReferenceSearch');
      await open(current, true);
      // The results tree taking focus can cancel VS Code's pending CodeLens
      // refresh from the settings change. Notify again after reopening Peek.
      if (lastPeek === current) {
        refreshLenses();
      }
    } else {
      lastPeek = undefined;
    }
  };

  context.subscriptions.push(
    vscode.commands.registerCommand(
      'goFocusLens.open',
      (_uri, _position, _visible, set?: ResultSet) => set && open(set),
    ),
    vscode.commands.registerCommand('goFocusLens.toggleTests', (origin?: Source) => {
      pending = pending
        .then(() => toggle(origin))
        .catch((error) => {
          void vscode.window.showErrorMessage(vscode.l10n.t('Could not toggle Go test files. {0}', String(error)));
        });
      return pending;
    }),
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      // Moving focus to the Peek tree may temporarily leave no active editor.
      if (editor && editor.document.uri.toString() !== lastPeek?.origin.uri.toString()) {
        lastPeek = undefined;
      }
    }),
    vscode.window.onDidChangeTextEditorSelection((event) => {
      // The embedded preview fires selection changes too, including when
      // it displays a second position in the very same file.
      if (
        lastPeek &&
        event.textEditor === vscode.window.activeTextEditor &&
        event.textEditor.document.uri.toString() === lastPeek.origin.uri.toString() &&
        event.selections[0]?.active.line !== lastPeek.origin.position.line
      ) {
        lastPeek = undefined;
      }
    }),
    vscode.workspace.onDidChangeTextDocument((e) => {
      if (e.document.languageId === 'go' && e.contentChanges.length) {
        lastPeek = undefined;
      }
    }),
  );
}

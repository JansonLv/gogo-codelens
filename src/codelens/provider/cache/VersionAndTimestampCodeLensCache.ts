import type { CodeLens, TextDocument } from 'vscode';

import type { CodeLensResultCache } from '@/src/codelens/provider/cache/CodeLensResultCache';

type Entry = { version: number; lenses: CodeLens[]; expires: number };

// Successful queries may be empty while gopls warms up. Only reuse those
// results briefly so a retry can pick up the newly indexed locations.
const emptyResultMs = 1500;

export class VersionAndTimestampCodeLensCache implements CodeLensResultCache {
  // A reopened path can have the same version as its previous document.
  // Weak keys also release locations when VS Code releases a closed file.
  private entries = new WeakMap<TextDocument, Entry>();

  get(document: TextDocument): CodeLens[] | undefined {
    const entry = this.entries.get(document);
    if (entry?.version === document.version && performance.now() < entry.expires) {
      return entry.lenses;
    }
  }

  set(document: TextDocument, lenses: CodeLens[]): void {
    this.entries.set(document, {
      version: document.version,
      lenses,
      expires: lenses.length ? Infinity : performance.now() + emptyResultMs,
    });
  }

  clear(): void {
    this.entries = new WeakMap();
  }
}

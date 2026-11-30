import { useEffect } from 'react';

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · CodeMind AI` : 'CodeMind AI — AI-Powered Codebase Intelligence';
  }, [title]);
}

import React from 'react';
import { AlertTriangle, ExternalLink, KeyRound } from 'lucide-react';

export const PAT_DOCS_URL =
  'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens';

const STEPS = [
  'Open GitHub: https://github.com',
  'Log in to your GitHub account.',
  'Click your profile picture.',
  'Open Settings.',
  'Scroll down and select Developer settings.',
  'Select Personal access tokens.',
  'Select Tokens (classic).',
  'Click Generate new token.',
  'Select Generate new token (classic).',
  'Enter a descriptive token name, such as CodeMind AI.',
  'Set an appropriate expiration date.',
  'Select the minimum permissions required for your intended repository access.',
  'For private repository read access, select the appropriate repo permission.',
  'Generate the token.',
  'Copy the token immediately.',
  'Paste it into the CodeMind AI GitHub connection form.',
  'Click Connect GitHub.'
];

export default function GitHubPatGuide({ open = false }) {
  return (
    <details className="pat-instructions" open={open}>
      <summary>
        <KeyRound size={14} />
        How to get a token?
      </summary>
      <div className="pat-guide-body">
        <h4>How to Generate a GitHub Personal Access Token</h4>
        <ol className="pat-steps">
          {STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <div className="pat-warning">
          <AlertTriangle size={14} />
          <span>
            GitHub only displays the complete token once. Store it securely. Never share your token with anyone.
          </span>
        </div>
        <p className="pat-docs">
          Official GitHub documentation:{' '}
          <a href={PAT_DOCS_URL} target="_blank" rel="noreferrer noopener">
            Managing your personal access tokens <ExternalLink size={11} style={{ display: 'inline' }} />
          </a>
        </p>
      </div>
    </details>
  );
}

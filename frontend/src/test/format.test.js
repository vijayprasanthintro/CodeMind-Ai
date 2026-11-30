import { describe, expect, it } from 'vitest';
import {
  formatBytes,
  formatDate,
  formatNumber,
  getErrorCode,
  getErrorMessage,
  initials,
  percent,
  pluralize,
  shortPath,
  truncate
} from '../utils/format';

describe('formatNumber', () => {
  it('formats small numbers with separators', () => {
    expect(formatNumber(1234)).toBe('1,234');
  });

  it('compacts large numbers', () => {
    expect(formatNumber(25000)).toMatch(/25K/i);
  });

  it('falls back to zero for invalid input', () => {
    expect(formatNumber('not-a-number')).toBe('0');
  });
});

describe('formatBytes', () => {
  it('handles zero', () => {
    expect(formatBytes(0)).toBe('0 B');
  });

  it('formats kilobytes and megabytes', () => {
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});

describe('dates', () => {
  it('returns a dash for empty or invalid values', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate('nope')).toBe('—');
  });

  it('formats a valid date', () => {
    expect(formatDate('2024-05-06T00:00:00.000Z')).toMatch(/2024/);
  });
});

describe('truncate and initials', () => {
  it('leaves short strings untouched', () => {
    expect(truncate('short', 20)).toBe('short');
  });

  it('adds an ellipsis when truncating', () => {
    expect(truncate('abcdefghij', 5)).toBe('abcd…');
  });

  it('builds initials from up to two words', () => {
    expect(initials('Ada Lovelace')).toBe('AL');
    expect(initials('grace')).toBe('G');
    expect(initials('')).toBe('U');
  });
});

describe('pluralize', () => {
  it('uses singular for one and plural otherwise', () => {
    expect(pluralize(1, 'file')).toBe('1 file');
    expect(pluralize(3, 'file')).toBe('3 files');
  });
});

describe('shortPath', () => {
  it('keeps short paths intact', () => {
    expect(shortPath('src/app.js')).toBe('src/app.js');
  });

  it('shortens deep paths', () => {
    expect(shortPath('src/services/deep/nested/file.js', 2)).toBe('…/nested/file.js');
  });
});

describe('percent', () => {
  it('computes a bounded percentage', () => {
    expect(percent(1, 4)).toBe(25);
    expect(percent(9, 4)).toBe(100);
    expect(percent(1, 0)).toBe(0);
  });
});

describe('error helpers', () => {
  it('prefers validation details', () => {
    const error = {
      response: {
        data: {
          error: {
            code: 'VALIDATION_ERROR',
            details: [{ message: 'Email is invalid' }, { message: 'Password is too short' }]
          }
        }
      }
    };
    expect(getErrorMessage(error)).toBe('Email is invalid · Password is too short');
    expect(getErrorCode(error)).toBe('VALIDATION_ERROR');
  });

  it('uses the API error message', () => {
    const error = { response: { data: { error: { message: 'Repository not found' } } } };
    expect(getErrorMessage(error)).toBe('Repository not found');
  });

  it('explains network failures', () => {
    expect(getErrorMessage({ message: 'Network Error' })).toMatch(/Cannot reach the API/);
  });

  it('falls back to the provided default', () => {
    expect(getErrorMessage({}, 'Fallback')).toBe('Fallback');
  });
});

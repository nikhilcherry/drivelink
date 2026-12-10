import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { safeHttpUrl } from '../src/lib/safeHttpUrl';
import { Field } from '../src/app/desk/DeskClient';

describe('safeHttpUrl', () => {
  it('accepts valid http and https URLs', () => {
    expect(safeHttpUrl('https://github.com/alice')).toBe('https://github.com/alice');
    expect(safeHttpUrl('http://example.com/work?tab=1#top')).toBe('http://example.com/work?tab=1#top');
    expect(safeHttpUrl('HTTPS://LINKEDIN.COM/in/alice')).toBe('https://linkedin.com/in/alice');
  });

  it.each([
    ['data:text/plain,canary-scheme-marker', 'data: URI'],
    ['custom-proto://canary-handler', 'custom protocol handler'],
    ['javascript:void(0)', 'javascript: URI'],
    ['vbscript:msgbox(1)', 'vbscript: URI'],
    ['file:///etc/passwd', 'file: URI'],
    ['//evil.example/path', 'protocol-relative URL'],
    ['github.com/alice', 'bare domain without scheme'],
    ['', 'empty string'],
    ['   ', 'whitespace only'],
    ['not a url at all', 'malformed string'],
  ])('rejects %s (%s)', (raw) => {
    expect(safeHttpUrl(raw)).toBeNull();
  });
});

describe('DeskClient Field URL rendering', () => {
  it('renders a clickable external anchor for valid https URLs', () => {
    const html = renderToStaticMarkup(
      createElement(Field, { k: 'GitHub', url: 'https://github.com/alice' }),
    );
    expect(html).toContain('<a href="https://github.com/alice" target="_blank" rel="noopener noreferrer">github.com/alice</a>');
  });

  it('renders Not given when url is null or empty', () => {
    const htmlNull = renderToStaticMarkup(createElement(Field, { k: 'Portfolio', url: null }));
    const htmlEmpty = renderToStaticMarkup(createElement(Field, { k: 'Portfolio', url: '' }));
    expect(htmlNull).toContain('Not given');
    expect(htmlNull).not.toContain('<a ');
    expect(htmlEmpty).toContain('Not given');
    expect(htmlEmpty).not.toContain('<a ');
  });

  it.each([
    ['GitHub', 'data:text/plain,canary-scheme-marker'],
    ['LinkedIn', 'custom-proto://canary-handler'],
    ['Portfolio', 'javascript:void(0)'],
    ['Portfolio', 'bare-domain.example/me'],
  ])('renders plain text without an anchor for unsafe %s value %s', (label, rawUrl) => {
    const html = renderToStaticMarkup(createElement(Field, { k: label, url: rawUrl }));
    expect(html).not.toContain('<a ');
    expect(html).not.toContain('href=');
    expect(html).toContain(rawUrl);
  });
});

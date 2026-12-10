import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LiveMessage } from '../src/components/ui/LiveMessage';
import { ApplicationForm } from '../src/components/hiring/ApplicationForm';
import { DeskClient } from '../src/app/desk/DeskClient';
import { V2ISimulatorWidget } from '../src/app/pages/PageEcosystem';

/** Collect all `id="..."` values present in an HTML string. */
function collectIds(html: string): Set<string> {
  const ids = new Set<string>();
  for (const match of html.matchAll(/\bid="([^"]+)"/g)) {
    ids.add(match[1]);
  }
  return ids;
}

describe('LiveMessage primitive', () => {
  it('renders a polite status live region with aria-atomic="true" by default', () => {
    const html = renderToStaticMarkup(
      React.createElement(LiveMessage, { className: 'dlk-saved' }, 'Saved'),
    );
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('aria-atomic="true"');
    expect(html).toContain('class="dlk-saved"');
    expect(html).toContain('Saved');
  });

  it('renders an assertive alert live region when variant="alert"', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        LiveMessage,
        { variant: 'alert', as: 'p', id: 'resume-error', className: 'dlw-field-error' },
        'Invalid file type.',
      ),
    );
    expect(html).toMatch(/^<p\b/);
    expect(html).toContain('id="resume-error"');
    expect(html).toContain('role="alert"');
    expect(html).toContain('aria-live="assertive"');
    expect(html).toContain('aria-atomic="true"');
    expect(html).toContain('Invalid file type.');
  });

  it('applies .dlw-sr-only when visuallyHidden is true', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        LiveMessage,
        { variant: 'status', visuallyHidden: true },
        'Lyra is replying…',
      ),
    );
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('class="dlw-sr-only"');
    expect(html).toContain('Lyra is replying…');
  });

  it('stays persistently mounted with .dlw-sr-only and no inline style when empty', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        LiveMessage,
        {
          variant: 'alert',
          as: 'span',
          id: 'resume-error',
          className: 'dlw-field-error',
          style: { marginTop: 8, display: 'block' },
        },
        '',
      ),
    );
    expect(html).toBe(
      '<span id="resume-error" role="alert" aria-live="assertive" aria-atomic="true" class="dlw-sr-only"></span>',
    );
  });

  it('wraps repeated announcements in an inner span when announcementKey is set', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        LiveMessage,
        { variant: 'alert', announcementKey: 2, className: 'dlk-error' },
        'Invalid password',
      ),
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain('<span>Invalid password</span>');
  });
});

describe('ApplicationForm live regions and aria-describedby', () => {
  it('mounts a persistent #resume-error alert region and resolves all aria-describedby IDs', () => {
    const html = renderToStaticMarkup(React.createElement(ApplicationForm));
    const ids = collectIds(html);

    // Every aria-describedby target on the form must exist in the DOM.
    for (const match of html.matchAll(/aria-describedby="([^"]+)"/g)) {
      for (const refId of match[1].split(/\s+/).filter(Boolean)) {
        expect(ids.has(refId)).toBe(true);
      }
    }

    // Persistent resume error alert container is mounted even when there is no error yet.
    expect(html).toContain('id="resume-error" role="alert" aria-live="assertive" aria-atomic="true"');
    // Persistent polite status regions are mounted for file selection and form submission.
    expect(html).toContain('role="status" aria-live="polite" aria-atomic="true"');
  });
});

describe('DeskClient initial loading live region', () => {
  it('announces initial loading state via a polite role="status" live region', () => {
    const html = renderToStaticMarkup(React.createElement(DeskClient));
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('aria-atomic="true"');
    expect(html).toContain('Loading…');
  });
});

describe('V2ISimulatorWidget live region and toggle semantics', () => {
  it('renders a persistent empty polite live region and aria-pressed="false" on initial mount', () => {
    const html = renderToStaticMarkup(React.createElement(V2ISimulatorWidget));
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain(
      '<div role="status" aria-live="polite" aria-atomic="true" class="dlw-sr-only"></div>',
    );
  });
});

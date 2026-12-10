import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Tab, TabList, TabPanel, Tabs } from '../src/components/ui/Tabs';
import { getNextTabIndex } from '../src/components/ui/tabsKeyboard';
import { ToggleButton, ToggleGroup } from '../src/components/ui/ToggleButton';

describe('getNextTabIndex keyboard navigation', () => {
  it('moves forward with ArrowRight and wraps from last to first', () => {
    expect(getNextTabIndex('ArrowRight', 0, 3)).toBe(1);
    expect(getNextTabIndex('ArrowRight', 1, 3)).toBe(2);
    expect(getNextTabIndex('ArrowRight', 2, 3)).toBe(0);
  });

  it('moves backward with ArrowLeft and wraps from first to last', () => {
    expect(getNextTabIndex('ArrowLeft', 2, 3)).toBe(1);
    expect(getNextTabIndex('ArrowLeft', 1, 3)).toBe(0);
    expect(getNextTabIndex('ArrowLeft', 0, 3)).toBe(2);
  });

  it('jumps to first and last tabs with Home and End', () => {
    expect(getNextTabIndex('Home', 2, 4)).toBe(0);
    expect(getNextTabIndex('Home', 0, 4)).toBe(0);
    expect(getNextTabIndex('End', 0, 4)).toBe(3);
    expect(getNextTabIndex('End', 3, 4)).toBe(3);
  });

  it('ignores non-navigation keys and empty tablists', () => {
    expect(getNextTabIndex('Enter', 0, 3)).toBeNull();
    expect(getNextTabIndex('Tab', 1, 3)).toBeNull();
    expect(getNextTabIndex('ArrowDown', 1, 3)).toBeNull();
    expect(getNextTabIndex('ArrowRight', 0, 0)).toBeNull();
  });

  it('handles out-of-range current index safely', () => {
    expect(getNextTabIndex('ArrowRight', -1, 3)).toBe(1);
    expect(getNextTabIndex('ArrowLeft', -1, 3)).toBe(2);
    expect(getNextTabIndex('ArrowRight', 0, 1)).toBe(0);
  });
});

describe('Tabs ARIA primitive', () => {
  const renderMultiPanel = (active: string) =>
    renderToStaticMarkup(
      createElement(
        Tabs,
        { value: active, onValueChange: () => {}, idPrefix: 'demo' },
        createElement(
          TabList,
          { className: 'custom-tablist', 'aria-label': 'Demo tabs' },
          createElement(Tab, { value: 'one', className: active === 'one' ? 'is-active' : '' }, 'One'),
          createElement(Tab, { value: 'two', className: active === 'two' ? 'is-active' : '' }, 'Two'),
        ),
        createElement(TabPanel, { value: 'one' }, 'Panel One'),
        createElement(TabPanel, { value: 'two' }, 'Panel Two'),
      ),
    );

  it('wires tablist, tabs, panels, roving tabIndex, and ARIA relationships', () => {
    const html = renderMultiPanel('one');

    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-label="Demo tabs"');
    expect(html).toContain('class="custom-tablist"');

    // Active tab: aria-selected=true, tabindex=0, aria-controls linked to its panel
    expect(html).toContain(
      '<button type="button" role="tab" id="demo-tab-one" aria-selected="true" aria-controls="demo-panel-one" tabindex="0" data-tab-value="one" class="is-active">One</button>',
    );
    // Inactive tab: aria-selected=false, tabindex=-1
    expect(html).toContain(
      '<button type="button" role="tab" id="demo-tab-two" aria-selected="false" aria-controls="demo-panel-two" tabindex="-1" data-tab-value="two" class="">Two</button>',
    );

    // Active panel visible, inactive panel hidden
    expect(html).toContain(
      '<div role="tabpanel" id="demo-panel-one" aria-labelledby="demo-tab-one">Panel One</div>',
    );
    expect(html).toContain(
      '<div role="tabpanel" id="demo-panel-two" aria-labelledby="demo-tab-two" hidden="">Panel Two</div>',
    );
  });

  it('updates roving tabIndex, aria-selected, and panel visibility when active value changes', () => {
    const html = renderMultiPanel('two');

    expect(html).toContain('id="demo-tab-one" aria-selected="false" aria-controls="demo-panel-one" tabindex="-1"');
    expect(html).toContain('id="demo-tab-two" aria-selected="true" aria-controls="demo-panel-two" tabindex="0"');
    expect(html).toContain('<div role="tabpanel" id="demo-panel-one" aria-labelledby="demo-tab-one" hidden="">Panel One</div>');
    expect(html).toContain('<div role="tabpanel" id="demo-panel-two" aria-labelledby="demo-tab-two">Panel Two</div>');
  });

  it('supports sharedPanel mode with a single dynamically labelled TabPanel', () => {
    const html = renderToStaticMarkup(
      createElement(
        Tabs,
        { value: 'shortlisted', onValueChange: () => {}, sharedPanel: true, idPrefix: 'desk' },
        createElement(
          TabList,
          { className: 'dlk-tabs', 'aria-label': 'Filter by status' },
          createElement(Tab, { value: 'all', className: 'dlk-tab' }, 'All'),
          createElement(Tab, { value: 'shortlisted', className: 'dlk-tab' }, 'Shortlisted'),
        ),
        createElement(TabPanel, { className: 'dlk-list' }, 'Filtered list'),
      ),
    );

    expect(html).toContain('id="desk-tab-all" aria-selected="false" aria-controls="desk-panel" tabindex="-1"');
    expect(html).toContain('id="desk-tab-shortlisted" aria-selected="true" aria-controls="desk-panel" tabindex="0"');
    expect(html).toContain(
      '<div role="tabpanel" id="desk-panel" aria-labelledby="desk-tab-shortlisted" class="dlk-list">Filtered list</div>',
    );
  });

  it('throws if Tab is rendered outside of Tabs', () => {
    expect(() =>
      renderToStaticMarkup(createElement(Tab, { value: 'orphan' }, 'Orphan')),
    ).toThrow(/must be used within a <Tabs> provider/);
  });
});

describe('ToggleGroup and ToggleButton ARIA primitives', () => {
  it('renders role="group" with aria-label and native button with aria-pressed states', () => {
    const html = renderToStaticMarkup(
      createElement(
        ToggleGroup,
        { className: 'dlw-sim-toggles', 'aria-label': 'Mesh protocol overlays' },
        createElement(
          ToggleButton,
          { pressed: true, className: 'dlw-sim-toggle active', id: 'btn-v2v' },
          'V2V negotiation',
        ),
        createElement(
          ToggleButton,
          { pressed: false, className: 'dlw-sim-toggle' },
          'Conflict heatmap',
        ),
      ),
    );

    expect(html).toContain('<div role="group" class="dlw-sim-toggles" aria-label="Mesh protocol overlays">');
    expect(html).toContain(
      '<button type="button" aria-pressed="true" class="dlw-sim-toggle active" id="btn-v2v">V2V negotiation</button>',
    );
    expect(html).toContain(
      '<button type="button" aria-pressed="false" class="dlw-sim-toggle">Conflict heatmap</button>',
    );
  });
});

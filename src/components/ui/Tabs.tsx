'use client';

import {
  createContext,
  useContext,
  useId,
  useMemo,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { getNextTabIndex } from './tabsKeyboard';

interface TabsContextValue {
  value: string;
  onValueChange: (value: string) => void;
  getTabId: (value: string) => string;
  getPanelId: (value: string) => string;
  sharedPanel: boolean;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(componentName: string): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (!ctx) {
    throw new Error(`${componentName} must be used within a <Tabs> provider.`);
  }
  return ctx;
}

export interface TabsProps<T extends string = string> {
  /** Currently active tab value. */
  value: T;
  /** Called when a tab is activated by click or Arrow/Home/End navigation. */
  onValueChange: (value: NoInfer<T>) => void;
  /**
   * When true, all tabs reference a single shared <TabPanel> (useful for
   * filtered list views or multi-section views controlled by one panel).
   */
  sharedPanel?: boolean;
  /** Optional deterministic prefix for generated ARIA IDs. Defaults to React useId(). */
  idPrefix?: string;
  children?: ReactNode;
}

export function Tabs<T extends string = string>({
  value,
  onValueChange,
  sharedPanel = false,
  idPrefix,
  children,
}: TabsProps<T>) {
  const reactId = useId();
  const baseId = idPrefix ?? reactId;

  const ctx = useMemo<TabsContextValue>(
    () => ({
      value,
      onValueChange: (nextValue: string) => onValueChange(nextValue as T),
      getTabId: (tabValue: string) => `${baseId}-tab-${tabValue}`,
      getPanelId: (tabValue: string) =>
        sharedPanel ? `${baseId}-panel` : `${baseId}-panel-${tabValue}`,
      sharedPanel,
    }),
    [value, onValueChange, baseId, sharedPanel],
  );

  return <TabsContext.Provider value={ctx}>{children}</TabsContext.Provider>;
}

export interface TabListProps extends Omit<HTMLAttributes<HTMLDivElement>, 'role'> {
  'aria-label'?: string;
}

export function TabList({ onKeyDown, children, ...rest }: TabListProps) {
  const { value, onValueChange } = useTabsContext('TabList');

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;

    const tabs = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not([disabled])'),
    );
    if (tabs.length === 0) return;

    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    const focusedIndex = activeEl instanceof HTMLButtonElement ? tabs.indexOf(activeEl) : -1;
    const currentIndex =
      focusedIndex >= 0
        ? focusedIndex
        : tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');

    const nextIndex = getNextTabIndex(event.key, currentIndex, tabs.length);
    if (nextIndex === null) return;

    event.preventDefault();
    const nextTab = tabs[nextIndex];
    if (!nextTab) return;

    nextTab.focus();
    const nextValue = nextTab.dataset.tabValue;
    if (nextValue !== undefined && nextValue !== value) {
      onValueChange(nextValue);
    }
  };

  return (
    <div role="tablist" onKeyDown={handleKeyDown} {...rest}>
      {children}
    </div>
  );
}

export interface TabProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'role' | 'value'> {
  /** Unique value identifying this tab within the parent <Tabs>. */
  value: string;
}

export function Tab({ value, id, type = 'button', onClick, children, ...rest }: TabProps) {
  const { value: activeValue, onValueChange, getTabId, getPanelId } = useTabsContext('Tab');
  const isSelected = activeValue === value;

  return (
    <button
      type={type}
      role="tab"
      id={id ?? getTabId(value)}
      aria-selected={isSelected}
      aria-controls={getPanelId(value)}
      tabIndex={isSelected ? 0 : -1}
      data-tab-value={value}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          onValueChange(value);
        }
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface TabPanelProps extends Omit<HTMLAttributes<HTMLDivElement>, 'role'> {
  /**
   * Tab value this panel corresponds to. Omit when <Tabs sharedPanel> is used
   * so a single panel dynamically reflects the active tab.
   */
  value?: string;
}

export function TabPanel({ value, id, hidden, children, ...rest }: TabPanelProps) {
  const { value: activeValue, getTabId, getPanelId, sharedPanel } = useTabsContext('TabPanel');
  const resolvedValue = value ?? activeValue;
  const isActive = sharedPanel || value === undefined ? true : activeValue === value;

  return (
    <div
      role="tabpanel"
      id={id ?? getPanelId(resolvedValue)}
      aria-labelledby={getTabId(resolvedValue)}
      hidden={hidden ?? !isActive}
      {...rest}
    >
      {children}
    </div>
  );
}

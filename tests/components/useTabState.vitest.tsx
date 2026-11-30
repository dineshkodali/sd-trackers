import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useTabState } from '../../src/hooks/useTabState';

const TABS = ['list', 'log', 'settings'] as const;

describe('useTabState', () => {
  it('starts on the fallback tab', () => {
    const { result } = renderHook(() => useTabState('roomChecks', TABS, 'list'));
    expect(result.current[0]).toBe('list');
  });

  it('opens the tab named in the URL query string', () => {
    window.history.replaceState(null, '', '/room-checks?tab=log');
    const { result } = renderHook(() => useTabState('roomChecks', TABS, 'list'));
    expect(result.current[0]).toBe('log');
  });

  it('ignores a ?tab= value that is not one of the allowed tabs', () => {
    window.history.replaceState(null, '', '/room-checks?tab=evil');
    const { result } = renderHook(() => useTabState('roomChecks', TABS, 'list'));
    expect(result.current[0]).toBe('list');
  });

  it('remembers the chosen tab for the session and mirrors it in the URL without adding history', () => {
    const before = window.history.length;
    const first = renderHook(() => useTabState('roomChecks', TABS, 'list'));
    act(() => first.result.current[1]('settings'));
    expect(first.result.current[0]).toBe('settings');
    expect(window.location.search).toBe('?tab=settings');
    expect(window.history.length).toBe(before);
    first.unmount();

    window.history.replaceState(null, '', '/room-checks');
    const second = renderHook(() => useTabState('roomChecks', TABS, 'list'));
    expect(second.result.current[0]).toBe('settings');
  });

  it('drops ?tab= when returning to the default tab', () => {
    const { result } = renderHook(() => useTabState('roomChecks', TABS, 'list'));
    act(() => result.current[1]('log'));
    act(() => result.current[1]('list'));
    expect(window.location.search).toBe('');
  });
});

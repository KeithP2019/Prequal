import { useCallback, useEffect, useState } from 'react';
import { getColumnPreferences, saveColumnPreferences } from '../api';
import { COLUMN_DEFINITIONS, DEFAULT_VISIBLE_COLUMNS } from '../mocks/data';
import { useAuth } from '../context/AuthContext';

export function useColumnPreferences() {
  const { user } = useAuth();
  const userId = user?.id || 'gc-01';
  const [visibleKeys, setVisibleKeys] = useState(DEFAULT_VISIBLE_COLUMNS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const prefs = await getColumnPreferences(userId);
        if (!cancelled && prefs?.visibleFieldKeys?.length) {
          setVisibleKeys(prefs.visibleFieldKeys);
        }
      } catch {
        try {
          const stored = localStorage.getItem(`prequal.columnPrefs.${userId}`);
          if (stored && !cancelled) setVisibleKeys(JSON.parse(stored));
        } catch {
          /* ignore */
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const setVisible = useCallback(
    async (keys) => {
      // name column always visible
      const next = keys.includes('name') ? keys : ['name', ...keys];
      setVisibleKeys(next);
      try {
        localStorage.setItem(`prequal.columnPrefs.${userId}`, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      try {
        await saveColumnPreferences(userId, next);
      } catch {
        /* ignore offline/mock errors */
      }
    },
    [userId]
  );

  const toggle = useCallback(
    (key) => {
      if (key === 'name') return;
      const next = visibleKeys.includes(key)
        ? visibleKeys.filter((k) => k !== key)
        : [...visibleKeys, key];
      setVisible(next);
    },
    [visibleKeys, setVisible]
  );

  return {
    visibleKeys,
    setVisible,
    toggle,
    loading,
    definitions: COLUMN_DEFINITIONS,
  };
}

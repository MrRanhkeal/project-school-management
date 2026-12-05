import { useEffect, useRef, useState } from 'react';
import api, { unwrap } from '../services/api';

/**
 * Load a related entity list (classes, teachers, …) and map it to
 * [{ value: id, label }] options for selects in forms and filters.
 *
 * url:      list endpoint, e.g. ENDPOINTS.classes.list
 * getLabel: (row) => string shown in the dropdown
 */
/** Resolve an id to its option label (e.g. render a student name for a stored studentId). */
export const optionLabel = (options, value, fallback = '—') =>
  options.find((o) => o.value === value)?.label ?? (value || fallback);

export default function useOptions(url, getLabel, params = { page: 1, limit: 100 }, getValue = (r) => r.id) {
  const [options, setOptions] = useState([]);
  // Keep the latest mappers without retriggering the fetch.
  const getLabelRef = useRef(getLabel);
  getLabelRef.current = getLabel;
  const getValueRef = useRef(getValue);
  getValueRef.current = getValue;
  const paramsRef = useRef(params);
  paramsRef.current = params;

  useEffect(() => {
    // Callers pass a falsy url to opt out (e.g. a student who may not list
    // other students); the field then just renders with no options.
    if (!url) {
      setOptions([]);
      return undefined;
    }
    let alive = true;
    api
      .get(url, { params: paramsRef.current })
      .then((res) => {
        if (!alive) return;
        const items = unwrap(res) || [];
        setOptions(items.map((r) => ({ value: getValueRef.current(r), label: getLabelRef.current(r) })));
      })
      .catch(() => {
        // Options stay empty; the form field still accepts no selection.
      });
    return () => {
      alive = false;
    };
  }, [url]);

  return options;
}

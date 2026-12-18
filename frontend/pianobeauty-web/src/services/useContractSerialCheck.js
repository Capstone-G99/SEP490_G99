import { useEffect, useMemo, useState } from 'react';
import axiosClient from '../api/axiosClient.js';
import { detectItemCategory } from './contractItemCategory.js';

export function useContractSerialCheck(items) {
  const request = JSON.stringify(
    (items || []).flatMap((item, index) =>
      detectItemCategory(item) === 'PIANO' && String(item.serialNo || item.serial || '').trim()
        ? [{ lineNo: index + 1, serialNo: String(item.serialNo || item.serial).trim() }]
        : [],
    ),
  );
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const key = useMemo(() => ({ request, attempt }), [request, attempt]);

  useEffect(() => {
    if (request === '[]') {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await axiosClient.post(
          '/api/v1/sales-contracts/validate-serials',
          JSON.parse(request),
          { signal: controller.signal },
        );
        if (!controller.signal.aborted) {
          setResult({ key, conflicts: data.conflicts });
        }
      } catch {
        if (!controller.signal.aborted) {
          setResult({ key, failed: true });
        }
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [request, key]);

  const current = result?.key === key ? result : null;
  const pending = request !== '[]' && !current;
  const conflicts = request === '[]' ? [] : current?.conflicts || [];
  return {
    pending,
    conflicts,
    failed: current?.failed,
    blocked: pending || Boolean(current?.failed) || conflicts.length > 0,
    retry: () => setAttempt((value) => value + 1),
    showSaveConflicts: (errors) => {
      if (errors?.length) {
        setResult({ key, conflicts: errors });
      }
    },
  };
}

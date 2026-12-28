import React, {createContext, useContext, useMemo, type ReactNode} from 'react';
import {useStore} from 'zustand';

import type {UsageCounts} from '../counts/usageCounts';
import type {ReportState, ReportStore} from '../store/reportStore';

interface ReportContextValue {
  store: ReportStore;
  counts: UsageCounts;
}

const ReportContext = createContext<ReportContextValue | null>(null);

export interface ReportProviderProps extends ReportContextValue {
  children: ReactNode;
}

export const ReportProvider = ({
  store,
  counts,
  children,
}: ReportProviderProps) => {
  const value = useMemo(() => ({store, counts}), [store, counts]);
  return (
    <ReportContext.Provider value={value}>{children}</ReportContext.Provider>
  );
};

function useReportContext(): ReportContextValue {
  const value = useContext(ReportContext);
  if (!value) {
    throw new Error('ReportProvider is missing');
  }
  return value;
}

export function useReport<T>(selector: (state: ReportState) => T): T {
  return useStore(useReportContext().store, selector);
}

export function useUsageCounts(): UsageCounts {
  return useReportContext().counts;
}

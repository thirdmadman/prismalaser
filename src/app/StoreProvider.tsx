'use client';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { setupListeners } from '@reduxjs/toolkit/query';
import { Provider } from 'react-redux';

import { makeStore } from '@/app/store';

interface IStoreProviderProps {
  readonly children: ReactNode;
}

export const StoreProvider = ({ children }: IStoreProviderProps) => {
  // Create the store instance lazily, once per component mount
  const [store] = useState(makeStore);

  useEffect(() => {
    // configure listeners using the provided defaults
    // optional, but required for `refetchOnFocus`/`refetchOnReconnect` behaviors
    const unsubscribe = setupListeners(store.dispatch);
    return unsubscribe;
  }, [store]);

  return <Provider store={store}>{children}</Provider>;
};

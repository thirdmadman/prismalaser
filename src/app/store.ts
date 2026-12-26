import { combineSlices, configureStore, createListenerMiddleware } from '@reduxjs/toolkit';
import LZString from 'lz-string';

import { configsSlice } from './features/configs/configsSlice';
import { editorSlice, validateSchemaAsync } from './features/editor/editorSlice';
import {
  flowViewSlice,
  rearrangeNodes,
  setIsFirstSchemaRender,
  setIsSetFitViewNeeded,
} from './features/flowView/flowViewSlice';
import type { Action, ThunkAction } from '@reduxjs/toolkit';
import { THEME_STORAGE_KEY } from '@/shared/config';

const rootReducer = combineSlices(editorSlice, flowViewSlice, configsSlice);
export type TRootState = ReturnType<typeof rootReducer>;

const listenerMiddleware = createListenerMiddleware();

export const makeStore = () => {
  return configureStore({
    reducer: rootReducer,
    // Adding the api middleware enables caching, invalidation, polling,
    // and other useful features of `rtk-query`.
    // middleware: (getDefaultMiddleware) => {
    //   return getDefaultMiddleware().concat(quotesApiSlice.middleware);
    // },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().prepend(listenerMiddleware.middleware),
  });
};

export type TAppStore = ReturnType<typeof makeStore>;
export type TAppDispatch = TAppStore['dispatch'];
export type TAppThunk<ThunkReturnType = void> = ThunkAction<ThunkReturnType, TRootState, unknown, Action>;

listenerMiddleware.startListening.withTypes<TRootState, TAppDispatch>()({
  predicate: (_action, currentState, previousState) => {
    return currentState.editor.dmmf !== previousState.editor.dmmf;
  },
  effect: (_action, listenerApi) => {
    const { editor } = listenerApi.getState();
    const { dmmf } = editor;

    listenerApi.dispatch(rearrangeNodes({ dmmf, layout: null }));
  },
});

listenerMiddleware.startListening.withTypes<TRootState, TAppDispatch>()({
  predicate: (_action, currentState, previousState) => {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
      return false;
    }

    return currentState.editor.text !== previousState.editor.text;
  },
  effect: async (_action, listenerApi) => {
    const { editor } = listenerApi.getState();
    const { text } = editor;

    await listenerApi.delay(1000);

    try {
      const compressedText = LZString.compress(text);
      localStorage.setItem('Prismalaser.schemaCompressed', compressedText);
    } catch (error) {
      console.error(error);
    }

    await listenerApi.dispatch(validateSchemaAsync(text));
  },
});

listenerMiddleware.startListening.withTypes<TRootState, TAppDispatch>()({
  predicate: (_action, currentState, previousState) => {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
      return false;
    }

    return previousState.flowView.isFirstSchemaRender && !currentState.flowView.isFirstSchemaRender;
  },
  effect: async (_action, listenerApi) => {
    const { editor } = listenerApi.getState();
    const { text } = editor;
    listenerApi.dispatch(setIsFirstSchemaRender(false));

    await listenerApi.dispatch(validateSchemaAsync(text));
    listenerApi.dispatch(setIsSetFitViewNeeded(true));
  },
});

listenerMiddleware.startListening.withTypes<TRootState, TAppDispatch>()({
  predicate: (_action, currentState, previousState) => {
    return currentState.configs.theme !== previousState.configs.theme;
  },
  effect: (_action, listenerApi) => {
    if (typeof window === 'undefined') {
      return;
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, listenerApi.getState().configs.theme);
    } catch (error) {
      console.error(error);
    }
  },
});

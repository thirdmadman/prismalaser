import type { PayloadAction } from '@reduxjs/toolkit';
import { createAppSlice } from '@/app/createAppSlice';
import { THEME_STORAGE_KEY } from '@/shared/config';

type TThemeVariants = 'dark' | 'light';

export interface IConfigsSliceState {
  theme: TThemeVariants;
  schemaEditorWidth: number | null;
  isMiniMapVisible: boolean;
}

export const readStoredTheme = (): TThemeVariants => {
  if (typeof window === 'undefined') {
    return 'light';
  }
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'dark' || stored === 'light' ? stored : 'light';
  } catch {
    return 'light';
  }
};

const initialState: IConfigsSliceState = {
  theme: 'light',
  schemaEditorWidth: null,
  isMiniMapVisible: false,
};

// If you are not using async thunks you can use the standalone `createSlice`.
export const configsSlice = createAppSlice({
  name: 'configs',
  initialState,
  reducers: (create) => ({
    setTheme: create.reducer((state, action: PayloadAction<TThemeVariants>) => {
      state.theme = action.payload;
    }),
    setSchemaEditorWidth: create.reducer((state, action: PayloadAction<number | null>) => {
      state.schemaEditorWidth = action.payload;
    }),
    setMiniMapVisible: create.reducer((state, action: PayloadAction<boolean>) => {
      state.isMiniMapVisible = action.payload;
    }),
  }),
  selectors: {
    selectTheme: (configs) => configs.theme,
    selectSchemaEditorWidth: (configs) => configs.schemaEditorWidth,
    selectIsMiniMapVisible: (configs) => configs.isMiniMapVisible,
  },
});

export const { setTheme, setSchemaEditorWidth, setMiniMapVisible } = configsSlice.actions;
export const { selectTheme, selectSchemaEditorWidth, selectIsMiniMapVisible } = configsSlice.selectors;

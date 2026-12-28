import { formatSchema, validateSchema } from './editorAPI';
import type { DMMF } from '@prisma/generator-helper';
import type { PayloadAction } from '@reduxjs/toolkit';
import { createAppSlice } from '@/app/createAppSlice';
import { INITIAL_PLACEHOLDER_SCHEMA, VIEWPORT_STORAGE_KEY, defaultSchemaFileName } from '@/shared/config';
import { insertPositionCommentsToSchemaString } from '@/shared/lib/insertPositionCommentsToSchemaString';
import type { ISchemaError, TCustomNode } from '@/shared/lib/types';

export interface IEditorSliceState {
  fileName: string;
  text: string;
  schemaErrors: Array<ISchemaError>;
  dmmf: DMMF.Datamodel | null;
  status: 'idle' | 'loading' | 'failed';
  isEditorOpened: boolean;
  /**
   * Bumped by the problems panel when the user clicks an error; the editor
   * view consumes it to jump to the offending line. The nonce makes repeated
   * clicks on the same row re-trigger the jump.
   */
  revealRequest: { line: number; nonce: number } | null;
}

const initialState: IEditorSliceState = {
  fileName: defaultSchemaFileName,
  text: INITIAL_PLACEHOLDER_SCHEMA,
  schemaErrors: [],
  dmmf: null,
  status: 'idle',
  isEditorOpened: true,
  revealRequest: null,
};

// If you are not using async thunks you can use the standalone `createSlice`.
export const editorSlice = createAppSlice({
  name: 'editor',
  initialState,
  reducers: (create) => ({
    setFileName: create.reducer((state, action: PayloadAction<string>) => {
      state.fileName = action.payload;
    }),
    setText: create.reducer((state, action: PayloadAction<string>) => {
      state.text = action.payload;
    }),
    setIsEditorOpened: create.reducer((state, action: PayloadAction<boolean>) => {
      state.isEditorOpened = action.payload;
    }),
    setSchemaErrors: create.reducer((state, action: PayloadAction<Array<ISchemaError>>) => {
      state.schemaErrors = action.payload;
    }),
    requestReveal: create.reducer((state, action: PayloadAction<number>) => {
      state.revealRequest = { line: action.payload, nonce: (state.revealRequest?.nonce ?? 0) + 1 };
    }),
    setDmmf: create.reducer((state, action: PayloadAction<DMMF.Datamodel>) => {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-explicit-any
      state.dmmf = action.payload as any;
    }),
    clearStoredData: create.reducer((state) => {
      state.text = INITIAL_PLACEHOLDER_SCHEMA;
      try {
        localStorage.removeItem('Prismalaser.schemaCompressed');
        localStorage.removeItem('Prismalaser.schemaEditorWidth');
        localStorage.removeItem(VIEWPORT_STORAGE_KEY);
      } catch (error) {
        console.error(error);
      }
    }),
    insertPositionComments: create.reducer((state, action: PayloadAction<Array<TCustomNode>>) => {
      const result = insertPositionCommentsToSchemaString(state.text, action.payload);
      if (result) {
        state.text = result;
      }
    }),
    validateSchemaAsync: create.asyncThunk(
      async (sourceString: string) => {
        const response = await validateSchema(sourceString);
        return response;
      },
      {
        pending: (state) => {
          state.status = 'loading';
        },
        fulfilled: (state, action) => {
          const { isOk, data } = action.payload;
          state.status = 'idle';
          if (isOk && data) {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            const dataObject = JSON.parse(data);

            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            state.dmmf = dataObject;
            state.schemaErrors = [];
          } else {
            console.error(action.payload);
            state.status = 'failed';
            state.schemaErrors = action.payload.errors ?? [];
          }
        },
        rejected: (state) => {
          state.status = 'failed';
        },
      }
    ),
    formatSchemaAsync: create.asyncThunk(
      async (sourceString: string) => {
        const response = await formatSchema(sourceString);
        return response;
      },
      {
        pending: (state) => {
          state.status = 'loading';
        },
        fulfilled: (state, action) => {
          state.status = 'idle';
          const { isOk, data } = action.payload;

          if (isOk && data) {
            state.text = data;
            state.schemaErrors = [];
          } else {
            console.error(action.payload);
            state.status = 'failed';
          }
        },
        rejected: (state) => {
          state.status = 'failed';
        },
      }
    ),
  }),
  selectors: {
    selectFileName: (editor) => editor.fileName,
    selectStatus: (editor) => editor.status,
    selectText: (editor) => editor.text,
    selectSchemaErrors: (editor) => editor.schemaErrors,
    selectDmmf: (editor) => editor.dmmf,
    selectIsEditorOpened: (editor) => editor.isEditorOpened,
    selectRevealRequest: (editor) => editor.revealRequest,
  },
});

export const {
  setFileName,
  setText,
  setSchemaErrors,
  setDmmf,
  validateSchemaAsync,
  formatSchemaAsync,
  setIsEditorOpened,
  clearStoredData,
  insertPositionComments,
  requestReveal,
} = editorSlice.actions;
export const {
  selectFileName,
  selectStatus,
  selectText,
  selectSchemaErrors,
  selectDmmf,
  selectIsEditorOpened,
  selectRevealRequest,
} = editorSlice.selectors;

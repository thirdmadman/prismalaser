import type { ChangeEvent } from 'react';
import { useRef } from 'react';

import InstallAppButton from './InstallAppButton';
import { MenuPanel } from './MenuPanel';
import { MenuPanelButton } from './MenuPanelButton';
import {
  clearStoredData,
  formatSchemaAsync,
  insertPositionComments,
  selectText,
  setFileName,
  setText,
} from '@/app/features/editor/editorSlice';
import { selectNodes } from '@/app/features/flowView/flowViewSlice';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { copyUrlToClipboard } from '@/shared/lib/copyUrlToClipboard';
import { downloadTextAsFile } from '@/shared/lib/downloadTextAsFile';

export default function FilePanel() {
  const text = useAppSelector(selectText);
  const nodes = useAppSelector(selectNodes);
  const dispatch = useAppDispatch();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileOpen = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    void file.text().then((fileText) => {
      dispatch(setText(fileText));
      dispatch(setFileName(file.name));
    });
  };

  return (
    <MenuPanel>
      <MenuPanelButton onClick={() => fileInputRef.current?.click()}>Open file…</MenuPanelButton>
      <input ref={fileInputRef} type="file" accept=".prisma" className="sr-only" onChange={handleFileOpen} />
      <MenuPanelButton onClick={() => dispatch(formatSchemaAsync(text))}>Format</MenuPanelButton>
      <MenuPanelButton
        onClick={() => {
          downloadTextAsFile(text);
        }}
      >
        Download Schema
      </MenuPanelButton>
      <MenuPanelButton
        onClick={() => {
          copyUrlToClipboard(text).catch(console.error);
        }}
      >
        Copy link
      </MenuPanelButton>
      <MenuPanelButton
        onClick={() => {
          dispatch(clearStoredData());
        }}
      >
        Delete stored data
      </MenuPanelButton>
      <MenuPanelButton
        onClick={() => {
          dispatch(insertPositionComments(nodes));
        }}
      >
        Add position comments
      </MenuPanelButton>
      <InstallAppButton />
    </MenuPanel>
  );
}

import { MenuPanel } from './MenuPanel';
import { selectIsMiniMapVisible, setMiniMapVisible } from '@/app/features/configs/configsSlice';
import { useAppDispatch, useAppSelector } from '@/app/hooks';

export default function SettingsPanel() {
  const dispatch = useAppDispatch();
  const isMiniMapVisible = useAppSelector(selectIsMiniMapVisible);

  return (
    <MenuPanel>
      <label className="flex items-center gap-2 px-2 py-1 rounded text-sm hover:bg-neutral-300 dark:hover:bg-neutral-600 transition cursor-pointer">
        <input
          type="checkbox"
          checked={isMiniMapVisible}
          onChange={(e) => dispatch(setMiniMapVisible(e.target.checked))}
        />
        MiniMap
      </label>
    </MenuPanel>
  );
}

import { useEffect } from 'react';
import { Command } from 'cmdk';
import { useTranslation } from 'react-i18next';
import {
  Flame,
  Languages,
  Search,
  Settings,
  SunMoon,
  TerminalSquare,
} from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { PRESET_SCENARIOS } from '@/features/presets/presets';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';

export function CommandPalette() {
  const { t } = useTranslation();
  const open = useWorkbenchStore((s) => s.commandPaletteOpen);
  const setOpen = useWorkbenchStore((s) => s.setCommandPaletteOpen);
  const applyPreset = useWorkbenchStore((s) => s.applyPreset);
  const hiddenPresetIds = useWorkbenchStore((s) => s.hiddenPresetIds);
  const presetOverrides = useWorkbenchStore((s) => s.presetOverrides);
  const savedCommands = useWorkbenchStore((s) => s.savedCommands);
  const loadSavedCommand = useWorkbenchStore((s) => s.loadSavedCommand);
  const toggleTheme = useWorkbenchStore((s) => s.toggleTheme);
  const toggleLanguage = useWorkbenchStore((s) => s.toggleLanguage);
  const setSettingsOpen = useWorkbenchStore((s) => s.setSettingsOpen);

  const visiblePresets = PRESET_SCENARIOS.filter(
    (p) => !hiddenPresetIds.includes(p.id),
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!useWorkbenchStore.getState().commandPaletteOpen);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setOpen]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showCloseButton={false}
        className="overflow-hidden p-0 sm:max-w-lg"
      >
        <Command className="flex w-full flex-col bg-popover text-popover-foreground">
          <div className="flex items-center border-b border-border/60 px-3">
            <Search className="mr-2 size-4 shrink-0 text-muted-foreground" />
            <Command.Input
              autoFocus
              placeholder={t('cmdk.placeholder')}
              className="flex h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>

          <Command.List className="max-h-80 overflow-y-auto p-1.5">
            <Command.Empty className="py-8 text-center text-xs text-muted-foreground">
              {t('cmdk.empty')}
            </Command.Empty>

            {visiblePresets.length > 0 && (
              <Command.Group
                heading={t('cmdk.groupPresets')}
                className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground"
              >
                {visiblePresets.map((preset) => {
                  const override = presetOverrides[preset.id];
                  const title = override?.title || t(preset.titleKey);
                  const subtitle = override?.query || t(preset.descKey);
                  return (
                    <Command.Item
                      key={preset.id}
                      value={`${title} ${subtitle}`}
                      onSelect={() => {
                        applyPreset(preset);
                        setOpen(false);
                      }}
                      className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs text-foreground aria-selected:bg-muted"
                    >
                      <span className="flex items-center gap-2">
                        <Flame className="size-3.5 text-muted-foreground" />
                        <span className="font-medium">{title}</span>
                      </span>
                      <span className="max-w-[220px] truncate pl-4 text-[11px] text-muted-foreground">
                        {subtitle}
                      </span>
                    </Command.Item>
                  );
                })}
              </Command.Group>
            )}

            {savedCommands.length > 0 && (
              <Command.Group
                heading={t('cmdk.groupSaved')}
                className="mt-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground"
              >
                {savedCommands.map((cmd) => (
                  <Command.Item
                    key={cmd.id}
                    value={`${cmd.title} ${cmd.query}`}
                    onSelect={() => {
                      loadSavedCommand(cmd);
                      setOpen(false);
                    }}
                    className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs text-foreground aria-selected:bg-muted"
                  >
                    <span className="flex items-center gap-2">
                      <TerminalSquare className="size-3.5 text-muted-foreground" />
                      <span>{cmd.title}</span>
                    </span>
                    <span className="max-w-[200px] truncate font-mono text-[11px] text-muted-foreground">
                      {cmd.query}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            <Command.Group
              heading={t('cmdk.groupActions')}
              className="mt-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground"
            >
              <Command.Item
                onSelect={() => {
                  toggleTheme();
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-foreground aria-selected:bg-muted"
              >
                <SunMoon className="size-3.5 text-muted-foreground" />
                {t('cmdk.toggleTheme')}
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  toggleLanguage();
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-foreground aria-selected:bg-muted"
              >
                <Languages className="size-3.5 text-muted-foreground" />
                {t('cmdk.toggleLang')}
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  setOpen(false);
                  setSettingsOpen(true);
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-foreground aria-selected:bg-muted"
              >
                <Settings className="size-3.5 text-muted-foreground" />
                {t('cmdk.openSettings')}
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

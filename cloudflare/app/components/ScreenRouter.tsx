'use client';

import React, { memo } from 'react';
import Generator from '@/app/generator';
import Channels from '@/app/channels';
import Calendar from '@/app/calendar';
import Audience from '@/app/audience';

type Screen = 'generator' | 'content' | 'calendar' | 'audience';

interface ScreenRouterProps {
  screen: Screen | null;
  preview: boolean;
  onAdd: (clip: { id: string; title: string }) => Promise<boolean>;
  onCuts: () => void;
  onStage: (stage: 'Ideia' | 'Em edição' | 'Pronto' | 'Agendado' | 'Publicado') => void;
}

const ScreenRouter = memo(({ 
  screen, 
  preview, 
  onAdd, 
  onCuts, 
  onStage 
}: ScreenRouterProps) => {
  if (!screen) return null;

  switch (screen) {
    case 'generator':
      return <Generator preview={preview} onAdd={onAdd} />;
    case 'content':
      return <Channels preview={preview} onCuts={onCuts} />;
    case 'calendar':
      return <Calendar preview={preview} onStage={onStage} />;
    case 'audience':
      return <Audience preview={preview} />;
    default:
      return null;
  }
});

ScreenRouter.displayName = 'ScreenRouter';

export default ScreenRouter;
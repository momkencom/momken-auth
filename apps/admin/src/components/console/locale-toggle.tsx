'use client';

import * as React from 'react';
import { Languages } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/console/i18n-provider';

export function LocaleToggle() {
  const { t, toggleLocale } = useI18n();

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={toggleLocale}
      aria-label={t.common.switchLanguageAria}
      title={t.common.switchLanguageAria}
      className="whitespace-nowrap shrink-0 text-muted-foreground hover:text-foreground"
    >
      <Languages className="size-3.5" />
      <span>{t.common.switchLanguageLabel}</span>
    </Button>
  );
}

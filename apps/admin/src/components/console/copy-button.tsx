'use client';

import * as React from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/console/i18n-provider';

interface CopyButtonProps {
  value: string;
  label?: string;
  size?: 'icon-xs' | 'icon-sm' | 'xs' | 'sm';
}

export function CopyButton({
  value,
  label = 'Value',
  size = 'icon-xs',
}: CopyButtonProps) {
  const { t } = useI18n();
  const [copied, setCopied] = React.useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(t.common.clipboardCopied(label));
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error(t.common.clipboardDenied);
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size={size}
      onClick={handleCopy}
      aria-label={`${t.common.copy} ${label}`}
      title={`${t.common.copy} ${label}`}
      className="shrink-0 text-muted-foreground hover:text-foreground"
    >
      {copied ? (
        <Check className="size-3.5 text-brand-accent" />
      ) : (
        <Copy className="size-3.5" />
      )}
      {size === 'xs' || size === 'sm' ? (
        <span className="whitespace-nowrap">
          {copied ? t.common.copied : t.common.copy}
        </span>
      ) : null}
    </Button>
  );
}

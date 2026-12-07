'use client';

import * as React from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/console/i18n-provider';

interface QrCodeDisplayProps {
  value: string;
  size?: number;
  label?: string;
  downloadName?: string;
  showCopy?: boolean;
  copyLabel?: string;
}

export function QrCodeDisplay({
  value,
  size = 192,
  label,
  downloadName = 'momken-auth-qr.png',
  showCopy = false,
  copyLabel = 'QR Link',
}: QrCodeDisplayProps) {
  const { t } = useI18n();
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !value) return;

    void QRCode.toCanvas(canvas, value, {
      width: size,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    });
  }, [value, size]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(t.common.clipboardCopied(copyLabel));
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error(t.common.clipboardDenied);
    }
  }

  function handleDownload() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const anchor = document.createElement('a');
    anchor.href = dataUrl;
    anchor.download = downloadName;
    anchor.click();
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="rounded-xl border border-border bg-white p-3 shadow-xs">
        <canvas
          ref={canvasRef}
          aria-label={label ?? copyLabel}
          className="block rounded-md"
          style={{ width: size, height: size }}
        />
      </div>
      {label && (
        <p className="max-w-xs text-center text-xs text-muted-foreground">
          {label}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-[40px] whitespace-nowrap shrink-0"
          onClick={handleDownload}
        >
          <Download className="size-3.5" />
          <span>{t.common.downloadPng}</span>
        </Button>
        {showCopy && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-[40px] whitespace-nowrap shrink-0"
            onClick={handleCopy}
          >
            {copied ? (
              <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="size-3.5" />
            )}
            <span>{copied ? t.common.copied : t.common.copy}</span>
          </Button>
        )}
      </div>
    </div>
  );
}

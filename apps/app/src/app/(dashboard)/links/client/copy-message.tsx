"use client";

import React, { useEffect, useState, useTransition } from "react";
import { Copy, Loader2 } from "lucide-react";
import { Button } from "@propsto/ui/atoms/button";
import { Textarea } from "@propsto/ui/atoms/textarea";
import { toast } from "@propsto/ui/atoms/sonner";
import { createClientLinkAction } from "./actions";

function clientMessage(url: string): string {
  return `Hi, I'm collecting short notes from people I've worked with. It's one question and takes about two minutes once you sign in to props.to: ${url}\nThank you!`;
}

export function CreateClientLinkButton(): React.JSX.Element {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  return (
    <div className="space-y-2">
      <Button
        disabled={isPending}
        onClick={() => {
          setError(undefined);
          startTransition(async () => {
            const result = await createClientLinkAction();
            if (result.error) setError(result.error);
          });
        }}
      >
        {isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
        Create my client link
      </Button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

// Public pages live on this same host, so the URL is built from the origin
// once mounted (the server render shows the path)
export function CopyMessage({
  publicPath,
}: {
  publicPath: string;
}): React.JSX.Element {
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);
  const message = clientMessage(
    origin ? new URL(publicPath, origin).href : publicPath,
  );

  return (
    <div className="space-y-3">
      <Textarea
        aria-label="Message to send"
        readOnly
        rows={4}
        value={message}
      />
      <Button
        variant="outline"
        onClick={() => {
          // No clipboard API outside a secure context (e.g. http://*.props.local)
          if (!navigator.clipboard) {
            toast.error(
              "Copy is unavailable here: select the message and copy it",
            );
            return;
          }
          navigator.clipboard.writeText(message).then(
            () => toast.success("Message copied"),
            () => toast.error("Could not copy: select the message and copy it"),
          );
        }}
      >
        <Copy className="mr-2 size-4" />
        Copy message
      </Button>
    </div>
  );
}

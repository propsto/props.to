"use client";

import { Copy } from "lucide-react";
import { Button } from "@propsto/ui/atoms/button";
import { toast } from "@propsto/ui/atoms/sonner";

export function FirstPropsCopyButton({
  text,
  label,
}: {
  text: string;
  label: string;
}): React.JSX.Element {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        navigator.clipboard.writeText(text).then(
          () => toast.success("Copied"),
          () => toast.error("Could not copy"),
        );
      }}
    >
      <Copy className="mr-2 size-4" />
      {label}
    </Button>
  );
}

import * as Icons from "lucide-react";
import type * as React from "react";
export const iconFor = (name: string): React.ElementType => (Icons as unknown as Record<string, React.ElementType>)[name] ?? Icons.Box;

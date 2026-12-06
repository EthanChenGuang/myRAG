#!/usr/bin/env bash
# Bundle the real ChatInput into a static page (no Next server, no Supabase) for the phone check.
# Usage: bash .planning/debug/chat-input-send-paste/build-harness.sh <out-dir>; then serve <out-dir> on port 3999.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
OUT="$(mkdir -p "$1" && cd "$1" && pwd)"
ENTRY="$ROOT/src/zz-harness-entry.tsx"
trap 'rm -f "$ENTRY"' EXIT
cat > "$ENTRY" <<'EOF'
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ChatInput } from '@/components/ui/chat-input';
import { LanguageProvider } from '@/components/providers/language-provider';
import { ModelProvider } from '@/components/providers/model-provider';
import { MobileToolsProvider } from '@/contexts/mobile-tools-context';
import { useChatStore } from '@/lib/chat-store';

(window as any).__chatStore = useChatStore;
(window as any).__submits = [];

function Harness() {
  const [input, setInput] = useState('');
  const submit = () => { (window as any).__submits.push(input); setInput(''); };
  return (
    <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, padding: 8 }}>
      <ChatInput input={input} handleInputChange={e => setInput(e.target.value)} handleSubmit={submit} onSubmit={submit} isLoading={false} setInput={setInput} />
    </div>
  );
}
createRoot(document.getElementById('root')!).render(
  <LanguageProvider><ModelProvider><MobileToolsProvider><Harness /></MobileToolsProvider></ModelProvider></LanguageProvider>
);
EOF
cd "$ROOT"
node_modules/.bin/esbuild "$ENTRY" --bundle --outfile="$OUT/out.js" --jsx=automatic \
  --define:process.env.NODE_ENV='"development"' --define:process.env='{}' --alias:@=./src --loader:.svg=dataurl --log-level=error
npx tailwindcss -i src/app/globals.css -o "$OUT/out.css" >/dev/null 2>&1
cat src/app/chat-shell.css >> "$OUT/out.css"
printf '%s\n' '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="out.css"></head><body><div id="root"></div><script src="out.js"></script></body></html>' > "$OUT/index.html"
echo "built $OUT"

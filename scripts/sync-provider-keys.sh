#!/usr/bin/env bash
# Push filled-in free-tier provider keys from .env.local into Vercel PRODUCTION
# env, WITHOUT ever echoing a value. Idempotent (remove-then-add so re-runs are
# safe). Empty entries are skipped. After it runs, redeploy for the router to see
# the new providers.
#
#   bash scripts/sync-provider-keys.sh <vercel-token>
#   # or:  VERCEL_TOKEN=... bash scripts/sync-provider-keys.sh
set -uo pipefail

TOKEN="${1:-${VERCEL_TOKEN:-}}"
if [ -z "$TOKEN" ]; then echo "usage: sync-provider-keys.sh <vercel-token>"; exit 1; fi

ENVF="$(cd "$(dirname "$0")/.." && pwd)/.env.local"
if [ ! -f "$ENVF" ]; then echo "no .env.local at $ENVF"; exit 1; fi

# Only these env names are treated as provider config -- never Supabase/Vercel secrets.
VARS="GROQ_API_KEY GROQ_MODEL CEREBRAS_API_KEY CEREBRAS_MODEL SAMBANOVA_API_KEY \
OPENROUTER_API_KEY OPENROUTER_MODEL MISTRAL_API_KEY MISTRAL_MODEL TOGETHER_API_KEY \
FIREWORKS_API_KEY NOVITA_API_KEY DEEPSEEK_API_KEY XAI_API_KEY"

synced=0
for name in $VARS; do
  line="$(grep -E "^${name}=" "$ENVF" | head -1 || true)"
  val="${line#*=}"
  val="${val%\"}"; val="${val#\"}"                 # strip surrounding quotes
  val="$(printf '%s' "$val" | tr -d '\r' )"        # strip CR
  [ -z "$val" ] && continue
  vercel env rm "$name" production --yes --token="$TOKEN" >/dev/null 2>&1 || true
  if printf '%s' "$val" | vercel env add "$name" production --token="$TOKEN" >/dev/null 2>&1; then
    echo "  synced  $name"; synced=$((synced+1))
  else
    echo "  FAILED  $name"
  fi
done

echo "done: $synced provider var(s) pushed to Vercel production (values not shown)."
echo "next: redeploy ->  vercel deploy --prod --yes --token=<token>"

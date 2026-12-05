#!/bin/bash
cd ~/workspace/xep-tran-cau-long-expo
EAS=$(ls -d ~/.npm/_npx/*/node_modules/.bin/eas | head -1)
export EXPO_TOKEN='<MASKED_SECRET_006>'
BASELINE='2026-11-17T08:45:20.250Z'
LOG=~/workspace/xep-tran-cau-long-expo/publish_retry2.log
Q='{"query":"query { app { byId(appId: \"400cc096-bc14-44ab-8b8a-df1745397192\") { updateBranches(limit: 5, offset: 0) { name updateGroups(limit: 5, offset: 0) { id createdAt } } } }"}'
echo "start $(date -Is)" >> "$LOG"
for i in $(seq 1 40); do
  echo "--- attempt $i $(date -Is)" >> "$LOG"
  timeout 420 "$EAS" update --channel production --environment production --skip-bundler --non-interactive --message "Chia deu theo suat (bo he so Nam Nu) + Rao ban pass do + cham sao thu cong" >> "$LOG" 2>&1
  RESP=$(curl -s --max-time 40 -X POST https://api.expo.dev/graphql -H 'Content-Type: application/json' -H "Authorization: Bearer $EXPO_TOKEN" -d "$Q")
  NEWEST=$(echo "$RESP" | grep -o '"createdAt":"[^"]*"' | cut -d'"' -f4 | sort -r | head -1)
  echo "newest group: $NEWEST (baseline $BASELINE)" >> "$LOG"
  if [[ -n "$NEWEST" && "$NEWEST" > "$BASELINE" ]]; then
    echo "SUCCESS attempt $i newest=$NEWEST" >> "$LOG"
    break
  fi
  sleep 240
done
echo "loop end $(date -Is)" >> "$LOG"

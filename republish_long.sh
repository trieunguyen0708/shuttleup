#!/bin/bash
cd ~/workspace/xep-tran-cau-long-expo
BASELINE="2026-11-17T08:45:20.250Z"
MSG="Chia deu theo suat (bo he so Nam Nu) + Rao ban pass do + cham sao thu cong"
for i in $(seq 1 20); do
  echo "=== ATTEMPT $i $(date +%H:%M:%S) ==="
  $(ls -d ~/.npm/_npx/*/node_modules/.bin/eas | head -1) update --channel production --environment production --skip-bundler --non-interactive --message "$MSG" 2>&1 | tail -3
  LATEST=$(curl -s --max-time 60 -X POST "https://api.expo.dev/graphql" -H "Authorization: Bearer $EXPO_TOKEN" -H "Content-Type: application/json" -d '{"query":"query { app { byId(appId: \"400cc096-bc14-44ab-8b8a-df1745397192\") { updateBranches(limit: 5, offset: 0) { name updateGroups(limit: 3, offset: 0) { id createdAt } } } } }"}' | grep -o '"createdAt":"[^"]*"' | head -1)
  echo "latest on server: $LATEST"
  if [ -n "$LATEST" ] && [ "$LATEST" != "\"createdAt\":\"$BASELINE\"" ]; then
    echo "PUBLISHED_OK"
    break
  fi
  sleep 240
done

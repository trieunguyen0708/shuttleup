#!/bin/bash
# Retry eas update until the Expo server shows a NEW update group.
# Usage: BASELINE="<previous createdAt ISO>" ./republish.sh "message"
cd ~/workspace/xep-tran-cau-long-expo
BASELINE="${BASELINE:-}"
MSG="${1:-Cap nhat app}"
for i in 1 2 3 4; do
  echo "=== ATTEMPT $i ==="
  npx eas-cli@latest update --channel production --environment production --skip-bundler --non-interactive --message "$MSG" 2>&1 | tail -4
  LATEST=$(curl -s --max-time 60 -X POST "https://api.expo.dev/graphql" -H "Authorization: Bearer $EXPO_TOKEN" -H "Content-Type: application/json" -d '{"query":"query { app { byId(appId: \"400cc096-bc14-44ab-8b8a-df1745397192\") { updateBranches(limit: 5, offset: 0) { name updateGroups(limit: 3, offset: 0) { id createdAt } } } } }"}' | grep -o '"createdAt":"[^"]*"' | head -1)
  echo "latest on server: $LATEST"
  if [ -n "$LATEST" ] && [ "$LATEST" != "\"createdAt\":\"$BASELINE\"" ]; then
    echo "PUBLISHED_OK"
    break
  fi
  sleep 5
done

#!/bin/bash
cd ~/workspace/xep-tran-cau-long-expo
EAS=$(ls -d ~/.npm/_npx/*/node_modules/.bin/eas | head -1)
export EXPO_TOKEN='<MASKED_SECRET_006>'
BASELINE='2026-11-17T08:45:20.250Z'
LOG=~/workspace/xep-tran-cau-long-expo/publish_retry.log
echo "start $(date -Is) eas=$EAS" >> "$LOG"
for i in $(seq 1 25); do
  echo "--- attempt $i $(date -Is)" >> "$LOG"
  timeout 420 "$EAS" update --channel production --environment production --skip-bundler --non-interactive --message "Chia deu theo suat (bo he so Nam Nu) + Rao ban pass do + cham sao thu cong" >> "$LOG" 2>&1
  CREATED=$(curl -s --max-time 40 'https://u.expo.dev/400cc096-bc14-44ab-8b8a-df1745397192' -H 'expo-platform: ios' -H 'expo-runtime-version: exposdk:58.0.0' -H 'expo-channel-name: production' -H 'Accept: application/expo+json, application/json' | grep -o '"createdAt":"[^"]*"' | head -1 | cut -d'"' -f4)
  echo "manifest createdAt: $CREATED (baseline $BASELINE)" >> "$LOG"
  if [[ -n "$CREATED" && "$CREATED" > "$BASELINE" ]]; then
    echo "SUCCESS attempt $i createdAt=$CREATED" >> "$LOG"
    break
  fi
  sleep 20
done
echo "loop end $(date -Is)" >> "$LOG"

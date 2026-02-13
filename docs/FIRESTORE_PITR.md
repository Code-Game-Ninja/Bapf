# Firestore Point-in-Time Recovery (PITR)

## Overview

PITR allows restoring Firestore data to any point within the last 7 days. This is critical for disaster recovery and accidental data deletion.

## How to Enable

1. Go to [Firebase Console](https://console.firebase.google.com/) → Project **bapf-be338**
2. Navigate to **Firestore Database** → **Settings** (gear icon)
3. Under **Point-in-time Recovery**, click **Enable**
4. Confirm the operation

> **Note**: PITR is available on the **Blaze plan** only. It adds a small storage cost for maintaining recovery points.

## Recovery Process

If you need to restore data:

1. Use the Firebase CLI or Admin SDK:
   ```bash
   gcloud firestore databases update --database="(default)" \
     --project=bapf-be338 \
     --enable-pitr
   ```

2. To restore to a specific timestamp:
   ```bash
   gcloud firestore databases restore \
     --source-database="(default)" \
     --destination-database="restored-db" \
     --snapshot-time="2025-01-15T10:00:00Z" \
     --project=bapf-be338
   ```

## Staging Project

Repeat the same steps for the staging project **bapf-staging** if desired.

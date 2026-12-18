# Candidate Board demo

From the repository root, with the workspace dependencies installed:

```sh
pnpm --filter @rakazo/web dev
```

Open `http://127.0.0.1:5173/candidate-board` (or use the port Vite prints). The board runs in the existing React/Vite web app and does not require an API session or database server. It adapts to phone browsers; no Expo-native screen was added.

- Candidates start in **Generated**. Open a card and use **Stage** to move it to any stage; the change saves immediately. **Fired** is a stage, not a delete action.
- All five profile fields are required. Names need not be unique. Notes are append-only and shown newest first.
- IndexedDB stores records per browser profile and origin. A write succeeds only after the transaction commits; a failed write leaves the draft available to retry. Data survives refresh, but does not sync across devices or accounts and can be lost if browser site data is cleared. Use fictional data for this local demo. Shared recruiting records would require authenticated, space-scoped server storage.

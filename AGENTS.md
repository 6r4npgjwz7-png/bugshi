<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Buqshi
- Shop data (merchant, products, customers) lives in browser localStorage via src/lib/store.ts — chosen for a fast single-device demo; move to Lovable Cloud when accounts are needed.
- Accounts are phone + 4-digit PIN mapped to an internal email with auto-confirm (no SMS/email codes, user rule); demo shops always sign out and stay local so they never overwrite a cloud shop.
- Sale/payment math lives in pure functions in src/lib/ledger.ts with tests in src/test/ledger.test.ts — keeps money rules testable.
- AI calls go through src/lib/ai.functions.ts and server-only ai.server.ts: when OPENAI_API_KEY is set, use direct OpenAI gpt-4.1 Responses and gpt-4o-transcribe with existing prompts; when absent, retain the original Lovable gateway models. Never fall back on provider errors, to avoid unexpected cross-provider billing. Voice remains MediaRecorder-based because browser speech recognition was unreliable in the preview frame.
- Products are simple: name as the merchant says it (may include size, e.g. "رز الفايق 10 كيلو"), one price, stock count; no forced bulk/kilo system (user rule). Spoken price wins over stored price.
- Every sale/payment/restock appends to `state.log`; the Reports tab computes day totals from it via `dayReport` in ledger.ts.
- Report PDF is rendered client-side (html-to-image → jspdf, dynamic imports) so Arabic shaping comes from the browser.
- Keep welcome-page palette tokens scoped to `.buqshi-welcome` so the shared usage guide adapts without changing the merchant dashboard theme.
- Resolve AI product names against the original merchant text before selecting an exact product; otherwise require a manual product choice, because a model may invent a brand or size.
- Validate payments and quantities in the ledger as well as review screens; process batch payments independently so invalid entries cannot change cash, debt or reports.
- Customer payment links use expiring random capabilities hashed in the database; private receipt storage is owner-readable only, and approval uses an authenticated atomic SQL transaction to update the shop and submission once.
- Cloud snapshot writes use optimistic updated_at checks and a serialized queue; flush pending changes before link creation or receipt approval to avoid overwriting approved payments.
- Receipt payments are transfers, excluded from physical cash; reports separately track total collections, cash collections and transfers.

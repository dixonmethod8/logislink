<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep one protected shipment aggregate for journey, legs, scans, tracking, contracts, payments, requirements, and documents because LogisLink promises one continuous shipment record.
- Shipment issue guidance is a one-shot authenticated server function, not a chat; read fresh caller-scoped shipment facts and never mutate records through AI because recommendations are advisory.
- Password changes validate on both sides and use an isolated current-password reauthentication client before updating the same identity because a signed-in session alone is not sufficient.
- Store external references under existing private shipment documents and copy only reusable fields for repeats because references, approvals and payments belong to a single journey.
- Keep route-cost simulations local and assumption-driven because estimates are not accepted quotes, payouts or guaranteed savings.
- Record shipment evidence reviews through the authenticated database review function, never client updates; preserve reviewer, timestamp and immutable outcomes because review accountability must not imply official approval.

# Integration review resolution

The read-only integration review is retained unchanged as review input, not a final open-findings register. The following dispositions refer to the source after the UI repair loop on 3 December 2026.

`INTEGRATION-01` is rejected. In `App.tsx`, the public `MotionSurface` route group closes before the sibling protected `AppShell` route group starts. The reviewer interpreted these siblings as nested. The focused browser regression confirms exactly one `[data-motion-surface]` on the protected dashboard. The GSAP child-context cleanup repair is separate and retained.

`INTEGRATION-02` is fixed. Legal routes now use an article-shaped `legal` skeleton; unknown public/404 and unsubscribe routes use `compact`. Table-toggle URLs and admin organisation detail paths also infer their matching shapes. Client rendering/path tests cover all sixteen variants and the added mappings.

`INTEGRATION-03` is fixed. Invalid settings sections synchronously return `Navigate` before the fallback Business form can render, with hooks declared unconditionally above the return.

`INTEGRATION-04` is fixed. Customer consent has pending/disabled feedback, a duplicate-request guard, a try/finally reset, and an inline retained-state error. Its focused browser test intercepts the mutation and simulates a failure without changing saved customer consent.

`INTEGRATION-05` is fixed. Activity refresh binds `isFetching` to the shared button loading/disabled contract and retains the loaded activity content while refreshing.

The final browser regression receipt and matrix receipts determine tested status. This source resolution does not certify manual assistive-technology behavior or production release acceptance.

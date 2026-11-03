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

- Parse saved survey JSON through the shared result schema and select survey kinds explicitly; AI summaries and layers are not AnalysisResult records.
- Keep export and geospatial serialization helpers browser-safe; server-backed imagery reads stay inside server functions.
- Public tool discovery uses /tools/$tool; saved explorations, teams and administration stay authenticated and excluded from indexing.

# PianoBeauty interface decisions

## Statistics — approved 7 November 2026

- Product: web application for piano warehouse, receiving and repair operations.
- Audience: Owner; desktop first with a readable phone layout.
- Main task: inspect aggregate figures, review the latest instruments, then open the relevant operational module.
- Approved layout: wireframe A, summary cards first; latest-instrument table and operational links underneath. On phones the table becomes a list.
- Typography: existing Inter. Keep the shared Sidebar and Header, their navigation and notification behavior.
- Appearance: light page, white panels, thin borders, 16px panel radii, 12px buttons, 40px desktop / 44px mobile controls.
- Accent: indigo `#4f46e5`. Status colors carry their meaning alongside a text label.
- Page tokens and styles are scoped in `frontend/pianobeauty-web/src/pages/admin/Dashboard.css`.
- Use live, existing API data. Inventory totals include all registered instruments; they are not labelled physical stock. Receiving totals are not labelled pending work.
- `Out-for-repair` means **Chờ sửa chữa**, consistent with the inventory module; `Under-repair` means **Đang sửa chữa**.
- Loading must not flash false zero figures. Failure must not become an empty dataset. CSV exports the displayed latest-instrument list with cost labels, not sales or revenue labels.
- No inactive period filter or speculative revenue chart.
- Latest-instrument rows omit the internal INS code. Strip imported quantity suffixes only after the instrument's matching serial; preserve serial and numeric model names. The list footer shows the total current cost of the displayed instruments, with its scope stated explicitly.
- Shared Sidebar behavior: start collapsed on phones, collapse when crossing the 768px breakpoint, and keep Statistics selected on both dashboard routes. Existing module navigation and Header notifications remain available.

## Master data

- Approved layout: adaptive Card List for types, brands and models. Use the list container width for one/two/three/four columns at below 600px / 600px / 960px / 1280px; cards preserve inventory links, edit/status actions and pagination.
- Compact content layouts use a 2×2 summary, short tab labels, always-visible search and a collapsible filter region with an active-filter count. Full-width layouts expose every filter. Touch controls are at least 44px in the compact card layout.
- Hide internal type/brand code subtitles in their catalog lists.
- Toolbar filters accept typed searches and offer existing choices. Brand/type suggestions come from the catalog API; status choices retain their existing active/inactive meanings. Selection filters by ID, clearing restores all, and typing does not create catalog records.
- Model create/edit forms use the same searchable catalog choices for brand and instrument type. The form retains selected database IDs and required-field validation; suggestion popovers remain visible outside the scrolling modal body.

## Supplier management

- Keep the nine-column table when the list content is at least 1280px wide. Below that, present the same records as cards with contact and address labels, status, creation date, and explicit action labels. Use two card columns from 600px and one below 600px.
- Adapt to available content width so opening or collapsing the sidebar also updates the layout. Compact summaries use two columns below 800px; phone headers stack the add button below the title.
- Compact action buttons and pagination controls are at least 44px high. Preserve existing search, paging and active-contract/invoice restrictions on supplier status changes.
- Create/edit and detail dialogs fit the dynamic viewport height, with a scrolling body and visible footer. On phones, fields and detail sections use one column; inputs use 16px text.

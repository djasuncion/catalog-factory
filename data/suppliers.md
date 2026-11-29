# Suppliers

Demo data. The suppliers are invented. Names were checked with a web search on 2026-11-29 and no hardware firm with the name was found.

All prices are US dollars. An empty cell means the supplier does not give the value. Material and finish are printed as plain words. Notes may appear below the rows and can refer to any product of that supplier. Every page is marked as demo data.

## Quillmarsh Fittings (`quillmarsh`)

Tidy PDF-style table, clean sans-serif, one product per row. Columns: SKU, Product, Category, Material, Finish, Size, Pack qty, Load rating, Unit price, Pack price. Size is `A x B mm`, load is `N kg`, prices are `$0.00`. SKUs look like `QM-nnnn-L`.

## Tobrun Metalworks (`tobrun`)

Dense price list in small serif type, narrow rows, grouped under category headings (Hinge, Hook, Handle, Bracket). Columns: No., Item, Material, Finish, Size, Qty, Load, Each, Pack. Units are mixed: inches with fractions, mm, or cm, sometimes with a decimal comma. Some rows print a second size in brackets; the first printed size is primary. Load is in kg. SKUs look like `T4-nnn`.

## Ossenby Supply (`ossenby`)

Angled, noisy photo of a printed sheet. Columns: Code, Description, Category, Material, Finish, Size, Per pack, Each, Pack price, Max load. Size is `A x B mm`, load is `N kg`. SKUs look like `OS.nnnL`.

## Category limits

Bounds are inclusive. Size limits apply to each printed dimension. Price limits apply to the unit price.

| Category | Size (mm) | Load (kg) | Unit price ($) |
|---|---|---|---|
| hinge | 15 to 250 | 1 to 100 | 0.50 to 40.00 |
| hook | 8 to 200 | 0.5 to 50 | 0.20 to 25.00 |
| handle | 10 to 450 | 2 to 80 | 1.00 to 60.00 |
| bracket | 15 to 500 | 2 to 200 | 0.50 to 80.00 |

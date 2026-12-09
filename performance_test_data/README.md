# Performance test import data

Dataset ID: `7FA6C2`  
Generated for the project date: **2026-12-09**  
Each CSV contains **250 data rows** (plus its header row), below the website import limit of 500 rows.

## Important format note


The website does **not** accept Excel workbook files (`.xlsx` or `.xls`). Its upload control accepts **CSV files only** and rejects other extensions. These UTF-8 CSV files use the exact headers shown by the website's templates, can be opened in Excel, and must be uploaded as `.csv`. CSV files have no worksheet names.


## Files and dependencies

| File | Website module | Rows | Required dependencies / effect |
|---|---|---:|---|
| `poster-designs.csv` | Inventory > Import CSV > Design CSV | 250 designs | Standalone. Creates new designs with 250 opening stock batches. Missing product categories are created automatically. IDs use the `PT7FA6C2` prefix; the API rejects a duplicate ID or name rather than overwriting an existing design. |
| `poster-stock-batches.csv` | Inventory > Import CSV > Stock CSV | 250 batches | Requires the active design IDs from `poster-designs.csv` to be imported first. Adds 12 to 21 copies to each generated design and updates its stock/cost ledger. Import once. |
| `poster-damage.csv` | Inventory > Import CSV > Damage CSV | 250 damage entries | Requires the active designs above. Marks one copy per generated design damaged and reduces its sellable quantity. Import once. |
| `poster-expenses.csv` | Expenses > Import CSV | 250 expenses | Independent. Expense categories are created automatically if absent. Dates are historical and amounts are positive. |
| `poster-delivery-orders.csv` | Home Delivery > Import orders from CSV | 250 orders / 250 design lines | Requires active design IDs from `poster-designs.csv`. Every row has a unique Order Group, so it creates a separate order with one item. Orders do not deduct stock until fulfilled. |
| `poster-sale-lines.csv` | New Sale > Fill sale from CSV | 250 cart lines | Requires the active designs above and enough remaining stock. This only fills the current sale cart; it does not save anything until you review it and press **Complete sale**. Completing it creates one sale with 250 items and consumes one copy of each design. Start with an empty cart and import once. |

## Exact CSV headers

CSV files do not have worksheet or sheet names. The first row in each file is the exact website template header:

- `poster-designs.csv`: `Design ID, Name, Category, Price, Initial Copies, Print Cost, Sleeve Cost, Min Stock, Notes, Rights`
- `poster-stock-batches.csv`: `Design ID, Copies, Print Cost, Sleeve Cost, Date, Note`
- `poster-damage.csv`: `Design ID, Damaged Copies, Reason`
- `poster-expenses.csv`: `Date, Category, Description, Amount, Mode, Type, Note`
- `poster-delivery-orders.csv`: `Order Group, Customer Name, Phone, Address, Area, City, PIN, Design ID, Quantity, Payment Mode, Payment Amount, Payment Status, Expected Date, Note`
- `poster-sale-lines.csv`: `Design ID, Quantity`


The IDs and names in this dataset are unique within the generated files. No database was queried, and no data was written to the database during generation. The generated prefix makes collisions unlikely; if an ID or name already exists in your deployment, the design import will reject the file. It will not replace that design.

## Import procedure

1. Sign in to the website with an account allowed to import data.
2. Open **Inventory > Import CSV > Design CSV**, choose `poster-designs.csv`, review the preview, and import it.
3. After those designs appear in Inventory, import `poster-stock-batches.csv` and then `poster-damage.csv` from the same Import CSV menu. These files change only the generated test designs. Do not import either file twice.
4. Import `poster-expenses.csv` from **Expenses > Import CSV**. This data is independent of the inventory files.
5. Import `poster-delivery-orders.csv` from **Home Delivery > Import orders from CSV**. Each row creates one order group.
6. For a sale-creation test, open **New Sale**, make sure the cart is empty, import `poster-sale-lines.csv`, review the bill, then press **Complete sale** once. This creates one sale with 250 line items, not 250 separate sales.

Each file can be imported in a separate performance run if you want to compare module response times. Re-importing expenses or delivery orders creates additional records. Re-importing the stock or damage file applies those changes again. The design file rejects a second import because its IDs/names already exist.

## If the uploader says "Unknown active design PT..."

This is a dependency check in the website before it sends the file to the backend; it is not a CSV type or ID-format error. The batch, damage, delivery-order, and sale-line files intentionally reference the IDs created by `poster-designs.csv`.

1. Import `poster-designs.csv` from **Inventory > Import CSV > Design CSV** and wait for its success message.
2. In Inventory, search for `PT7FA6C2001` and confirm that the design is present and active.
3. Reload the website so its inventory list is refreshed, then retry the dependent CSV.

If the ID is still absent, the design import did not complete in this website environment. Do not replace the IDs with arbitrary existing product IDs; those dependent records are intended only for the generated test designs.

## Fields and validation reflected in the files

- **Designs:** ID max 12 characters; unique ID and name; name/category required; price >0; opening copies and minimum stock are whole numbers >= 0; print/sleeve costs are nonnegative. At least one cost is provided when opening stock is positive. Notes and rights are optional. The import creates any missing product categories.
- **Stock batches:** active existing Design ID; copies are a whole number >= 1; print and sleeve costs are nonnegative; date is `YYYY-MM-DD`; note is max 120 characters.
- **Damage:** active existing Design ID; damaged copies are a whole number >= 1 and do not exceed the generated design's available stock; reason is optional.
- **Expenses:** date is `YYYY-MM-DD` and not in the future; category is required (max 80 characters); amount is positive with two decimal places; mode is Cash, UPI, Card, or Bank; type is `one-time` or `recurring`; description/note are optional and within the model length limits.
- **Delivery orders:** customer name contains letters and spaces; phone is a valid 10-digit Indian mobile number starting 6 to 9; address is required; PIN is a valid six-digit Indian PIN; Design ID must identify an active design; quantity is a whole number >= 1; payment mode/status use the application's choices; payment amount is nonnegative; expected date is `YYYY-MM-DD`.
- **Sale lines:** active Design ID and whole-number quantity >= 1; the selected quantity cannot exceed current sellable stock. IDs are unique in the file so lines do not duplicate.

## Scope and limitations

- The browser importer limits each file to 500 rows, and this dataset uses 250.
- Product categories have a backend CSV endpoint, but the website currently has no category file-upload control. The design importer creates its categories as needed, so a separate category file is not needed here.
- Sales have no direct CSV-to-database import endpoint. The sale-lines file is the website's existing cart-fill import; the user must explicitly complete the sale.
- Importing these files creates persistent test records. Use a test/staging environment for performance runs where possible. No rollback or cleanup file is included.

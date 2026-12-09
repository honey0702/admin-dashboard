from django.db import migrations


TRIGRAM_INDEXES = [
    ('inventory_design', 'code', 'idx_inv_design_code_trgm'),
    ('inventory_design', 'name', 'idx_inv_design_name_trgm'),
    ('core_category', 'name', 'idx_core_category_name_trgm'),
    ('sales_sale', 'number', 'idx_sales_number_trgm'),
    ('sales_saleitem', 'design_code', 'idx_saleitem_code_trgm'),
    ('delivery_order', 'number', 'idx_delivery_number_trgm'),
    ('delivery_order', 'customer_name', 'idx_delivery_customer_trgm'),
    ('delivery_order', 'phone', 'idx_delivery_phone_trgm'),
    ('delivery_order', 'pin', 'idx_delivery_pin_trgm'),
    ('delivery_orderitem', 'design_code', 'idx_orderitem_code_trgm'),
    ('expenses_expense', 'code', 'idx_expense_code_trgm'),
    ('expenses_expense', 'title', 'idx_expense_title_trgm'),
    ('expenses_expense', 'description', 'idx_expense_desc_trgm'),
    ('expenses_expense', 'note', 'idx_expense_note_trgm'),
    ('expenses_expensecategory', 'name', 'idx_expcat_name_trgm'),
]


def add_trigram_indexes(apps, schema_editor):
    if schema_editor.connection.vendor != 'postgresql':
        return
    quote = schema_editor.quote_name
    with schema_editor.connection.cursor() as cursor:
        cursor.execute('CREATE EXTENSION IF NOT EXISTS pg_trgm')
        for table, column, index in TRIGRAM_INDEXES:
            cursor.execute(
                f'CREATE INDEX CONCURRENTLY IF NOT EXISTS {quote(index)} '
                f'ON {quote(table)} USING GIN ({quote(column)} gin_trgm_ops)'
            )


def remove_trigram_indexes(apps, schema_editor):
    if schema_editor.connection.vendor != 'postgresql':
        return
    quote = schema_editor.quote_name
    with schema_editor.connection.cursor() as cursor:
        for _, _, index in reversed(TRIGRAM_INDEXES):
            cursor.execute(f'DROP INDEX CONCURRENTLY IF EXISTS {quote(index)}')


class Migration(migrations.Migration):
    # Concurrent index builds keep these search indexes from blocking writes.
    atomic = False

    dependencies = [
        ('core', '0004_discount_rule_types'),
        ('inventory', '0001_initial'),
        ('sales', '0003_sale_sales_sale_status_ff403e_idx'),
        ('delivery', '0003_order_delivery_or_status_697e56_idx'),
        ('expenses', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(add_trigram_indexes, remove_trigram_indexes),
    ]

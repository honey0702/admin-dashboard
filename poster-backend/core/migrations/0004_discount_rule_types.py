from decimal import Decimal

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0003_rename_shop_profile'),
    ]

    operations = [
        migrations.AddField(
            model_name='discountrule',
            name='rule_type',
            field=models.CharField(choices=[('amount', 'Amount off'), ('free', 'Buy posters, get free')], default='amount', max_length=12),
        ),
        migrations.AlterField(
            model_name='discountrule',
            name='min_qty',
            field=models.PositiveIntegerField(),
        ),
        migrations.AlterField(
            model_name='discountrule',
            name='save_amount',
            field=models.DecimalField(decimal_places=2, default=Decimal('0'), max_digits=10),
        ),
        migrations.AlterModelOptions(
            name='discountrule',
            options={'ordering': ['min_qty', 'rule_type']},
        ),
        migrations.AddField(
            model_name='discountrule',
            name='free_qty',
            field=models.PositiveIntegerField(default=0),
        ),
        migrations.AddConstraint(
            model_name='discountrule',
            constraint=models.UniqueConstraint(fields=('min_qty', 'rule_type'), name='unique_discount_rule_type_per_quantity'),
        ),
    ]

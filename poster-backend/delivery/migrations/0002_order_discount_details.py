from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [('delivery', '0001_initial')]

    operations = [
        migrations.AddField(
            model_name='order',
            name='discount',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=12),
        ),
        migrations.AddField(
            model_name='order',
            name='promotion_code',
            field=models.CharField(blank=True, default='auto', max_length=24),
        ),
        migrations.AddField(
            model_name='order',
            name='free_qty',
            field=models.PositiveIntegerField(default=0),
        ),
    ]

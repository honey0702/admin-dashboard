from django.db import migrations, models


def set_business_name(apps, schema_editor):
    ShopProfile = apps.get_model('core', 'ShopProfile')
    ShopProfile.objects.all().update(business_name='OwnV!be')


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0002_initial'),
    ]

    operations = [
        migrations.RunPython(set_business_name, migrations.RunPython.noop),
        migrations.AlterField(
            model_name='shopprofile',
            name='business_name',
            field=models.CharField(default='OwnV!be', max_length=120),
        ),
    ]

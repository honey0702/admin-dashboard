"""Shared building blocks: base model, sequences, shop settings, discount rules, stock ledger."""
from django.conf import settings
from django.db import connection, models, transaction
from django.utils import timezone


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class DocumentCounter(models.Model):
    """Atomic per-year (or global) sequence for human-friendly document numbers."""
    name = models.CharField(max_length=40, primary_key=True)
    seq = models.BigIntegerField(default=0)

    @classmethod
    def next(cls, key):
        if connection.vendor == 'postgresql':
            table = connection.ops.quote_name(cls._meta.db_table)
            name_column = connection.ops.quote_name(cls._meta.get_field('name').column)
            seq_column = connection.ops.quote_name(cls._meta.get_field('seq').column)
            with connection.cursor() as cursor:
                cursor.execute(
                    f'INSERT INTO {table} ({name_column}, {seq_column}) VALUES (%s, 1) '
                    f'ON CONFLICT ({name_column}) DO UPDATE '
                    f'SET {seq_column} = {table}.{seq_column} + 1 '
                    f'RETURNING {seq_column}',
                    [key],
                )
                return cursor.fetchone()[0]
        with transaction.atomic():
            counter, _ = cls.objects.select_for_update().get_or_create(name=key, defaults={'seq': 0})
            counter.seq += 1
            counter.save(update_fields=['seq'])
            return counter.seq

    @classmethod
    def next_many(cls, key, count):
        """Reserve a contiguous range with one atomic PostgreSQL statement."""
        count = int(count)
        if count <= 0:
            return []
        if connection.vendor == 'postgresql':
            table = connection.ops.quote_name(cls._meta.db_table)
            name_column = connection.ops.quote_name(cls._meta.get_field('name').column)
            seq_column = connection.ops.quote_name(cls._meta.get_field('seq').column)
            with connection.cursor() as cursor:
                cursor.execute(
                    f'INSERT INTO {table} ({name_column}, {seq_column}) VALUES (%s, %s) '
                    f'ON CONFLICT ({name_column}) DO UPDATE '
                    f'SET {seq_column} = {table}.{seq_column} + EXCLUDED.{seq_column} '
                    f'RETURNING {seq_column}',
                    [key, count],
                )
                last = cursor.fetchone()[0]
            first = last - count + 1
            return range(first, last + 1)

        with transaction.atomic():
            counter, _ = cls.objects.select_for_update().get_or_create(name=key, defaults={'seq': 0})
            first = counter.seq + 1
            counter.seq += count
            counter.save(update_fields=['seq'])
            return range(first, counter.seq + 1)

    @classmethod
    def next_design_number(cls):
        """Advance from the greatest existing D-number without locking the catalogue."""
        from inventory.models import Design

        if connection.vendor == 'postgresql':
            from django.db.models import BigIntegerField, Max
            from django.db.models.functions import Cast, Substr

            highest = (Design.objects.filter(code__regex=r'^D[0-9]+$')
                       .annotate(numeric_code=Cast(Substr('code', 2), BigIntegerField()))
                       .aggregate(value=Max('numeric_code'))['value'] or 0)
            table = connection.ops.quote_name(cls._meta.db_table)
            name_column = connection.ops.quote_name(cls._meta.get_field('name').column)
            seq_column = connection.ops.quote_name(cls._meta.get_field('seq').column)
            with connection.cursor() as cursor:
                cursor.execute(
                    f'INSERT INTO {table} ({name_column}, {seq_column}) VALUES (%s, %s) '
                    f'ON CONFLICT ({name_column}) DO UPDATE '
                    f'SET {seq_column} = GREATEST({table}.{seq_column}, EXCLUDED.{seq_column} - 1) + 1 '
                    f'RETURNING {seq_column}',
                    ['design', highest + 1],
                )
                return cursor.fetchone()[0]

        highest = 0
        for code in Design.objects.values_list('code', flat=True):
            if code.startswith('D') and code[1:].isdigit():
                highest = max(highest, int(code[1:]))
        with transaction.atomic():
            counter, _ = cls.objects.get_or_create(name='design', defaults={'seq': highest})
            counter = cls.objects.select_for_update().get(name='design')
            counter.seq = max(counter.seq, highest) + 1
            counter.save(update_fields=['seq'])
            return counter.seq

    @classmethod
    def reserve_design_codes(cls, requested_codes):
        """Allocate codes for an import in row order while locking one counter row."""
        from inventory.models import Design
        import re

        with transaction.atomic():
            counter, _ = cls.objects.get_or_create(name='design', defaults={'seq': 0})
            counter = cls.objects.select_for_update().get(name='design')
            if connection.vendor == 'postgresql':
                from django.db.models import BigIntegerField, Max
                from django.db.models.functions import Cast, Substr

                highest = (Design.objects.filter(code__regex=r'^D[0-9]+$')
                           .annotate(numeric_code=Cast(Substr('code', 2), BigIntegerField()))
                           .aggregate(value=Max('numeric_code'))['value'] or 0)
            else:
                highest = 0
                for code in Design.objects.values_list('code', flat=True):
                    if code.startswith('D') and code[1:].isdigit():
                        highest = max(highest, int(code[1:]))
            sequence = max(counter.seq, highest)
            allocated = []
            for requested in requested_codes:
                if requested:
                    code = requested
                    match = re.fullmatch(r'D(\d+)', code)
                    if match:
                        sequence = max(sequence, int(match.group(1)))
                else:
                    sequence += 1
                    code = f'D{sequence:03d}'
                allocated.append(code)
            if counter.seq != sequence:
                counter.seq = sequence
                counter.save(update_fields=['seq'])
            return allocated


def next_sale_number(date=None):
    date = date or timezone.now()
    year = date.year
    seq = DocumentCounter.next(f'sale-{year}')
    return f'S-{year}-{seq:04d}'


def next_expense_code():
    seq = DocumentCounter.next('expense')
    return f'E-{1000 + seq}'


def next_order_number():
    seq = DocumentCounter.next('order')
    return f'HD-{seq:04d}'


def next_order_numbers(count):
    return [f'HD-{seq:04d}' for seq in DocumentCounter.next_many('order', count)]


class Category(TimeStampedModel):
    """Poster product category (feeds the inventory catalogue)."""
    name = models.CharField(max_length=80, unique=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['name']
        verbose_name_plural = 'categories'

    def __str__(self):
        return self.name


class ShopProfile(TimeStampedModel):
    """Singleton row holding the business profile / shop preferences."""
    business_name = models.CharField(max_length=120, default='OwnV!be')
    owner_name = models.CharField(max_length=120, default='Owner')
    owner_role = models.CharField(max_length=60, default='Owner')
    phone = models.CharField(max_length=20, blank=True)
    address = models.CharField(max_length=255, blank=True)
    currency = models.CharField(max_length=3, default='INR')
    default_price = models.DecimalField(max_digits=10, decimal_places=2, default=60)
    default_payment = models.CharField(max_length=12, default='UPI')
    low_stock_threshold = models.PositiveIntegerField(default=5)
    break_even_target = models.DecimalField(max_digits=12, decimal_places=2, default=25000)

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def save(self, *args, **kwargs):
        self.pk = 1  # enforce singleton
        super().save(*args, **kwargs)

    class Meta:
        verbose_name = 'shop profile'

    def __str__(self):
        return self.business_name


class DiscountRule(TimeStampedModel):
    """A saved rupee discount or buy-and-get-free poster offer."""
    RULE_TYPES = [
        ('amount', 'Amount off'),
        ('free', 'Buy posters, get free'),
    ]
    min_qty = models.PositiveIntegerField()
    rule_type = models.CharField(max_length=12, choices=RULE_TYPES, default='amount')
    save_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    free_qty = models.PositiveIntegerField(default=0)
    enabled = models.BooleanField(default=True)

    class Meta:
        ordering = ['min_qty', 'rule_type']
        constraints = [
            models.UniqueConstraint(fields=['min_qty', 'rule_type'], name='unique_discount_rule_type_per_quantity'),
        ]

    def __str__(self):
        if self.rule_type == 'free':
            required_qty = self.min_qty + self.free_qty
            return f'Select {required_qty}+ posters, get {self.free_qty} free'
        return f'{self.min_qty}+ posters save ₹{self.save_amount}'


class StockMovement(TimeStampedModel):
    """Append-only stock ledger — every change to Design.quantity lands here."""
    REASONS = [
        ('restock', 'Restock'),
        ('sale', 'Sale'),
        ('sale-cancelled', 'Sale cancelled — stock restored'),
        ('damage', 'Damaged stock'),
        ('adjustment', 'Manual adjustment'),
        ('order-fulfilled', 'Home delivery order fulfilled'),
    ]
    design = models.ForeignKey('inventory.Design', on_delete=models.CASCADE, related_name='movements')
    delta = models.IntegerField()  # signed change
    reason = models.CharField(max_length=24, choices=REASONS)
    reference = models.CharField(max_length=40, blank=True)  # e.g. sale/order number
    note = models.CharField(max_length=255, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True,
                                   on_delete=models.SET_NULL, related_name='stock_movements')

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['design', '-created_at']), models.Index(fields=['reference'])]

    def __str__(self):
        return f'{self.design_id} {self.delta:+d} ({self.reason})'

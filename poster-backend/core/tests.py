from decimal import Decimal

from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from core.backup import dump_state, restore_state
from core.models import DiscountRule, DocumentCounter
from delivery.models import Order, OrderItem, OrderStatusHistory
from expenses.models import Expense
from inventory.models import Design, PrintBatch
from sales.models import Sale, SaleItem


class DiscountRuleSubmissionTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='rule-owner', password='Strong-pass-123')
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def test_discount_rule_form_payload_creates_the_configured_rule(self):
        response = self.client.post('/api/discount-rules/', {
            'min_qty': 5, 'rule_type': 'free', 'save_amount': 0,
            'free_qty': 7, 'enabled': True,
        }, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        rule = DiscountRule.objects.get()
        self.assertEqual((rule.min_qty, rule.rule_type, rule.free_qty), (5, 'free', 7))
        self.assertEqual(response.data['data']['id'], rule.id)

    def test_settings_form_payload_saves_profile_and_preferences_together(self):
        response = self.client.patch('/api/settings/', {
            'business_name': 'Poster House', 'owner_name': 'Ravi', 'phone': '9876543210',
            'address': 'Main Road', 'default_price': '60.50', 'low_stock_threshold': 3,
            'break_even_target': '15000.25', 'default_payment': 'Cash',
        }, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['data']['business_name'], 'Poster House')
        self.assertEqual(Decimal(response.data['data']['default_price']), Decimal('60.50'))
        self.assertEqual(Decimal(response.data['data']['break_even_target']), Decimal('15000.25'))
        self.assertEqual(response.data['data']['low_stock_threshold'], 3)
        self.assertEqual(response.data['data']['default_payment'], 'Cash')


class BackupRestorePerformanceTests(TestCase):
    def test_restore_batches_rows_and_preserves_version_one_data(self):
        payload = {
            'version': 1,
            'settings': {'businessName': 'Test Shop'},
            'categories': ['Art'],
            'rules': [],
            'designs': [{
                'id': 'D001', 'name': 'Poster', 'category': 'Art', 'price': 10,
                'damaged': 1,
                'batches': [{
                    'id': 'D001-B1', 'date': '2026-01-01', 'copies': 10,
                    'printCost': 4, 'sleeveCost': 2, 'note': '',
                }],
            }],
            'sales': [
                {'id': 'S-2026-0001', 'date': '2026-01-02T10:00:00+05:30', 'gross': 20,
                 'net': 20, 'discount': 0, 'status': 'completed',
                 'lines': [{'designId': 'D001', 'qty': 2, 'unitPrice': 10, 'unitCost': 6}]},
                {'id': 'S-2026-0002', 'date': '2026-01-03T10:00:00+05:30', 'gross': 10,
                 'net': 10, 'discount': 0, 'status': 'cancelled',
                 'lines': [{'designId': 'D001', 'qty': 1, 'unitPrice': 10, 'unitCost': 6}]},
            ],
            'expenses': [{
                'id': 'E-1001', 'date': '2026-01-04T10:00:00+05:30', 'category': 'Rent',
                'description': 'Shop rent', 'amount': 500, 'mode': 'Cash', 'kind': 'one-time',
            }],
            'orders': [{
                'id': 'HD-0001', 'status': 'request-received',
                'customer': {'name': 'Test Customer', 'phone': '+919876543210'},
                'items': [{'designId': 'D001', 'qty': 1}],
                'history': [{'status': 'request-received', 'at': '2026-01-05T10:00:00+05:30'}],
            }],
        }

        counts = restore_state(payload)

        self.assertEqual(counts, {'designs': 1, 'sales': 2, 'expenses': 1, 'orders': 1})
        design = Design.objects.get(code='D001')
        self.assertEqual(design.quantity, 7)  # 10 printed - 1 damaged - 2 sold
        self.assertEqual(design.avg_cost, Decimal('6.0000'))
        self.assertEqual((PrintBatch.objects.count(), Sale.objects.count(), SaleItem.objects.count()), (1, 2, 2))
        self.assertEqual((Order.objects.count(), OrderItem.objects.count(), OrderStatusHistory.objects.count()), (1, 1, 1))
        self.assertEqual(Expense.objects.get(code='E-1001').category.name, 'Rent')
        self.assertEqual(DocumentCounter.objects.get(name='sale-2026').seq, 2)
        self.assertEqual(DocumentCounter.objects.get(name='order').seq, 1)
        self.assertEqual(DocumentCounter.objects.get(name='expense').seq, 1)
        snapshot = dump_state(include_bootstrap=True)
        self.assertEqual(snapshot['version'], 1)
        self.assertEqual(snapshot['designs'][0]['quantity'], 7)
        self.assertEqual(snapshot['designs'][0]['avgCost'], 6.0)
        self.assertEqual(snapshot['expenseCategories'], ['Rent'])
        legacy_export = dump_state()
        self.assertNotIn('quantity', legacy_export['designs'][0])
        self.assertNotIn('expenseCategories', legacy_export)

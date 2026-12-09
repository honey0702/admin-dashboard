from decimal import Decimal
from django.test import TestCase
from rest_framework.test import APIClient
from accounts.models import User
from core.models import Category, DiscountRule, StockMovement
from inventory.models import Design
from sales.models import Sale


class SalesWorkflowTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='testowner', password='Strong-pass-123')
        self.client = APIClient()
        self.client.force_authenticate(self.user)
        category = Category.objects.create(name='Art')
        self.design = Design.objects.create(code='D001', name='Poster', category=category,
                                            price=Decimal('60'), quantity=5, avg_cost=Decimal('12'))

    def test_price_snapshot_stock_cancel_and_audit(self):
        response = self.client.post('/api/sales/', {'lines': [{'design_code':'D001', 'qty': 2,
                                      'unit_price': '1'}], 'payment': 'Cash'}, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        data = response.data['data']
        self.assertEqual(Decimal(data['total']), Decimal('120'))
        item = Sale.objects.get(number=data['id']).items.get()
        self.assertEqual(item.unit_cost, Decimal('12'))
        self.design.refresh_from_db()
        self.assertEqual(self.design.quantity, 3)
        self.design.price = Decimal('100')
        self.design.save()
        item.refresh_from_db()
        self.assertEqual(item.unit_price, Decimal('60'))
        response = self.client.post(f"/api/sales/{data['id']}/cancel/", {'reason': 'Returned'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.design.refresh_from_db()
        self.assertEqual(self.design.quantity, 5)
        self.assertEqual(StockMovement.objects.filter(design=self.design).count(), 2)
        self.assertEqual(Sale.objects.get(number=data['id']).status, 'cancelled')

    def test_oversell_is_atomic(self):
        response = self.client.post('/api/sales/', {'lines':[{'design_code':'D001','qty':6}],
                                                    'payment':'Cash'}, format='json')
        self.assertEqual(response.status_code, 400)
        self.design.refresh_from_db()
        self.assertEqual(self.design.quantity, 5)
        self.assertEqual(Sale.objects.count(), 0)

    def test_archived_design_cannot_be_sold(self):
        self.design.archived = True
        self.design.save(update_fields=['archived'])
        response = self.client.post('/api/sales/', {'lines': [{'design_code': 'D001', 'qty': 1}],
                                                    'payment': 'Cash'}, format='json')
        self.assertEqual(response.status_code, 400, response.data)
        self.design.refresh_from_db()
        self.assertEqual(self.design.quantity, 5)
        self.assertEqual(Sale.objects.count(), 0)

    def test_missing_lines_and_invalid_payment_are_rejected(self):
        for payload in ({'lines': [], 'payment': 'Cash'},
                        {'lines': [{'design_code': 'D001', 'qty': 1}], 'payment': 'Cheque'}):
            response = self.client.post('/api/sales/', payload, format='json')
            self.assertEqual(response.status_code, 400, response.data)

    def test_duplicate_design_lines_are_rejected(self):
        response = self.client.post('/api/sales/', {
            'lines': [{'design_code': 'D001', 'qty': 1}, {'design_code': 'D001', 'qty': 1}],
            'payment': 'Cash'}, format='json')
        self.assertEqual(response.status_code, 400, response.data)

    def test_free_discount_rule_unlocks_after_buy_and_free_quantity_are_selected(self):
        self.design.quantity = 20
        self.design.save(update_fields=['quantity'])
        DiscountRule.objects.create(min_qty=5, rule_type='free', free_qty=7)

        for qty in (5, 11):
            response = self.client.post('/api/sales/', {
                'lines': [{'design_code': 'D001', 'qty': qty}],
                'payment': 'Cash', 'promotion_code': 'rule-5-free',
            }, format='json')
            self.assertEqual(response.status_code, 400, response.data)
        self.assertEqual(Sale.objects.count(), 0)

        response = self.client.post('/api/sales/', {
            'lines': [{'design_code': 'D001', 'qty': 12}],
            'payment': 'Cash', 'promotion_code': 'rule-5-free',
        }, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        sale = Sale.objects.get()
        self.assertEqual(sale.free_qty, 7)
        self.assertEqual(sale.items.get().qty, 19)
        self.design.refresh_from_db()
        self.assertEqual(self.design.quantity, 1)

    def test_amount_rule_keeps_its_existing_minimum_quantity(self):
        DiscountRule.objects.create(min_qty=5, rule_type='amount', save_amount=Decimal('40'))
        response = self.client.post('/api/sales/', {
            'lines': [{'design_code': 'D001', 'qty': 5}],
            'payment': 'Cash', 'promotion_code': 'rule-5-amount',
        }, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(Decimal(response.data['data']['discount']), Decimal('40'))

    def test_private_endpoints_require_login(self):
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get('/api/designs/').status_code, 401)

    def test_sales_list_retains_legacy_array_and_supports_pagination(self):
        legacy = self.client.get('/api/sales/')
        self.assertIsInstance(legacy.data['data'], list)
        paginated = self.client.get('/api/sales/?page=1&page_size=1')
        self.assertEqual(paginated.data['data']['count'], 0)
        self.assertEqual(paginated.data['data']['results'], [])

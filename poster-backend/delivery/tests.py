from decimal import Decimal
from django.test import TestCase
from rest_framework.test import APIClient
from accounts.models import User
from core.models import Category, DiscountRule
from inventory.models import Design
from sales.models import Sale


class DeliveryWorkflowTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='owner', password='Strong-pass-123')
        self.client = APIClient()
        self.client.force_authenticate(self.user)
        self.design = Design.objects.create(code='D001', name='Poster',
            category=Category.objects.create(name='Art'), price=Decimal('60'), quantity=2)

    def create_order(self, **overrides):
        customer = {'name': 'Test Customer', 'phone': '9876543210',
                    'address': '12, Green Park Society, Adajan', 'pin': '395009'}
        customer.update(overrides.pop('customer', {}))
        payload = {'customer': customer,
                   'items': [{'design_code': 'D001', 'qty': 1}], 'method': 'Home Delivery',
                   'payment_mode': 'Cash', 'payment_amount': '0', 'payment_status': 'unpaid'}
        payload.update(overrides)
        response = self.client.post('/api/orders/', payload, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        return response.data['data']['id']

    def test_create_validates_customer_fields(self):
        bad = [
            {'customer': {'name': '494945'}},                       # digits in name
            {'customer': {'name': 'Ravi@#$'}},                      # symbols in name
            {'customer': {'phone': '45454'}},                       # too short
            {'customer': {'phone': '1234567890'}},                  # doesn't start 6-9
            {'customer': {'pin': 'WIW202'}},                        # non-numeric PIN
            {'customer': {'pin': '012345'}},                        # PIN must start 1-8
            {'customer': {'address': ''}},                          # address required
        ]
        for extra in bad:
            response = self.client.post('/api/orders/', {**{
                'customer': {'name': 'Test Customer', 'phone': '9876543210',
                             'address': '12, Green Park', 'pin': '395009'},
                'items': [{'design_code': 'D001', 'qty': 1}], 'method': 'Home Delivery',
                'payment_mode': 'Cash', 'payment_amount': '0', 'payment_status': 'unpaid'}, **extra}, format='json')
            self.assertEqual(response.status_code, 400, (extra, response.data))
        # valid: phone normalized to +91XXXXXXXXXX, expected_date optional
        order_id = self.create_order(customer={'phone': '98765 43210'})
        response = self.client.get(f'/api/orders/{order_id}/')
        self.assertEqual(response.data['data']['phone'], '+919876543210')
        self.assertIsNone(response.data['data']['expected_date'])

    def test_pending_not_revenue_and_fulfillment_idempotent(self):
        order = self.create_order()
        self.assertEqual(Sale.objects.count(), 0)
        dispatched = self.client.post(f'/api/orders/{order}/status/',
                                      {'status': 'out-for-delivery'}, format='json')
        self.assertEqual(dispatched.status_code, 200, dispatched.data)
        for _ in range(2):
            response = self.client.post(f'/api/orders/{order}/fulfill/', {}, format='json')
            self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(Sale.objects.count(), 1)
        self.design.refresh_from_db()
        self.assertEqual(self.design.quantity, 1)
        completed = self.client.get(f'/api/orders/{order}/').data['data']
        self.assertEqual(completed['status'], 'delivered')
        self.assertIsNotNone(completed['delivered_at'])
        self.assertEqual([event['status'] for event in completed['history']],
                         ['request-received', 'out-for-delivery', 'delivered'])

    def test_delivered_transition_records_sale(self):
        order = self.create_order()
        response = self.client.post(f'/api/orders/{order}/status/', {'status':'delivered'}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(Sale.objects.count(), 1)

    def test_free_discount_rule_requires_exact_buy_and_free_quantity_in_order_cart(self):
        self.design.quantity = 20
        self.design.save(update_fields=['quantity'])
        DiscountRule.objects.create(min_qty=3, rule_type='free', free_qty=4)
        payload = {
            'customer': {'name': 'Test Customer', 'phone': '9876543210',
                         'address': '12, Green Park Society', 'pin': '395009'},
            'items': [{'design_code': 'D001', 'qty': 3}], 'method': 'Home Delivery',
            'payment_mode': 'Cash', 'payment_amount': '999.99', 'payment_status': 'unpaid',
            'promotion_code': 'rule-3-free',
        }
        for qty in (3, 6, 8, 14):
            payload['items'][0]['qty'] = qty
            rejected = self.client.post('/api/orders/', payload, format='json')
            self.assertEqual(rejected.status_code, 400, rejected.data)

        payload['items'][0]['qty'] = 7
        accepted = self.client.post('/api/orders/', payload, format='json')
        self.assertEqual(accepted.status_code, 201, accepted.data)
        self.assertEqual(accepted.data['data']['free_qty'], 4)
        self.assertEqual(Decimal(accepted.data['data']['discount']), Decimal('240'))
        self.assertEqual(Decimal(accepted.data['data']['payment_amount']), Decimal('420'))
        self.assertEqual(accepted.data['data']['status'], 'request-received')

        delivered = self.client.post(f"/api/orders/{accepted.data['data']['id']}/status/",
                                     {'status': 'delivered'}, format='json')
        self.assertEqual(delivered.status_code, 200, delivered.data)
        sale = Sale.objects.get()
        self.assertEqual(Decimal(sale.gross), Decimal('660'))
        self.assertEqual(Decimal(sale.discount), Decimal('240'))
        self.assertEqual(Decimal(sale.total), Decimal('420'))
        self.design.refresh_from_db()
        self.assertEqual(self.design.quantity, 9)

    def test_buy_three_get_one_free_applies_at_four_selected_order_posters(self):
        self.design.quantity = 10
        self.design.save(update_fields=['quantity'])
        DiscountRule.objects.create(min_qty=3, rule_type='free', free_qty=1)
        payload = {
            'customer': {'name': 'Test Customer', 'phone': '9876543210',
                         'address': '12, Green Park Society', 'pin': '395009'},
            'items': [{'design_code': 'D001', 'qty': 3}], 'method': 'Home Delivery',
            'payment_mode': 'Cash', 'payment_status': 'unpaid',
            'promotion_code': 'rule-3-free',
        }
        for qty in (3, 5):
            payload['items'][0]['qty'] = qty
            response = self.client.post('/api/orders/', payload, format='json')
            self.assertEqual(response.status_code, 400, response.data)

        payload['items'][0]['qty'] = 4
        payload['payment_amount'] = '999.99'
        response = self.client.post('/api/orders/', payload, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data['data']['free_qty'], 1)
        self.assertEqual(Decimal(response.data['data']['discount']), Decimal('60'))
        self.assertEqual(Decimal(response.data['data']['payment_amount']), Decimal('240'))

    def test_amount_rule_requires_exact_quantity_and_can_be_deselected_and_reselected(self):
        self.design.quantity = 20
        self.design.save(update_fields=['quantity'])
        DiscountRule.objects.create(min_qty=3, rule_type='amount', save_amount=Decimal('30'))
        payload = {
            'customer': {'name': 'Test Customer', 'phone': '9876543210',
                         'address': '12, Green Park Society', 'pin': '395009'},
            'items': [{'design_code': 'D001', 'qty': 4}], 'method': 'Home Delivery',
            'payment_mode': 'Cash', 'payment_amount': '999.99', 'payment_status': 'unpaid',
            'promotion_code': 'rule-3-amount',
        }
        for qty in (2, 4, 14):
            payload['items'][0]['qty'] = qty
            response = self.client.post('/api/orders/', payload, format='json')
            self.assertEqual(response.status_code, 400, response.data)

        payload['items'][0]['qty'] = 3
        payload['promotion_code'] = ''
        deselected = self.client.post('/api/orders/', payload, format='json')
        self.assertEqual(deselected.status_code, 201, deselected.data)
        self.assertEqual(Decimal(deselected.data['data']['discount']), Decimal('0'))
        self.assertEqual(Decimal(deselected.data['data']['payment_amount']), Decimal('180'))

        payload['promotion_code'] = 'rule-3-amount'
        selected = self.client.post('/api/orders/', payload, format='json')
        self.assertEqual(selected.status_code, 201, selected.data)
        self.assertEqual(Decimal(selected.data['data']['discount']), Decimal('30'))
        self.assertEqual(Decimal(selected.data['data']['payment_amount']), Decimal('150'))

    def test_empty_order_and_archived_design_are_rejected(self):
        payload = {'customer': {'name': 'Test Customer', 'phone': '9876543210',
                                'address': '12, Green Park Society'}, 'items': [],
                   'method': 'Home Delivery', 'payment_mode': 'Cash'}
        response = self.client.post('/api/orders/', payload, format='json')
        self.assertEqual(response.status_code, 400, response.data)
        self.design.archived = True
        self.design.save(update_fields=['archived'])
        payload['items'] = [{'design_code': 'D001', 'qty': 1}]
        response = self.client.post('/api/orders/', payload, format='json')
        self.assertEqual(response.status_code, 400, response.data)

    def test_invalid_order_quantity_and_method_are_rejected(self):
        base = {'customer': {'name': 'Test Customer', 'phone': '9876543210',
                             'address': '12, Green Park Society'},
                'items': [{'design_code': 'D001', 'qty': 0}], 'method': 'Home Delivery',
                'payment_mode': 'Cash'}
        response = self.client.post('/api/orders/', base, format='json')
        self.assertEqual(response.status_code, 400, response.data)
        base['items'][0]['qty'] = 1
        base['method'] = 'Teleport'
        response = self.client.post('/api/orders/', base, format='json')
        self.assertEqual(response.status_code, 400, response.data)

    def test_invalid_expected_date_is_rejected(self):
        payload = {'customer': {'name': 'Test Customer', 'phone': '9876543210',
                                'address': '12, Green Park Society'},
                   'items': [{'design_code': 'D001', 'qty': 1}], 'method': 'Home Delivery',
                   'expected_date': 'not-a-date'}
        response = self.client.post('/api/orders/', payload, format='json')
        self.assertEqual(response.status_code, 400, response.data)

    def test_order_history_and_paginated_list_keep_their_response_data(self):
        order_id = self.create_order()
        detail = self.client.get(f'/api/orders/{order_id}/')
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data['data']['history'][0]['by'], self.user.username)

        paginated = self.client.get('/api/orders/?page=1&page_size=1')
        self.assertEqual(paginated.data['data']['count'], 1)
        self.assertEqual(len(paginated.data['data']['results']), 1)

    def test_order_csv_import_reserves_document_numbers_together(self):
        customer = {'name': 'Test Customer', 'phone': '9876543210',
                    'address': '12, Green Park Society, Adajan', 'pin': '395009'}
        row = {'customer': customer, 'items': [{'design_code': 'D001', 'qty': 1}],
               'method': 'Home Delivery', 'payment_mode': 'Cash', 'payment_amount': '0',
               'payment_status': 'unpaid'}
        response = self.client.post('/api/orders/import-csv/', {'rows': [row, row]}, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual([order['id'] for order in response.data['data']], ['HD-0001', 'HD-0002'])


class DeliveryExportTests(TestCase):
    """The app reads orders from /backup/export/: it must carry everything the details sheet shows."""

    def setUp(self):
        self.user = User.objects.create_user(username='owner', password='Strong-pass-123', role='owner')
        self.client = APIClient()
        self.client.force_authenticate(self.user)
        self.design = Design.objects.create(code='D001', name='Poster',
            category=Category.objects.create(name='Art'), price=Decimal('60'), quantity=5)

    def _order(self):
        response = self.client.post('/api/orders/', {
            'customer': {'name': 'Test Customer', 'phone': '9876543210', 'address': '12 Green Park', 'pin': '395009'},
            'items': [{'design_code': 'D001', 'qty': 1}], 'method': 'Home Delivery',
            'payment_mode': 'Cash', 'payment_amount': '60', 'payment_status': 'unpaid', 'promotion_code': ''}, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        return response.data['data']['id']

    def test_delivered_order_exports_timestamps_sale_and_clean_history(self):
        order_id = self._order()
        for status in ('out-for-delivery', 'delivered'):
            r = self.client.post(f'/api/orders/{order_id}/status/', {'status': status}, format='json')
            self.assertEqual(r.status_code, 200, r.data)
        exported = self.client.get('/api/backup/export/?bootstrap=1').json()
        order = next(o for o in exported['orders'] if o['id'] == order_id)
        self.assertEqual(order['status'], 'delivered')
        self.assertTrue(order['dispatchedAt'] and order['deliveredAt'])
        self.assertEqual(order['fulfilledSaleId'], Sale.objects.get().number)
        # one history row per transition - fulfilment no longer adds a duplicate "out-for-delivery"
        self.assertEqual([h['status'] for h in order['history']],
                         ['request-received', 'out-for-delivery', 'delivered'])
        self.assertIn(order['fulfilledSaleId'], order['history'][-1]['note'])
        self.assertTrue(all({'id', 'by', 'note'} <= set(h) for h in order['history']))

    def test_partial_export_returns_only_requested_sections_with_live_stock(self):
        self._order()
        partial = self.client.get('/api/backup/export/?sections=orders,designs').json()
        self.assertEqual(set(partial), {'version', 'orders', 'designs'})
        self.assertEqual(partial['designs'][0]['quantity'], 5)
        self.assertEqual(self.client.get('/api/backup/export/?sections=nope').status_code, 400)
        full = self.client.get('/api/backup/export/').json()
        self.assertTrue({'meta', 'settings', 'categories', 'designs', 'sales', 'expenses', 'orders', 'rules'} <= set(full))
